"""Pydantic validation schemas for product & inventory endpoints.

Author: Leo Zheng
"""

from __future__ import annotations

from decimal import Decimal
from pydantic import BaseModel, Field, field_validator


class ProductCreateRequest(BaseModel):
    sku: str = Field(min_length=2, max_length=32)
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=50)
    description: str = Field(default="", max_length=1000)
    price: Decimal = Field(ge=Decimal("0.01"), le=Decimal("99999.99"))
    stock_quantity: int = Field(ge=0, le=100000)
    image_url: str = Field(default="", max_length=255)
    is_active: bool = True

    @field_validator("sku", "name", "category", "description", "image_url")
    @classmethod
    def strip_strings(cls, value: str) -> str:
        return value.strip()


class ProductUpdateRequest(BaseModel):
    sku: str | None = Field(default=None, min_length=2, max_length=32)
    name: str | None = Field(default=None, min_length=2, max_length=120)
    category: str | None = Field(default=None, min_length=2, max_length=50)
    description: str | None = Field(default=None, max_length=1000)
    price: Decimal | None = Field(default=None, ge=Decimal("0.01"), le=Decimal("99999.99"))
    stock_quantity: int | None = Field(default=None, ge=0, le=100000)
    image_url: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None

    @field_validator("sku", "name", "category", "description", "image_url")
    @classmethod
    def strip_optional_strings(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None
