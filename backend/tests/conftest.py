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
                password_hash=passwords.hash("test-only-password"),
            )
            for role in ("customer", "customer", "staff")
        ]
        session.add_all(users)
        service = db.Service(name="QA fixture", description="Isolated per-test fixture")
        other = db.Service(name="Other fixture", description="Incompatible service")
        session.add_all([service, other])
        session.flush()
        provider = db.Provider(name="QA provider", service_id=service.id)
        session.add(provider)
        session.flush()
        slots = [
            db.Slot(provider_id=provider.id, starts_at=db.now() + timedelta(days=i))
            for i in (-1, 1, 2, 3, 4, 5, 6, 7)
        ]
        session.add_all(slots)
        session.flush()
    client = TestClient(app)
    headers = []
    for user in users:
        r = client.post("/api/session", json={"email": user.email, "password": "test-only-password"})
        headers.append({"Authorization": "Bearer " + r.json()["token"]})
    yield {
        "client": client,
        "users": users,
        "headers": headers,
        "slots": slots,
        "service": service,
        "other": other,
        "provider": provider,
    }
    with db.Session.begin() as session:
        session.execute(delete(db.Appointment).where(db.Appointment.customer_id.in_([u.id for u in users])))
        session.execute(delete(db.Token).where(db.Token.user_id.in_([u.id for u in users])))
        session.execute(delete(db.Slot).where(db.Slot.id.in_([s.id for s in slots])))
        session.delete(session.get(db.Provider, provider.id))
        for model, ids in [(db.Service, [service.id, other.id]), (db.User, [u.id for u in users])]:
            session.execute(delete(model).where(model.id.in_(ids)))
