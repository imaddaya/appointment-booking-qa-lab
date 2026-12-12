from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from threading import Barrier
from zoneinfo import ZoneInfo
import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from slotdesk import db


def auth(d, index):
    result = d["client"].post(
        "/api/session", json={"email": d["users"][index].email, "password": "test-only-password"}
    )
    assert result.status_code == 200
    return {"Authorization": "Bearer " + result.json()["token"]}


def create(d, slot=None, user=0, duration=30, **extra):
    return d["client"].post(
        "/api/appointments",
        headers=d["headers"][user],
        json={
            "service_id": d["service"].id,
            "slot_id": (slot or d["slots"][1]).id,
            "duration_minutes": duration,
            **extra,
        },
    )


def slot_at(d, instant, provider=None):
    identity = (provider or d["provider"]).id
    with db.Session.begin() as session:
        slot = session.scalar(
            select(db.Slot).where(db.Slot.provider_id == identity, db.Slot.starts_at == instant)
        )
        if not slot:
            slot = db.Slot(provider_id=identity, starts_at=instant)
            session.add(slot)
            session.flush()
        return slot


def schedule(d, windows=None, version=0, tz="UTC", buffer=0):
    return {
        "version": version,
        "timezone": tz,
        "buffer_minutes": buffer,
        "days": [
            {"weekday": day, "windows": windows if windows is not None else [{"start": 0, "end": 1440}]}
            for day in range(7)
        ],
    }


def service_body(d, **changes):
    return {
        "name": d["service"].name,
        "description": "Updated service",
        "allowed_durations": [15, 30, 45, 60, 120],
        "default_duration": 30,
        "delivery_mode": "remote",
        "location": "",
        "instructions": "",
        "active": True,
        **changes,
    }


def test_V01_description_duration_and_validation(data):
    r = create(data, duration=60, description="Printer pairing and laptop setup")
    assert r.status_code == 201
    a = r.json()
    assert a["description"] == "Printer pairing and laptop setup" and a["duration_minutes"] == 60
    assert datetime.fromisoformat(a["ends_at"]) - datetime.fromisoformat(a["starts_at"]) == timedelta(hours=1)
    changed = data["client"].patch(
        f"/api/appointments/{a['id']}/description",
        headers=data["headers"][0],
        json={"description": "Bring two laptops"},
    )
    assert changed.status_code == 200 and changed.json()["description"] == "Bring two laptops"
    assert create(data, slot=data["slots"][2], description="x" * 1001).status_code == 422
    assert create(data, slot=data["slots"][2], duration=17).status_code == 422
    assert create(data, slot=data["slots"][2], duration=180).status_code == 422


def test_V02_different_starts_overlap_and_database_constraint(data):
    first = create(data, duration=60).json()
    middle = slot_at(data, data["slots"][1].starts_at + timedelta(minutes=15))
    assert create(data, slot=middle, user=1).status_code == 409
    adjacent = slot_at(data, data["slots"][1].starts_at + timedelta(minutes=60))
    assert create(data, slot=adjacent, user=1).status_code == 201
    with pytest.raises(IntegrityError) as error:
        with db.Session.begin() as session:
            # A different slot ID bypasses exact-slot uniqueness; the range constraint must stop it.
            session.add(
                db.Appointment(
                    customer_id=data["users"][1].id,
                    service_id=data["service"].id,
                    provider_id=data["provider"].id,
                    slot_id=middle.id,
                    starts_at=middle.starts_at,
                    ends_at=middle.starts_at + timedelta(minutes=30),
                    blocks_until=middle.starts_at + timedelta(minutes=30),
                    service_name="Fixture",
                    provider_name="Fixture",
                )
            )
            session.flush()
    assert error.value.orig.sqlstate == "23P01"
    assert (
        data["client"].get(f"/api/appointments/{first['id']}", headers=data["headers"][0]).status_code == 200
    )


