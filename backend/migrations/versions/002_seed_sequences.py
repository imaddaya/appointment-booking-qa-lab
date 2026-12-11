"""Repair sequences in databases seeded with explicit reference IDs."""

from alembic import op
import sqlalchemy as sa

revision = "002"
down_revision = "001"


def upgrade():
    for table in ("services", "providers"):
        op.execute(
            sa.text(
                f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
                f"COALESCE(MAX(id), 1), COUNT(*) > 0) FROM {table}"
            )
        )


def downgrade():
    pass  # Sequence repair is safe to retain on downgrade.
