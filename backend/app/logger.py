import logging
import os

LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()

# basicConfig is a no-op in Lambda (runtime pre-adds a handler), so set the
# root logger level explicitly to ensure our INFO logs are not filtered out.
logging.basicConfig(
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    level=LOG_LEVEL,
)
logging.getLogger().setLevel(LOG_LEVEL)

# Suppress noisy third-party loggers
for _noisy_lib in (
    "httpx",
    "httpcore",
    "boto3",
    "botocore",
    "urllib3",
    "s3transfer",
    "uvicorn.access",
):
    logging.getLogger(_noisy_lib).setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