def test_V03_racing_overlapping_durations(data):
    middle = slot_at(data, data["slots"][1].starts_at + timedelta(minutes=15))
    barrier = Barrier(2)

    def attempt(index):
        barrier.wait()
        return create(
            data,
            slot=data["slots"][1] if index == 0 else middle,
            user=index,
            duration=60 if index == 0 else 30,
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, [0, 1]))
    assert sorted(outcomes) == [201, 409]
    with db.Session() as session:
        rows = list(
            session.scalars(
                select(db.Appointment).where(
                    db.Appointment.provider_id == data["provider"].id, db.Appointment.status == "confirmed"
                )
            )
        )
        assert len(rows) == 1
    assert create(data, slot=data["slots"][2]).status_code == 201


def test_V04_customer_conflicts_across_providers(data):
    assert create(data).status_code == 201
    assert create(data, slot=data["other_slots"][1]).status_code == 409
    assert create(data, slot=data["other_slots"][1], user=1).status_code == 201
    response = data["client"].get(
        f"/api/slots?service_id={data['service'].id}&provider_id={data['other_provider'].id}&tz=UTC&day={data['slots'][1].starts_at.date()}",
        headers=data["headers"][0],
    )
    assert response.status_code == 200
    assert all(
        x["starts_at"] != data["slots"][1].starts_at.isoformat().replace("+00:00", "Z")
        for x in response.json()
    )


def test_V05_provider_scope_and_catalog_permissions(data):
    own = create(data).json()
    other = create(data, slot=data["other_slots"][1], user=1).json()
    c = data["client"]
    headers = data["headers"][3]
    listing = c.get("/api/appointments", headers=headers).json()
    assert [a["id"] for a in listing["items"]] == [own["id"]]
    assert c.get(f"/api/appointments/{other['id']}", headers=headers).status_code == 403
    assert (
        c.get(f"/api/providers/{data['other_provider'].id}/availability", headers=headers).status_code == 403
    )
    assert c.post("/api/services", headers=headers, json=service_body(data)).status_code == 403
    assert (
        c.get(f"/api/providers/{data['provider'].id}/availability", headers=data["headers"][0]).status_code
        == 403
    )


def test_V06_working_hours_and_closing_boundary(data):
    c = data["client"]
    path = f"/api/providers/{data['provider'].id}/availability"
    saved = c.put(path, headers=data["headers"][3], json=schedule(data, [{"start": 540, "end": 1020}]))
    assert saved.status_code == 200 and saved.json()["version"] == 1
    at_close = slot_at(data, data["slots"][1].starts_at.replace(hour=17))
    assert create(data, slot=at_close).status_code == 409
    half_before = slot_at(data, data["slots"][1].starts_at.replace(hour=16, minute=30))
    assert create(data, slot=half_before, duration=60).status_code == 409
    assert create(data, slot=half_before, duration=30).status_code == 201


def test_V07_protect_bookings_and_schedule_version(data):
    a = create(data).json()
    c = data["client"]
    path = f"/api/providers/{data['provider'].id}/availability"
    denied = c.put(path, headers=data["headers"][3], json=schedule(data, [{"start": 540, "end": 660}]))
    assert denied.status_code == 409 and f"#{a['id']}" in denied.json()["error"]["message"]
    assert c.get(path, headers=data["headers"][3]).json()["version"] == 0
    assert (
        c.put(
            path, headers=data["headers"][3], json=schedule(data, [{"start": 540, "end": 1020}])
        ).status_code
        == 200
    )
    assert c.put(path, headers=data["headers"][2], json=schedule(data)).status_code == 409
    assert (
        c.get(f"/api/appointments/{a['id']}", headers=data["headers"][0]).json()["slot_id"]
        == data["slots"][1].id
    )


