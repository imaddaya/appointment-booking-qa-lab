import os
from sqlalchemy import select, text
from pwdlib import PasswordHash
from . import db
from .scheduling import ensure_slots


def main():
    password = os.getenv("DEMO_PASSWORD")
    if not password or password.startswith("replace-"):
        raise RuntimeError("Set DEMO_PASSWORD in the local .env before seeding")
    with db.Session.begin() as session:
        accounts = {}
        for name, email, role in [
            ("Customer A", "a@example.test", "customer"),
            ("Customer B", "b@example.test", "customer"),
            ("Staff", "staff@example.test", "staff"),
            ("Maya Hassan", "maya@example.test", "provider"),
            ("Omar Nabil", "omar@example.test", "provider"),
            ("Lina Adel", "lina@example.test", "provider"),
        ]:
            account = session.scalar(select(db.User).where(db.User.email == email))
            if not account:
                account = db.User(
                    name=name,
                    email=email,
                    role=role,
                    timezone="Africa/Cairo",
                    password_hash=PasswordHash.recommended().hash(password),
                )
                session.add(account)
                session.flush()
            accounts[email] = account
        for identity, name, description, durations in [
            (1, "Device setup", "Help setting up devices, software and printers.", [30, 60]),
            (2, "Design consultation", "Discuss a design project and plan the next steps.", [30, 45, 60]),
        ]:
            if not session.get(db.Service, identity):
                session.add(
                    db.Service(
                        id=identity,
                        name=name,
                        description=description,
                        allowed_durations=durations,
                        default_duration=30,
                        delivery_mode="remote",
                        instructions="Your provider can share joining instructions in the appointment details.",
                    )
                )
        session.flush()
        for identity, name, email, service_id in [
            (1, "Maya Hassan", "maya@example.test", 1),
            (2, "Omar Nabil", "omar@example.test", 1),
            (3, "Lina Adel", "lina@example.test", 2),
        ]:
            p = session.get(db.Provider, identity)
            if not p:
                p = db.Provider(
                    id=identity,
                    name=name,
                    user_id=accounts[email].id,
                    service_id=service_id,
                    timezone="Africa/Cairo",
                )
                session.add(p)
                session.flush()
                session.add(db.ProviderService(provider_id=p.id, service_id=service_id))
                session.add_all(
                    [
                        db.WorkingWindow(provider_id=p.id, weekday=d, start_minute=start, end_minute=end)
                        for d in range(7)
                        for start, end in [(540, 720), (780, 1020)]
                    ]
                )
            elif p.user_id is None:
                p.user_id = accounts[email].id
            ensure_slots(session, p)
        for table in ("services", "providers"):
            session.execute(
                text(
                    f"SELECT setval(pg_get_serial_sequence('{table}','id'), COALESCE(MAX(id),1), COUNT(*)>0) FROM {table}"
                )
            )
    print("Demo accounts and candidate starts ready; existing bookings and edited catalog/hours preserved.")


if __name__ == "__main__":
    main()
