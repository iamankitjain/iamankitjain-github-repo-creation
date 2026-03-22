import re

from pydantic import BaseModel, field_validator


class RepoCreateRequest(BaseModel):
    account_alias: str
    repo_name: str
    private: bool = True
    description: str | None = None

    @field_validator("account_alias")
    @classmethod
    def validate_account_alias(cls, v: str) -> str:
        v = v.strip()
        if not re.match(r"^[a-zA-Z0-9_-]{1,50}$", v):
            raise ValueError("Alias must be 1–50 characters: letters, numbers, hyphens, underscores")
        return v

    @field_validator("repo_name")
    @classmethod
    def validate_repo_name(cls, v: str) -> str:
        v = v.strip()
        if not re.match(r"^[a-zA-Z0-9._-]{1,100}$", v):
            raise ValueError("Repo name must be 1–100 characters: letters, numbers, . - _")
        return v


class RepoCreateResponse(BaseModel):
    html_url: str
    clone_url: str
    ssh_url: str


class RepoInfo(BaseModel):
    account_alias: str
    name: str
    full_name: str
    description: str | None
    private: bool
    html_url: str
    stars: int
    language: str | None
    updated_at: str
    default_branch: str