def test_V08_leave_protection_and_restore(data):
    a = create(data).json()
    c = data["client"]
    base = f"/api/providers/{data['provider'].id}"
    day = str(data["slots"][1].starts_at.date())
    body = {"version": 0, "from_date": day, "to_date": day, "windows": [], "note": "Annual leave"}
    assert c.post(base + "/exceptions", headers=data["headers"][3], json=body).status_code == 409
    assert c.post(f"/api/appointments/{a['id']}/cancel", headers=data["headers"][0]).status_code == 200
    leave = c.post(base + "/exceptions", headers=data["headers"][3], json=body)
    assert leave.status_code == 200
    assert (
        c.get(
            f"/api/slots?service_id={data['service'].id}&provider_id={data['provider'].id}&day={day}&tz=UTC",
            headers=data["headers"][0],
        ).json()
        == []
    )
    eid = leave.json()["exceptions"][0]["id"]
    assert (
        c.request(
            "DELETE", base + f"/exceptions/{eid}", headers=data["headers"][3], json={"version": 1}
        ).status_code
        == 200
    )
    assert c.get(
        f"/api/slots?service_id={data['service'].id}&provider_id={data['provider'].id}&day={day}&tz=UTC",
        headers=data["headers"][0],
    ).json()


def test_V09_custom_hours_override_closed_week(data):
    c = data["client"]
    base = f"/api/providers/{data['provider'].id}"
    assert (
        c.put(base + "/availability", headers=data["headers"][3], json=schedule(data, [])).status_code == 200
    )
    day = str(data["slots"][1].starts_at.date())
    result = c.post(
        base + "/exceptions",
        headers=data["headers"][3],
        json={"version": 1, "from_date": day, "to_date": day, "windows": [{"start": 720, "end": 780}]},
    )
    assert result.status_code == 200
    options = c.get(
        f"/api/slots?service_id={data['service'].id}&provider_id={data['provider'].id}&day={day}&tz=UTC&duration_minutes=60",
        headers=data["headers"][0],
    ).json()
    assert len(options) == 1 and options[0]["id"] == data["slots"][1].id
    assert create(data, duration=60).status_code == 201
    eid = result.json()["exceptions"][0]["id"]
    assert (
        c.request(
            "DELETE", base + f"/exceptions/{eid}", headers=data["headers"][3], json={"version": 2}
        ).status_code
        == 409
    )


def test_V10_buffers_and_invalid_windows(data):
    c = data["client"]
    path = f"/api/providers/{data['provider'].id}/availability"
    assert c.put(path, headers=data["headers"][3], json=schedule(data, buffer=15)).status_code == 200
    assert create(data).status_code == 201
    at30 = slot_at(data, data["slots"][1].starts_at + timedelta(minutes=30))
    at45 = slot_at(data, data["slots"][1].starts_at + timedelta(minutes=45))
    assert create(data, slot=at30, user=1).status_code == 409
    assert create(data, slot=at45, user=1).status_code == 201
    assert (
        c.put(path, headers=data["headers"][3], json=schedule(data, version=1, buffer=30)).status_code == 409
    )
    assert (
        c.put(
            path,
            headers=data["headers"][3],
            json=schedule(data, [{"start": 540, "end": 660}, {"start": 600, "end": 720}], version=1),
        ).status_code
        == 422
    )


def test_V11_time_zone_changes_preserve_instant_and_date_filters(data):
    c = data["client"]
    headers = data["headers"][0]
    midnight = slot_at(data, data["slots"][1].starts_at.replace(hour=0))
    a = create(data, slot=midnight).json()
    before = a["starts_at"]
    assert (
        c.patch(
            "/api/me", headers=headers, json={"name": "Customer test", "timezone": "America/New_York"}
        ).status_code
        == 200
    )
    detail = c.get(f"/api/appointments/{a['id']}", headers=headers).json()
    assert detail["starts_at"] == before and detail["timezone"] == "America/New_York"
    local_day = midnight.starts_at.astimezone(ZoneInfo("America/New_York")).date()
    assert c.get(f"/api/appointments?day={local_day}", headers=headers).json()["total"] == 1
    assert c.get(f"/api/appointments?day={midnight.starts_at.date()}", headers=headers).json()["total"] == 0
    assert (
        c.patch(
            "/api/me", headers=headers, json={"name": "Customer test", "timezone": "Asia/Tokyo"}
        ).status_code
        == 200
    )
    assert c.get(f"/api/appointments/{a['id']}", headers=headers).json()["starts_at"] == before
    assert (
        c.patch(
            "/api/me", headers=headers, json={"name": "Customer test", "timezone": "Not/AZone"}
        ).status_code
        == 422
    )


