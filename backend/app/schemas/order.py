"""Pydantic validation schemas for order & review endpoints.

Author: Leo Zheng
"""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator


class OrderItemInput(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=999)


class OrderCreateRequest(BaseModel):
    items: list[OrderItemInput] = Field(min_length=1)
    shipping_note: str = Field(default="", max_length=255)

    @field_validator("shipping_note")
    @classmethod
    def strip_note(cls, value: str) -> str:
        return value.strip()


class OrderStatusUpdateRequest(BaseModel):
    status: Literal["Pending", "Preparing", "Completed"]


class ReviewCreateRequest(BaseModel):
    product_id: int = Field(gt=0)
    order_id: int | None = Field(default=None, gt=0)
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=1000)

    @field_validator("comment")
    @classmethod
    def strip_comment(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Review comment must be at least 3 characters.")
        return cleaned
