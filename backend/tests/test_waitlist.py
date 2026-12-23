import pytest
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from sqlalchemy import select
from slotdesk import db


def test_fifo_offers_hold_and_accept_idempotently(data):
    c, h = data["client"], data["headers"]
    body = {"service_id": data["service"].id, "slot_id": data["slots"][2].id, "duration_minutes": 30}
    booking = c.post("/api/appointments", headers=h[0], json=body).json()
    first = c.post("/api/waitlist", headers=h[1], json=body).json()
    second = c.post("/api/waitlist", headers=h[0], json=body).json()
    assert c.post("/api/waitlist", headers=h[1], json=body).json()["id"] == first["id"]
    assert c.post(f"/api/waitlist/{first['id']}/accept", headers=h[0]).status_code == 404
    assert c.post(f"/api/appointments/{booking['id']}/cancel", headers=h[0]).status_code == 200
    rows = c.get("/api/waitlist", headers=h[1]).json()
    assert rows[0]["status"] == "offered"
    available = c.get(
        f"/api/slots?provider_id={data['provider'].id}&service_id={data['service'].id}", headers=h[0]
    ).json()
    assert body["slot_id"] not in [slot["id"] for slot in available]
    assert c.post("/api/appointments", headers=h[0], json=body).status_code == 409
    assert c.post(f"/api/waitlist/{first['id']}/cancel", headers=h[1]).status_code == 200
    assert c.get("/api/waitlist", headers=h[0]).json()[0]["status"] == "offered"

    def accept(_):
        return c.post(f"/api/waitlist/{second['id']}/accept", headers=h[0])

    with ThreadPoolExecutor(2) as pool:
        responses = list(pool.map(accept, range(2)))
    assert [r.status_code for r in responses] == [200, 200]
    assert len({r.json()["id"] for r in responses}) == 1
    assert c.post("/api/appointments", headers=h[1], json=body).status_code == 409


def test_expired_offer_advances_and_noncustomers_rejected(data):
    c, h = data["client"], data["headers"]
    body = {"service_id": data["service"].id, "slot_id": data["slots"][3].id, "duration_minutes": 30}
    booking = c.post("/api/appointments", headers=h[0], json=body).json()
    first = c.post("/api/waitlist", headers=h[1], json=body).json()
    second = c.post("/api/waitlist", headers=h[0], json=body).json()
    c.post(f"/api/appointments/{booking['id']}/cancel", headers=h[0])
    with db.Session.begin() as session:
        row = session.get(db.WaitlistEntry, first["id"])
        row.offered_until = db.now() - timedelta(seconds=1)
    assert c.post(f"/api/waitlist/{first['id']}/accept", headers=h[1]).status_code == 409
    assert c.get("/api/waitlist", headers=h[0]).json()[0]["status"] == "offered"
    assert c.get("/api/waitlist", headers=h[2]).status_code == 403
    assert c.post(f"/api/waitlist/{second['id']}/accept", headers=h[0]).status_code == 200
    with db.Session() as session:
        assert (
            len(
                list(
                    session.scalars(
                        select(db.Appointment).where(
                            db.Appointment.slot_id == body["slot_id"], db.Appointment.status == "confirmed"
                        )
                    )
                )
            )
            == 1
        )



@pytest.mark.parametrize("change", ["archive", "duration"])
def test_offer_revalidates_service_and_releases_invalid_hold(data, change):
    c, h = data["client"], data["headers"]
    body = {"service_id": data["service"].id, "slot_id": data["slots"][4].id, "duration_minutes": 30}
    booking = c.post("/api/appointments", headers=h[0], json=body).json()
    offer = c.post("/api/waitlist", headers=h[1], json=body).json()
    c.post(f"/api/appointments/{booking['id']}/cancel", headers=h[0])
    assert c.get("/api/waitlist", headers=h[1]).json()[0]["status"] == "offered"
    with db.Session.begin() as session:
        service = session.get(db.Service, data["service"].id)
        if change == "archive":
            service.active = False
        else:
            service.allowed_durations = [60]
    assert c.post(f"/api/waitlist/{offer['id']}/accept", headers=h[1]).status_code == 422
    assert c.get("/api/waitlist", headers=h[1]).json()[0]["status"] == "cancelled"
    with db.Session() as session:
        assert not session.scalar(
            select(db.Appointment.id).where(
                db.Appointment.slot_id == body["slot_id"], db.Appointment.status == "confirmed"
            )
        )
