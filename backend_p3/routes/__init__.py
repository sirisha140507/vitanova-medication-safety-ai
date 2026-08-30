"""Routes package initialization."""

from .analyze import router as analyze_router
from .audit import router as audit_router

__all__ = ["analyze_router", "audit_router"]
