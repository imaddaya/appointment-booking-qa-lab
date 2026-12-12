import uuid
from datetime import timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from slotdesk import db
from slotdesk.api import app, passwords


@pytest.fixture
def data():
    if db.engine.url.database != "slotdesk_test":
        raise RuntimeError("Tests require slotdesk_test, never the demo database")
    with db.Session.begin() as session:
        users = [
            db.User(
                email=f"{uuid.uuid4()}@example.test",
                name=f"Test {role}",
                role=role,
                timezone="Africa/Cairo",
                password_hash=passwords.hash("test-only-password"),
            )
            for role in ("customer", "customer", "staff", "provider", "provider")
        ]
        session.add_all(users)
        service = db.Service(
            name="QA fixture",
            description="Isolated per-test fixture",
            allowed_durations=[15, 30, 45, 60, 120],
        )
        other = db.Service(name="Other fixture", description="Incompatible service")
        session.add_all([service, other])
        session.flush()
        provider = db.Provider(name="QA provider", service_id=service.id, user_id=users[3].id, timezone="UTC")
        other_provider = db.Provider(
            name="Other QA provider", service_id=service.id, user_id=users[4].id, timezone="UTC"
        )
        session.add_all([provider, other_provider])
        session.flush()
        for p in (provider, other_provider):
            session.add(db.ProviderService(provider_id=p.id, service_id=service.id))
            session.add_all(
                [
                    db.WorkingWindow(provider_id=p.id, weekday=d, start_minute=0, end_minute=1440)
                    for d in range(7)
                ]
            )
        anchor = db.now().replace(hour=12, minute=0, second=0, microsecond=0)
        slots = [
            db.Slot(provider_id=provider.id, starts_at=anchor + timedelta(days=i))
            for i in (-1, 1, 2, 3, 4, 5, 6, 7)
        ]
        session.add_all(slots)
        other_slots = [db.Slot(provider_id=other_provider.id, starts_at=s.starts_at) for s in slots]
        session.add_all(other_slots)
        session.flush()
    client = TestClient(app)
    headers = []
    for user in users:
        r = client.post("/api/session", json={"email": user.email, "password": "test-only-password"})
        headers.append({"Authorization": "Bearer " + r.json()["token"]})
    registry = {"users": [], "providers": [], "services": []}
    yield {
        "registry": registry,
        "client": client,
        "users": users,
        "headers": headers,
        "slots": slots,
        "service": service,
        "other": other,
        "provider": provider,
        "other_provider": other_provider,
        "other_slots": other_slots,
    }
    with db.Session.begin() as session:
        user_ids = [u.id for u in users] + registry["users"]
        provider_ids = [provider.id, other_provider.id] + registry["providers"]
        session.execute(delete(db.Appointment).where(db.Appointment.customer_id.in_(user_ids)))
        session.execute(delete(db.Token).where(db.Token.user_id.in_(user_ids)))
        session.execute(delete(db.Slot).where(db.Slot.provider_id.in_(provider_ids)))
        session.execute(delete(db.Provider).where(db.Provider.id.in_(provider_ids)))
        for model, ids in [(db.Service, [service.id, other.id] + registry["services"]), (db.User, user_ids)]:
            session.execute(delete(model).where(model.id.in_(ids)))
