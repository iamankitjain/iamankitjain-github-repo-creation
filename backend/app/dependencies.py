import os

import boto3
from app.config import settings
from app.logger import get_logger

logger = get_logger(__name__)

_dynamodb = None
_secrets_client = None
_api_key = None

SECRET_PREFIX = "github-repo-creator/accounts"


def get_table():
    global _dynamodb
    if _dynamodb is None:
        _dynamodb = boto3.resource("dynamodb")
    return _dynamodb.Table(settings.dynamodb_table)


def get_secrets_client():
    global _secrets_client
    if _secrets_client is None:
        _secrets_client = boto3.client("secretsmanager")
    return _secrets_client


def get_api_key() -> str | None:
    """Fetches the internal API key from Secrets Manager (cached per cold start)."""
    global _api_key
    if _api_key is None:
        arn = os.getenv("API_KEY_SECRET_ARN")
        if not arn:
            return None
        _api_key = get_secrets_client().get_secret_value(SecretId=arn)["SecretString"]
    return _api_key


def secret_name(alias: str) -> str:
    return f"{SECRET_PREFIX}/{alias}"