@pytest.mark.parametrize(
    "base,day,fall",
    [("2027-03-13T00:00:00+00:00", "2027-03-14", False), ("2027-11-06T00:00:00+00:00", "2027-11-07", True)],
)
def test_V12_dst_gap_and_fold(data, monkeypatch, base, day, fall):
    monkeypatch.setattr(db, "now", lambda: datetime.fromisoformat(base))
    provider_headers = auth(data, 3)
    customer_headers = auth(data, 0)
    body = schedule(data, [], tz="America/New_York")
    body["days"][6]["windows"] = [{"start": 60, "end": 240}]
    c = data["client"]
    assert (
        c.put(
            f"/api/providers/{data['provider'].id}/availability", headers=provider_headers, json=body
        ).status_code
        == 200
    )
    result = c.get(
        f"/api/slots?service_id={data['service'].id}&provider_id={data['provider'].id}&duration_minutes=30&day={day}&tz=America/New_York",
        headers=customer_headers,
    )
    assert result.status_code == 200
    local = [
        datetime.fromisoformat(x["starts_at"]).astimezone(ZoneInfo("America/New_York")) for x in result.json()
    ]
    assert local
    if fall:
        repeats = [x for x in local if x.hour == 1 and x.minute == 0]
        assert len(repeats) == 2 and repeats[0].utcoffset() != repeats[1].utcoffset()
    else:
        assert not any(x.hour == 2 for x in local)
        assert any(x.hour == 1 for x in local) and any(x.hour == 3 for x in local)


def test_V13_removal_cancels_releases_but_keeps_business_history(data):
    c = data["client"]
    a = create(data).json()
    path = f"/api/appointments/{a['id']}"
    assert c.delete(path, headers=data["headers"][1]).status_code == 403
    assert c.delete(path, headers=data["headers"][2]).status_code == 403
    assert c.delete(path, headers=data["headers"][0]).status_code == 204
    assert c.delete(path, headers=data["headers"][0]).status_code == 204
    assert c.get(path, headers=data["headers"][0]).status_code == 404
    assert c.get("/api/appointments", headers=data["headers"][0]).json()["total"] == 0
    retained = c.get(path, headers=data["headers"][2]).json()
    assert retained["status"] == "cancelled" and retained["customer_hidden"]
    assert c.get(path, headers=data["headers"][3]).status_code == 200
    assert create(data, user=1).status_code == 201
    kinds = [e["kind"] for e in c.get(path + "/events", headers=data["headers"][2]).json()]
    assert kinds == ["booked", "cancelled", "removed"]


