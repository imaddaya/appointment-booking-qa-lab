from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from sqlalchemy import func, select
from slotdesk import db


def book(d, slot=1, user=0, service=None):
    return d["client"].post(
        "/api/appointments",
        headers=d["headers"][user],
        json={"service_id": service or d["service"].id, "slot_id": d["slots"][slot].id},
    )


def test_B01_booking_persistence_and_utc(data):
    r = book(data)
    assert r.status_code == 201
    a = r.json()
    assert a["timezone"] == "Africa/Cairo"
    with db.Session() as session:
        stored = session.get(db.Appointment, a["id"])
        assert stored.customer_id == data["users"][0].id
        assert session.get(db.Slot, stored.slot_id).starts_at == data["slots"][1].starts_at


def test_B02_validation_and_clock_boundary(data, monkeypatch):
    assert book(data, slot=0).status_code == 422
    assert book(data, service=data["other"].id).status_code == 422
    monkeypatch.setattr(db, "now", lambda: data["slots"][1].starts_at)
    token = (
        data["client"]
        .post("/api/session", json={"email": data["users"][0].email, "password": "test-only-password"})
        .json()["token"]
    )
    data["headers"][0] = {"Authorization": "Bearer " + token}
    assert book(data).status_code == 422


def test_B03_ownership_and_staff(data):
    a = book(data).json()
    for route, method in [
        (f"/api/appointments/{a['id']}", "get"),
        (f"/api/appointments/{a['id']}/cancel", "post"),
    ]:
        assert getattr(data["client"], method)(route, headers=data["headers"][1]).status_code == 403
    assert data["client"].get("/api/appointments?staff=true", headers=data["headers"][0]).status_code == 403
    assert data["client"].get("/api/appointments?staff=true", headers=data["headers"][2]).status_code == 200
    assert book(data, slot=2, user=2).status_code == 422
    assert (
        data["client"]
        .post(
            f"/api/appointments/{a['id']}/reschedule",
            headers=data["headers"][1],
            json={"slot_id": data["slots"][2].id},
        )
        .status_code
        == 403
    )


def test_B04_cancel_releases_and_repeat_is_harmless(data):
    a = book(data).json()
    route = f"/api/appointments/{a['id']}/cancel"
    assert data["client"].post(route, headers=data["headers"][0]).json()["status"] == "cancelled"
    assert data["client"].post(route, headers=data["headers"][0]).status_code == 200
    assert book(data, user=1).status_code == 201
    assert (
        data["client"]
        .post(
            f"/api/appointments/{a['id']}/reschedule",
            headers=data["headers"][0],
            json={"slot_id": data["slots"][2].id},
        )
        .status_code
        == 422
    )


def test_B05_failed_reschedule_is_atomic(data):
    first = book(data).json()
    assert book(data, slot=2, user=1).status_code == 201
    route = f"/api/appointments/{first['id']}/reschedule"
    assert (
        data["client"]
        .post(route, headers=data["headers"][0], json={"slot_id": data["slots"][2].id})
        .status_code
        == 409
    )
    with db.Session() as session:
        assert session.get(db.Appointment, first["id"]).slot_id == data["slots"][1].id
    assert (
        data["client"]
        .post(route, headers=data["headers"][0], json={"slot_id": data["slots"][3].id})
        .status_code
        == 200
    )
    assert book(data, user=1).status_code == 201


def test_B06_independent_connections_race(data):
    barrier = Barrier(2)

    def attempt(i):
        barrier.wait()
        return book(data, user=i).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, [0, 1]))
    assert sorted(outcomes) == [201, 409]
    with db.Session() as session:
        assert (
            session.scalar(
                select(func.count())
                .select_from(db.Appointment)
                .where(db.Appointment.slot_id == data["slots"][1].id, db.Appointment.status == "confirmed")
            )
            == 1
        )
    assert book(data, slot=2).status_code == 201


def test_B07_pagination_filter_and_isolation(data):
    for i in range(1, 7):
        assert book(data, slot=i).status_code == 201
    c = data["client"]
    h = data["headers"][0]
    first = c.get("/api/appointments?page_size=5", headers=h).json()
    second = c.get("/api/appointments?page_size=5&page=2", headers=h).json()
    assert first["total"] == 6 and len(first["items"]) == 5 and len(second["items"]) == 1
    assert c.get("/api/appointments", headers=data["headers"][1]).json()["total"] == 0
    assert c.get("/api/appointments?status=cancelled", headers=h).json()["total"] == 0
    assert c.get("/api/appointments?page=0", headers=h).status_code == 422


def test_B08_expiry_logout_bad_login(data, monkeypatch):
    c = data["client"]
    assert (
        c.post("/api/session", json={"email": data["users"][0].email, "password": "wrong"}).status_code == 401
    )
    assert c.get("/api/services").status_code == 401
    assert c.delete("/api/session", headers=data["headers"][1]).status_code == 204
    assert c.get("/api/me", headers=data["headers"][1]).status_code == 401
    future = db.now() + timedelta(hours=3)
    monkeypatch.setattr(db, "now", lambda: future)
    assert c.get("/api/me", headers=data["headers"][0]).status_code == 401


def test_B09_readiness_checks_database(data, monkeypatch):
    assert data["client"].get("/api/ready").status_code == 200

    class UnavailableSession:
        def __enter__(self):
            raise ConnectionError("Controlled unavailable database")

        def __exit__(self, *args):
            pass

    monkeypatch.setattr(db, "Session", UnavailableSession)
    assert data["client"].get("/api/health").status_code == 200
    assert data["client"].get("/api/ready").status_code == 503
