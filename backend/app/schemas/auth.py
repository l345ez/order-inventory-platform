"""Pydantic validation schemas for authentication endpoints.

Author: Leo Zheng
"""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=40)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        cleaned = value.strip()
        if not re.match(r"^[a-zA-Z][a-zA-Z0-9_-]*$", cleaned):
            raise ValueError(
                "Username must start with a letter and contain only letters, numbers, underscores, or hyphens."
            )
        return cleaned


class LoginRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("identifier")
    @classmethod
    def strip_identifier(cls, value: str) -> str:
        return value.strip()


class DemoLoginRequest(BaseModel):
    role: Literal["customer", "admin"]