def test_V14_operator_reasons_joining_history_notifications(data):
    c = data["client"]
    a = create(data).json()
    path = f"/api/appointments/{a['id']}"
    assert (
        c.patch(
            path + "/joining",
            headers=data["headers"][4],
            json={"meeting_url": "https://example.test/session"},
        ).status_code
        == 403
    )
    assert (
        c.patch(
            path + "/joining", headers=data["headers"][3], json={"meeting_url": "javascript:bad"}
        ).status_code
        == 422
    )
    saved = c.patch(
        path + "/joining",
        headers=data["headers"][3],
        json={
            "meeting_url": "https://example.test/session",
            "joining_instructions": "Bring your laptop and printer.",
        },
    )
    assert saved.status_code == 200
    assert (
        c.get(path, headers=data["headers"][0]).json()["joining_instructions"]
        == "Bring your laptop and printer."
    )
    assert c.post(path + "/cancel", headers=data["headers"][3]).status_code == 422
    changed = c.post(
        path + "/cancel",
        headers=data["headers"][2],
        json={"reason": "Provider unavailable; customer contacted"},
    )
    assert (
        changed.status_code == 200
        and changed.json()["cancel_reason"] == "Provider unavailable; customer contacted"
    )
    updates = c.get("/api/notifications", headers=data["headers"][0]).json()
    assert updates["unread"] == 2 and all(n["appointment_id"] == a["id"] for n in updates["items"])
    assert c.get("/api/notifications", headers=data["headers"][1]).json()["unread"] == 0
    assert c.post("/api/notifications/read", headers=data["headers"][0]).status_code == 204
    assert c.get("/api/notifications", headers=data["headers"][0]).json()["unread"] == 0
    events = c.get(path + "/events", headers=data["headers"][0]).json()
    assert [e["kind"] for e in events] == ["booked", "joining_updated", "cancelled"]


def test_V15_staff_assisted_booking_and_provider_transfer(data):
    c = data["client"]
    assert create(data, customer_id=data["users"][1].id).status_code == 403
    assisted = create(data, user=2, customer_id=data["users"][0].id)
    assert assisted.status_code == 201
    a = assisted.json()
    path = f"/api/appointments/{a['id']}/reschedule"
    assert (
        c.post(path, headers=data["headers"][2], json={"slot_id": data["other_slots"][2].id}).status_code
        == 422
    )
    c.patch(
        f"/api/appointments/{a['id']}/joining",
        headers=data["headers"][3],
        json={
            "joining_instructions": "Meet the original provider",
            "meeting_url": "https://example.test/old-room",
        },
    )
    transfer = c.post(
        path,
        headers=data["headers"][2],
        json={"slot_id": data["other_slots"][2].id, "reason": "Customer requested a different provider"},
    )
    assert transfer.status_code == 200 and transfer.json()["provider_id"] == data["other_provider"].id
    assert transfer.json()["joining_instructions"] == transfer.json()["meeting_url"] == ""
    assert c.get(f"/api/appointments/{a['id']}", headers=data["headers"][3]).status_code == 403
    assert c.get(f"/api/appointments/{a['id']}", headers=data["headers"][4]).status_code == 200
    assert create(data, user=1).status_code == 201
    assert c.get("/api/customers", headers=data["headers"][0]).status_code == 403
    assert c.get("/api/customers", headers=data["headers"][2]).status_code == 200


def test_V16_catalog_snapshots_archiving_and_grandfathered_duration(data):
    c = data["client"]
    a = create(data, duration=60).json()
    body = service_body(data, name="Renamed service", allowed_durations=[30], active=False)
    assert (
        c.put(f"/api/services/{data['service'].id}", headers=data["headers"][2], json=body).status_code == 200
    )
    old = c.get(f"/api/appointments/{a['id']}", headers=data["headers"][0]).json()
    assert old["service"] == data["service"].name and old["duration_minutes"] == 60
    assert create(data, slot=data["slots"][2], user=1).status_code == 422
    moved = c.post(
        f"/api/appointments/{a['id']}/reschedule",
        headers=data["headers"][0],
        json={"slot_id": data["slots"][2].id, "duration_minutes": 60},
    )
    assert moved.status_code == 200 and moved.json()["service"] == data["service"].name
    visible = c.get("/api/services", headers=data["headers"][0]).json()
    assert data["service"].id not in [x["id"] for x in visible]


