import httpx
from fastapi import APIRouter, HTTPException

from app import github
from app.dependencies import get_table, get_secrets_client, secret_name
from app.logger import get_logger
from app.models.repo import RepoCreateRequest, RepoCreateResponse, RepoInfo

logger = get_logger(__name__)
router = APIRouter()


@router.get("", response_model=list[RepoInfo])
def list_repos():
    logger.info("Listing repos for all accounts")
    items = get_table().scan(ProjectionExpression="alias").get("Items", [])
    all_repos: list[RepoInfo] = []
    with httpx.Client(timeout=10.0) as client:
        for item in items:
            alias = item["alias"]
            token = get_secrets_client().get_secret_value(
                SecretId=secret_name(alias)
            )["SecretString"]
            repos = github.list_repos(client, token)
            for r in repos:
                all_repos.append(RepoInfo(
                    account_alias=alias,
                    name=r["name"],
                    full_name=r["full_name"],
                    description=r.get("description"),
                    private=r["private"],
                    html_url=r["html_url"],
                    stars=r["stargazers_count"],
                    language=r.get("language"),
                    updated_at=r["updated_at"],
                    default_branch=r["default_branch"],
                ))
    logger.info("Found %d repo(s) across %d account(s)", len(all_repos), len(items))
    return all_repos


@router.post("", response_model=RepoCreateResponse, status_code=201)
def create_repo(body: RepoCreateRequest):
    logger.info(
        "Creating repo '%s' for account '%s' (private=%s)",
        body.repo_name,
        body.account_alias,
        body.private,
    )

    # Fetch account metadata from DynamoDB
    result = get_table().get_item(Key={"alias": body.account_alias})
    item = result.get("Item")
    if not item:
        logger.warning("Account '%s' not found", body.account_alias)
        raise HTTPException(status_code=404, detail="Account not found")

    github_username = item["github_username"]

    # Fetch PAT from Secrets Manager
    secret = get_secrets_client().get_secret_value(
        SecretId=secret_name(body.account_alias)
    )
    token = secret["SecretString"]

    with httpx.Client(timeout=15.0) as client:
        # 1. Create the repo (auto_init creates first commit so branches can be protected)
        repo_data = github.create_repo(
            client, token, body.repo_name, body.private, body.description
        )
        owner = repo_data["owner"]["login"]
        default_branch = repo_data["default_branch"]  # typically "main"
        logger.info("Repo '%s' created: %s", body.repo_name, repo_data["html_url"])

        # 2. Add CODEOWNERS file (commits to default branch)
        github.create_codeowners(client, token, owner, body.repo_name, github_username)

        # 3. Get latest SHA from default branch (after CODEOWNERS commit)
        sha = github.get_branch_sha(
            client, token, owner, body.repo_name, default_branch
        )

        # 4. Create dev branch from default branch
        github.create_branch(client, token, owner, body.repo_name, "dev", sha)

        # 5. Apply branch protection to main and dev
        github.protect_branch(client, token, owner, body.repo_name, default_branch)
        github.protect_branch(client, token, owner, body.repo_name, "dev")

    logger.info(
        "Repo '%s' fully set up with CODEOWNERS and branch protection", body.repo_name
    )
    return RepoCreateResponse(
        html_url=repo_data["html_url"],
        clone_url=repo_data["clone_url"],
        ssh_url=repo_data["ssh_url"],
    )
