"""Structured API exceptions for consistent JSON error payloads.

Author: Leo Zheng
"""

from __future__ import annotations

from typing import Any


class APIError(Exception):
    """Domain exception serialized into standard HTTP JSON errors."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        code: str = "BAD_REQUEST",
        details: Any | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "error": {
                "code": self.code,
                "message": self.message,
            }
        }
        if self.details is not None:
            payload["error"]["details"] = self.details
        return payload