def test_V17_staff_provider_creation_availability_and_retirement(data):
    c = data["client"]
    identity = str(uuid.uuid4())
    body = {
        "name": "Created provider",
        "email": f"{identity}@example.test",
        "initial_password": "initial-password-123",
        "timezone": "Europe/Paris",
        "service_ids": [data["service"].id],
    }
    created = c.post("/api/providers", headers=data["headers"][2], json=body)
    assert created.status_code == 201
    p = created.json()
    data["registry"]["providers"].append(p["id"])
    with db.Session() as session:
        account = session.scalar(select(db.User).where(db.User.email == body["email"]))
    data["registry"]["users"].append(account.id)
    signed = c.post("/api/session", json={"email": body["email"], "password": body["initial_password"]})
    assert signed.status_code == 200 and signed.json()["user"]["role"] == "provider"
    provider_headers = {"Authorization": "Bearer " + signed.json()["token"]}
    empty = c.get(
        f"/api/slots?service_id={data['service'].id}&provider_id={p['id']}", headers=data["headers"][0]
    )
    assert empty.status_code == 200 and empty.json() == []
    assert (
        c.put(
            f"/api/providers/{p['id']}/availability",
            headers=provider_headers,
            json=schedule(data, tz="Europe/Paris"),
        ).status_code
        == 200
    )
    options = c.get(
        f"/api/slots?service_id={data['service'].id}&provider_id={p['id']}", headers=data["headers"][0]
    ).json()
    booked = c.post(
        "/api/appointments",
        headers=data["headers"][0],
        json={"service_id": data["service"].id, "slot_id": options[0]["id"]},
    )
    assert booked.status_code == 201
    retirement = {"name": p["name"], "service_ids": [data["service"].id], "active": False}
    assert c.put(f"/api/providers/{p['id']}", headers=data["headers"][2], json=retirement).status_code == 409
    assert (
        c.post(f"/api/appointments/{booked.json()['id']}/cancel", headers=data["headers"][0]).status_code
        == 200
    )
    assert c.put(f"/api/providers/{p['id']}", headers=data["headers"][2], json=retirement).status_code == 200
    assert (
        c.post(
            "/api/appointments",
            headers=data["headers"][1],
            json={"service_id": data["service"].id, "slot_id": options[0]["id"]},
        ).status_code
        == 422
    )


def test_V18_registration_profile_password_and_no_role_escalation(data):
    c = data["client"]
    email = f"{uuid.uuid4()}@example.test"
    body = {
        "name": "New customer",
        "email": email,
        "password": "customer-password-123",
        "timezone": "Europe/Paris",
    }
    assert c.post("/api/register", json={**body, "role": "staff"}).status_code == 422
    registered = c.post("/api/register", json=body)
    assert registered.status_code == 201 and registered.json()["role"] == "customer"
    data["registry"]["users"].append(registered.json()["id"])
    assert c.post("/api/register", json=body).status_code == 409
    signed = c.post("/api/session", json={"email": email, "password": body["password"]})
    headers = {"Authorization": "Bearer " + signed.json()["token"]}
    assert c.get("/api/customers", headers=headers).status_code == 403
    assert (
        c.post(
            "/api/me/password",
            headers=headers,
            json={"current_password": "wrong", "new_password": "new-password-123"},
        ).status_code
        == 422
    )
    assert (
        c.post(
            "/api/me/password",
            headers=headers,
            json={"current_password": body["password"], "new_password": "short"},
        ).status_code
        == 422
    )
    assert (
        c.post(
            "/api/me/password",
            headers=headers,
            json={"current_password": body["password"], "new_password": "new-password-123"},
        ).status_code
        == 204
    )
    assert c.get("/api/me", headers=headers).status_code == 401
    assert c.post("/api/session", json={"email": email, "password": body["password"]}).status_code == 401
    assert c.post("/api/session", json={"email": email, "password": "new-password-123"}).status_code == 200


