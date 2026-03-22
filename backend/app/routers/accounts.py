from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, HTTPException

from app.dependencies import get_table, get_secrets_client, secret_name
from app.logger import get_logger
from app.models.account import AccountCreate, AccountOut

logger = get_logger(__name__)
router = APIRouter()


@router.get("", response_model=list[AccountOut])
def list_accounts():
    logger.info("Listing all accounts")
    table = get_table()
    result = table.scan(
        ProjectionExpression="alias, github_username, created_at"
    )
    items = result.get("Items", [])
    logger.info("Found %d account(s)", len(items))
    return items


@router.post("", response_model=AccountOut, status_code=201)
def add_account(body: AccountCreate):
    logger.info("Adding account with alias '%s'", body.alias)

    with httpx.Client(timeout=10.0) as client:
        resp = client.get(
            "https://api.github.com/user",
            headers={
                "Authorization": f"Bearer {body.token}",
                "Accept": "application/vnd.github+json",
            },
        )

    if resp.status_code != 200:
        logger.warning(
            "Invalid GitHub token for alias '%s' — GitHub returned %d",
            body.alias,
            resp.status_code,
        )
        raise HTTPException(status_code=400, detail="Invalid GitHub token")

    github_username = resp.json()["login"]
    logger.info("Token valid for GitHub user '@%s'", github_username)

    created_at = datetime.now(timezone.utc).isoformat()

    get_secrets_client().create_secret(
        Name=secret_name(body.alias),
        SecretString=body.token,
        Description=f"GitHub PAT for account alias '{body.alias}'",
    )

    get_table().put_item(
        Item={
            "alias": body.alias,
            "github_username": github_username,
            "created_at": created_at,
        }
    )

    logger.info("Account '%s' (@%s) added successfully", body.alias, github_username)
    return AccountOut(
        alias=body.alias,
        github_username=github_username,
        created_at=created_at,
    )


@router.delete("/{alias}", status_code=204)
def delete_account(alias: str):
    logger.info("Deleting account with alias '%s'", alias)

    get_secrets_client().delete_secret(
        SecretId=secret_name(alias),
        ForceDeleteWithoutRecovery=True,
    )
    get_table().delete_item(Key={"alias": alias})
    logger.info("Account '%s' deleted successfully", alias)
