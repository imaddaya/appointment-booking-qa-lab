import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from sqlalchemy import select
from sqlalchemy import text
from pwdlib import PasswordHash
from .db import Session, User, Service, Provider, Slot, now


def main():
    password = os.getenv("DEMO_PASSWORD")
    if not password or password.startswith("replace-"):
        raise RuntimeError("Set DEMO_PASSWORD in the local .env before seeding")
    with Session.begin() as session:
        for name, email, role in [
            ("Customer A", "a@example.test", "customer"),
            ("Customer B", "b@example.test", "customer"),
            ("Staff", "staff@example.test", "staff"),
        ]:
            if not session.scalar(select(User).where(User.email == email)):
                session.add(
                    User(
                        name=name,
                        email=email,
                        role=role,
                        password_hash=PasswordHash.recommended().hash(password),
                    )
                )
        if not session.get(Service, 1):
            session.add_all(
                [
                    Service(
                        id=1, name="Device setup", description="A fictional device configuration session."
                    ),
                    Service(
                        id=2, name="Design consultation", description="Discuss a fictional design project."
                    ),
                ]
            )
            session.flush()
            session.add_all(
                [
                    Provider(id=1, name="Maya Hassan", service_id=1),
                    Provider(id=2, name="Omar Nabil", service_id=1),
                    Provider(id=3, name="Lina Adel", service_id=2),
                ]
            )
            session.flush()
        start = now().astimezone(ZoneInfo("Africa/Cairo")).date()
        for table in ("services", "providers"):
            session.execute(
                text(f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), (SELECT MAX(id) FROM {table}))")
            )
        for d in range(1, 22):
            for hour in (9, 10, 11, 13, 14, 15):
                instant = datetime.combine(
                    start + timedelta(days=d), datetime.min.time(), ZoneInfo("Africa/Cairo")
                ).replace(hour=hour)
                for provider_id in (1, 2, 3):
                    if not session.scalar(
                        select(Slot).where(Slot.provider_id == provider_id, Slot.starts_at == instant)
                    ):
                        session.add(Slot(provider_id=provider_id, starts_at=instant))
    print("Fictional accounts, services and future slots seeded; existing appointments preserved.")


if __name__ == "__main__":
    main()
