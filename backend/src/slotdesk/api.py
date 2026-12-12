"""ASGI entry point; business routes are grouped in api_routes."""

from .api_routes import app, passwords

__all__ = ["app", "passwords"]
