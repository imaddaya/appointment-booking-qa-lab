"""Preserve old bookings and add real scheduling/role workflows."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "003"
down_revision = "002"


def upgrade():
    op.add_column(
        "users", sa.Column("timezone", sa.String(80), nullable=False, server_default="Africa/Cairo")
    )
    for column in [
        sa.Column("active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("allowed_durations", JSONB, nullable=False, server_default="[30]"),
        sa.Column("default_duration", sa.Integer, nullable=False, server_default="30"),
        sa.Column("delivery_mode", sa.String(20), nullable=False, server_default="remote"),
        sa.Column("location", sa.Text, nullable=False, server_default=""),
        sa.Column("instructions", sa.Text, nullable=False, server_default=""),
    ]:
        op.add_column("services", column)
    for column in [
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id"), nullable=True),
        sa.Column("timezone", sa.String(80), nullable=False, server_default="Africa/Cairo"),
        sa.Column("active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("buffer_minutes", sa.Integer, nullable=False, server_default="0"),
        sa.Column("schedule_version", sa.Integer, nullable=False, server_default="0"),
        sa.Column("slots_through", sa.Date, nullable=True),
    ]:
        op.add_column("providers", column)
    op.create_unique_constraint("uq_provider_user", "providers", ["user_id"])
    op.create_table(
        "provider_services",
        sa.Column(
            "provider_id", sa.Integer, sa.ForeignKey("providers.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column("service_id", sa.Integer, sa.ForeignKey("services.id"), primary_key=True),
    )
    op.execute("INSERT INTO provider_services(provider_id,service_id) SELECT id,service_id FROM providers")
    op.create_table(
        "working_windows",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "provider_id", sa.Integer, sa.ForeignKey("providers.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("weekday", sa.Integer, nullable=False),
        sa.Column("start_minute", sa.Integer, nullable=False),
        sa.Column("end_minute", sa.Integer, nullable=False),
        sa.CheckConstraint(
            "weekday BETWEEN 0 AND 6 AND start_minute >= 0 AND end_minute <= 1440 AND start_minute < end_minute AND start_minute % 15 = 0 AND end_minute % 15 = 0",
            name="ck_working_window",
        ),
    )
    op.create_index("ix_working_windows_provider_id", "working_windows", ["provider_id"])
    # Preserve the old demo's bookable days; providers can subsequently edit these windows.
    op.execute(
        "INSERT INTO working_windows(provider_id,weekday,start_minute,end_minute) SELECT p.id,d,540,720 FROM providers p CROSS JOIN generate_series(0,6) d UNION ALL SELECT p.id,d,780,1020 FROM providers p CROSS JOIN generate_series(0,6) d"
    )
    op.create_table(
        "date_exceptions",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "provider_id", sa.Integer, sa.ForeignKey("providers.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("day", sa.Date, nullable=False),
        sa.Column("windows", JSONB, nullable=False),
        sa.Column("note", sa.Text, nullable=False, server_default=""),
        sa.UniqueConstraint("provider_id", "day", name="uq_provider_exception_day"),
    )
    op.create_index("ix_date_exceptions_provider_id", "date_exceptions", ["provider_id"])
    for column in [
        sa.Column("provider_id", sa.Integer, sa.ForeignKey("providers.id")),
        sa.Column("starts_at", sa.DateTime(timezone=True)),
        sa.Column("ends_at", sa.DateTime(timezone=True)),
        sa.Column("blocks_until", sa.DateTime(timezone=True)),
        sa.Column("duration_minutes", sa.Integer, nullable=False, server_default="30"),
        sa.Column("buffer_minutes", sa.Integer, nullable=False, server_default="0"),
        sa.Column("service_name", sa.Text, nullable=False, server_default=""),
        sa.Column("provider_name", sa.Text, nullable=False, server_default=""),
        sa.Column("delivery_mode", sa.String(20), nullable=False, server_default="remote"),
        sa.Column("location", sa.Text, nullable=False, server_default=""),
        sa.Column("description", sa.Text, nullable=False, server_default=""),
        sa.Column("joining_instructions", sa.Text, nullable=False, server_default=""),
        sa.Column("meeting_url", sa.Text, nullable=False, server_default=""),
        sa.Column("cancel_reason", sa.Text, nullable=False, server_default=""),
        sa.Column("customer_hidden", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    ]:
        op.add_column("appointments", column)
    op.execute(
        "UPDATE appointments a SET provider_id=s.provider_id, starts_at=s.starts_at, ends_at=s.starts_at+interval '30 minutes', blocks_until=s.starts_at+interval '30 minutes', provider_name=p.name, service_name=v.name FROM slots s,providers p,services v WHERE a.slot_id=s.id AND s.provider_id=p.id AND a.service_id=v.id"
    )
    for field in ("provider_id", "starts_at", "ends_at", "blocks_until"):
        op.alter_column("appointments", field, nullable=False)
    op.create_index("ix_appointments_provider_id", "appointments", ["provider_id"])
    op.create_index("ix_appointments_starts_at", "appointments", ["starts_at"])
    op.create_check_constraint(
        "ck_appointment_interval",
        "appointments",
        "ends_at > starts_at AND blocks_until >= ends_at AND duration_minutes BETWEEN 15 AND 120 AND duration_minutes % 15 = 0 AND buffer_minutes BETWEEN 0 AND 60 AND buffer_minutes % 15 = 0",
    )
    op.create_check_constraint(
        "ck_appointment_status", "appointments", "status IN ('confirmed','cancelled','completed','no_show')"
    )
    op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
    op.execute(
        "ALTER TABLE appointments ADD CONSTRAINT no_provider_overlap EXCLUDE USING gist (provider_id WITH =, tstzrange(starts_at,blocks_until,'[)') WITH &&) WHERE (status='confirmed')"
    )
    op.create_table(
        "appointment_events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "appointment_id", sa.Integer, sa.ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("actor_name", sa.Text, nullable=False),
        sa.Column("actor_role", sa.Text, nullable=False),
        sa.Column("kind", sa.Text, nullable=False),
        sa.Column("message", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_appointment_events_appointment_id", "appointment_events", ["appointment_id"])
    op.execute(
        "INSERT INTO appointment_events(appointment_id,actor_name,actor_role,kind,message,created_at) SELECT id,'SlotDesk','system','preserved','Existing booking preserved during the scheduling upgrade.',created_at FROM appointments"
    )
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "appointment_id", sa.Integer, sa.ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("message", sa.Text, nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])


def downgrade():
    raise RuntimeError(
        "This data-preserving expansion is forward-only. Restore the project backup to roll back."
    )
