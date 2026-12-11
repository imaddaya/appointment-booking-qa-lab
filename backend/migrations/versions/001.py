"""Initial schema, frozen independently of future model changes."""

from alembic import op
import sqlalchemy as s

revision = "001"
down_revision = None


def upgrade():
    op.create_table(
        "users",
        s.Column("id", s.Integer, primary_key=True),
        s.Column("email", s.String(120), nullable=False, unique=True),
        s.Column("name", s.Text, nullable=False),
        s.Column("password_hash", s.Text, nullable=False),
        s.Column("role", s.Text, nullable=False),
    )
    op.create_table(
        "tokens",
        s.Column("digest", s.String(64), primary_key=True),
        s.Column("user_id", s.Integer, s.ForeignKey("users.id"), nullable=False),
        s.Column("expires_at", s.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "services",
        s.Column("id", s.Integer, primary_key=True),
        s.Column("name", s.Text, nullable=False),
        s.Column("description", s.Text, nullable=False),
    )
    op.create_table(
        "providers",
        s.Column("id", s.Integer, primary_key=True),
        s.Column("name", s.Text, nullable=False),
        s.Column("service_id", s.Integer, s.ForeignKey("services.id"), nullable=False),
    )
    op.create_table(
        "slots",
        s.Column("id", s.Integer, primary_key=True),
        s.Column("provider_id", s.Integer, s.ForeignKey("providers.id"), nullable=False),
        s.Column("starts_at", s.DateTime(timezone=True), nullable=False),
        s.UniqueConstraint("provider_id", "starts_at", name="uq_provider_instant"),
    )
    op.create_index("ix_slots_provider_id", "slots", ["provider_id"])
    op.create_index("ix_slots_starts_at", "slots", ["starts_at"])
    op.create_table(
        "appointments",
        s.Column("id", s.Integer, primary_key=True),
        s.Column("customer_id", s.Integer, s.ForeignKey("users.id"), nullable=False),
        s.Column("service_id", s.Integer, s.ForeignKey("services.id"), nullable=False),
        s.Column("slot_id", s.Integer, s.ForeignKey("slots.id"), nullable=False),
        s.Column("status", s.String(15), nullable=False),
        s.Column("created_at", s.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_appointments_customer_id", "appointments", ["customer_id"])
    op.create_index("ix_appointments_slot_id", "appointments", ["slot_id"])
    op.create_index(
        "uq_confirmed_slot",
        "appointments",
        ["slot_id"],
        unique=True,
        postgresql_where=s.text("status = 'confirmed'"),
    )


def downgrade():
    for name in ("appointments", "slots", "providers", "services", "tokens", "users"):
        op.drop_table(name)
