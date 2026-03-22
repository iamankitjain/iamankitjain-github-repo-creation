from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    dynamodb_table: str = "github-repo-creator-accounts"

    class Config:
        env_file = ".env"


settings = Settings()
