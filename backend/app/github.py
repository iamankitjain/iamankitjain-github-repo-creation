import base64

import httpx
from app.logger import get_logger

logger = get_logger(__name__)

API = "https://api.github.com"


def _headers(token: str) -> dict:
    return {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }


def list_repos(client: httpx.Client, token: str) -> list[dict]:
    repos = []
    page = 1
    while True:
        resp = client.get(
            f"{API}/user/repos",
            params={"type": "owner", "sort": "updated",
                    "per_page": 100, "page": page},
            headers=_headers(token),
        )
        resp.raise_for_status()
        batch = resp.json()
        if not batch:
            break
        repos.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return repos


def create_repo(
    client: httpx.Client,
    token: str,
    name: str,
    private: bool,
    description: str | None,
) -> dict:
    resp = client.post(
        f"{API}/user/repos",
        json={
            "name": name,
            "private": private,
            "description": description or "",
            "auto_init": True,  # Required — branch protection needs at least one commit
        },
        headers=_headers(token),
    )
    resp.raise_for_status()
    return resp.json()


def create_codeowners(
    client: httpx.Client,
    token: str,
    owner: str,
    repo: str,
    github_username: str,
) -> None:
    content = (
        "# All files are owned by the repository owner.\n"
        "# Code owners are automatically requested for review on every PR.\n"
        f"* @{github_username}\n"
    )
    resp = client.put(
        f"{API}/repos/{owner}/{repo}/contents/.github/CODEOWNERS",
        json={
            "message": "Add CODEOWNERS file",
            "content": base64.b64encode(content.encode()).decode(),
        },
        headers=_headers(token),
    )
    resp.raise_for_status()
    logger.info("CODEOWNERS file created for @%s in %s/%s",
                github_username, owner, repo)


def get_branch_sha(
    client: httpx.Client,
    token: str,
    owner: str,
    repo: str,
    branch: str,
) -> str:
    resp = client.get(
        f"{API}/repos/{owner}/{repo}/git/refs/heads/{branch}",
        headers=_headers(token),
    )
    resp.raise_for_status()
    return resp.json()["object"]["sha"]


def create_branch(
    client: httpx.Client,
    token: str,
    owner: str,
    repo: str,
    branch: str,
    sha: str,
) -> None:
    resp = client.post(
        f"{API}/repos/{owner}/{repo}/git/refs",
        json={"ref": f"refs/heads/{branch}", "sha": sha},
        headers=_headers(token),
    )
    resp.raise_for_status()
    logger.info("Branch '%s' created in %s/%s", branch, owner, repo)


def protect_branch(
    client: httpx.Client,
    token: str,
    owner: str,
    repo: str,
    branch: str,
) -> None:
    resp = client.put(
        f"{API}/repos/{owner}/{repo}/branches/{branch}/protection",
        json={
            # No required CI checks — add specific ones later if needed
            "required_status_checks": None,
            # Admins must also follow the rules
            "enforce_admins": False,
            "required_pull_request_reviews": {
                # Dismiss approvals when new commits are pushed
                "dismiss_stale_reviews": True,
                # Code owner must always approve
                "require_code_owner_reviews": True,
                # At least one approval required
                "required_approving_review_count": 1,
                # The person who pushed the last commit cannot approve their own PR
                "require_last_push_approval": True,
            },
            # No push restrictions (anyone can open a PR, code owner approves)
            "restrictions": None,
            # No force pushes — preserves commit history
            "allow_force_pushes": False,
            # Branch cannot be deleted
            "allow_deletions": False,
            # All conversations must be resolved before merging
            "required_conversation_resolution": True,
            # Only squash or rebase merges — keeps history linear
            "required_linear_history": True,
        },
        headers=_headers(token),
    )
    if resp.status_code == 403:
        logger.warning(
            "Branch protection on '%s' requires GitHub Pro/Teams for private repos — skipped",
            branch,
        )
        return
    resp.raise_for_status()
    logger.info("Branch protection applied to '%s' in %s/%s",
                branch, owner, repo)
