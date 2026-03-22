import re

from pydantic import BaseModel, field_validator


class AccountCreate(BaseModel):
    alias: str
    token: str

    @field_validator("alias")
    @classmethod
    def validate_alias(cls, v: str) -> str:
        v = v.strip()
        if not re.match(r"^[a-zA-Z0-9_-]{1,50}$", v):
            raise ValueError("Alias must be 1–50 characters: letters, numbers, hyphens, underscores")
        return v


class AccountOut(BaseModel):
    alias: str
    github_username: str
    created_at: str
