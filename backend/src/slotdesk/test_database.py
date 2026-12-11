"""Create only the fixed dedicated test database; never drop or reset data."""

from sqlalchemy import create_engine, text
from .db import engine

if engine.url.database != "slotdesk":
    raise RuntimeError("Run test database setup against the project's demo database")
with create_engine(engine.url, isolation_level="AUTOCOMMIT").connect() as connection:
    if not connection.scalar(text("SELECT 1 FROM pg_database WHERE datname = 'slotdesk_test'")):
        connection.execute(text("CREATE DATABASE slotdesk_test"))
print("slotdesk_test is available and distinct from slotdesk")
