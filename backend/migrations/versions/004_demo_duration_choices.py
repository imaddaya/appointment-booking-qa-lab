"""Give the two original demo services useful initial duration choices."""

from alembic import op

revision = "004"
down_revision = "003"


def upgrade():
    # One-time migration, never a seed/reset of staff's later configuration.
    op.execute(
        "UPDATE services SET allowed_durations='[30,60]'::jsonb WHERE id=1 AND name='Device setup' AND allowed_durations='[30]'::jsonb"
    )
    op.execute(
        "UPDATE services SET allowed_durations='[30,45,60]'::jsonb WHERE id=2 AND name='Design consultation' AND allowed_durations='[30]'::jsonb"
    )


def downgrade():
    pass  # Existing duration choices are safe to retain; bookings must not be shortened.