def test_V19_outcomes_require_assigned_operator_and_end_time(data, monkeypatch):
    c = data["client"]
    first = create(data).json()
    second = create(data, slot=data["slots"][2], user=1).json()
    path = f"/api/appointments/{first['id']}/outcome"
    assert c.post(path, headers=data["headers"][3], json={"status": "completed"}).status_code == 422
    assert c.post(path, headers=data["headers"][0], json={"status": "completed"}).status_code == 403
    moment = datetime.fromisoformat(first["ends_at"]) + timedelta(seconds=1)
    monkeypatch.setattr(db, "now", lambda: moment)
    headers = auth(data, 3)
    assert c.post(path, headers=headers, json={"status": "completed"}).status_code == 200
    assert c.post(path, headers=headers, json={"status": "no_show"}).status_code == 422
    moment = datetime.fromisoformat(second["ends_at"]) + timedelta(seconds=1)
    assert (
        c.post(
            f"/api/appointments/{second['id']}/outcome",
            headers=auth(data, 3),
            json={"status": "no_show", "reason": "Customer did not attend"},
        ).status_code
        == 200
    )


def test_V20_customer_notice_window_and_operator_override(data, monkeypatch):
    c = data["client"]
    a = create(data).json()
    path = f"/api/appointments/{a['id']}"
    moment = data["slots"][1].starts_at - timedelta(minutes=30)
    monkeypatch.setattr(db, "now", lambda: moment)
    customer = auth(data, 0)
    operator = auth(data, 2)
    assert c.post(path + "/cancel", headers=customer).status_code == 422
    assert c.delete(path, headers=customer).status_code == 422
    assert (
        c.post(path + "/reschedule", headers=customer, json={"slot_id": data["slots"][2].id}).status_code
        == 422
    )
    assert (
        c.post(
            path + "/cancel", headers=operator, json={"reason": "Emergency requested by customer"}
        ).status_code
        == 200
    )
    assert c.post(path + "/cancel", headers=customer).status_code == 200


def test_V21_booking_racing_schedule_closure_never_strands_booking(data):
    c = data["client"]
    barrier = Barrier(2)

    def attempt(index):
        barrier.wait()
        if index == 0:
            return create(data).status_code
        return c.put(
            f"/api/providers/{data['provider'].id}/availability",
            headers=data["headers"][3],
            json=schedule(data, []),
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, [0, 1]))
    assert sorted(outcomes) == [200, 409] or sorted(outcomes) == [201, 409]
    with db.Session() as session:
        appointments = list(
            session.scalars(
                select(db.Appointment).where(
                    db.Appointment.provider_id == data["provider"].id, db.Appointment.status == "confirmed"
                )
            )
        )
        windows = list(
            session.scalars(
                select(db.WorkingWindow).where(db.WorkingWindow.provider_id == data["provider"].id)
            )
        )
        assert bool(appointments) == bool(windows)


def test_V22_stale_concurrent_schedule_saves(data):
    barrier = Barrier(2)
    c = data["client"]

    def attempt(index):
        barrier.wait()
        return c.put(
            f"/api/providers/{data['provider'].id}/availability",
            headers=data["headers"][2 + index],
            json=schedule(data, [{"start": 540 + 60 * index, "end": 1020 + 60 * index}]),
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, [0, 1]))
    assert sorted(outcomes) == [200, 409]
    result = c.get(f"/api/providers/{data['provider'].id}/availability", headers=data["headers"][3]).json()
    assert result["version"] == 1


def test_V23_failed_reschedule_preserves_description_duration_and_old_range(data):
    a = create(data, duration=60, description="Keep these requirements").json()
    assert create(data, slot=data["slots"][2], user=1, duration=60).status_code == 201
    changed = data["client"].post(
        f"/api/appointments/{a['id']}/reschedule",
        headers=data["headers"][0],
        json={"slot_id": data["slots"][2].id, "duration_minutes": 45},
    )
    assert changed.status_code == 409
    with db.Session() as session:
        stored = session.get(db.Appointment, a["id"])
        assert stored.slot_id == data["slots"][1].id and stored.duration_minutes == 60
        assert (
            stored.description == "Keep these requirements"
            and stored.ends_at - stored.starts_at == timedelta(hours=1)
        )
