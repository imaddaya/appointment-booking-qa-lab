"""FIFO offers reserve cancelled times for 30 minutes; no external messages."""

from datetime import timedelta
from fastapi import HTTPException, Query
from pydantic import Field
from sqlalchemy import select
from . import db, schemas as s
from .scheduling import LEAD, duration_for, validate_interval


def advance(session, provider_id):
    rows = list(
        session.scalars(
            select(db.WaitlistEntry)
            .join(db.Slot)
            .where(db.Slot.provider_id == provider_id, db.WaitlistEntry.status.in_(["waiting", "offered"]))
            .order_by(db.WaitlistEntry.id)
        )
    )
    for row in rows:
        slot = session.get(db.Slot, row.slot_id)
        service = session.get(db.Service, row.service_id)
        provider = session.get(db.Provider, provider_id)
        if not service.active or not provider.active or row.duration_minutes not in service.allowed_durations:
            row.status = "cancelled"
            continue
        if slot.starts_at < db.now() + LEAD or (row.status == "offered" and row.offered_until <= db.now()):
            row.status = "expired"
    session.flush()
    for row in rows:
        if row.status != "waiting":
            continue
        slot = session.get(db.Slot, row.slot_id)
        provider = session.get(db.Provider, provider_id)
        service = session.get(db.Service, row.service_id)
        if not service.active or not provider.active:
            row.status = "cancelled"
            continue
        try:
            validate_interval(
                session, provider, service, slot.starts_at, row.duration_minutes, row.customer_id
            )
        except HTTPException:
            continue
        row.status = "offered"
        row.offered_until = min(db.now() + timedelta(minutes=30), slot.starts_at - LEAD)
        session.flush()


def guard(session, provider_id):
    # All reservation writers already hold the provider row lock.
    advance(session, provider_id)


class Join(s.Input):
    service_id: int = Field(ge=1)
    slot_id: int = Field(ge=1)
    duration_minutes: int = Field(ge=15, le=120, multiple_of=15)


def install(app, Auth, locked, event, appointment_data):
    def customer(user):
        if user.role != "customer":
            raise HTTPException(403, "Use a customer account for the waitlist")

    def view(session, row):
        slot = session.get(db.Slot, row.slot_id)
        provider = session.get(db.Provider, slot.provider_id)
        return {
            "id": row.id,
            "slot_id": row.slot_id,
            "service": session.get(db.Service, row.service_id).name,
            "provider": provider.name,
            "starts_at": slot.starts_at,
            "duration_minutes": row.duration_minutes,
            "status": row.status,
            "offered_until": row.offered_until,
            "appointment_id": row.appointment_id,
        }

    @app.get("/api/waitlist/slots")
    def full_slots(user: Auth, provider_id: int = Query(ge=1), service_id: int = Query(ge=1)):
        customer(user)
        with db.Session() as session:
            rows = session.scalars(
                select(db.Appointment)
                .where(
                    db.Appointment.provider_id == provider_id,
                    db.Appointment.service_id == service_id,
                    db.Appointment.status == "confirmed",
                    db.Appointment.starts_at > db.now() + LEAD,
                )
                .order_by(db.Appointment.starts_at)
                .limit(100)
            )
            return [
                {"slot_id": a.slot_id, "starts_at": a.starts_at, "duration_minutes": a.duration_minutes}
                for a in rows
            ]

    @app.post("/api/waitlist", status_code=201)
    def join(body: Join, user: Auth):
        customer(user)
        with db.Session.begin() as session:
            locked(session, db.User, user.id)
            service = locked(session, db.Service, body.service_id)
            slot = session.get(db.Slot, body.slot_id)
            if not slot:
                raise HTTPException(404, "Slot not found")
            locked(session, db.Provider, slot.provider_id)
            if not service.active:
                raise HTTPException(422, "This service is archived")
            duration_for(service, body.duration_minutes)
            existing = session.scalar(
                select(db.WaitlistEntry).where(
                    db.WaitlistEntry.customer_id == user.id,
                    db.WaitlistEntry.slot_id == slot.id,
                    db.WaitlistEntry.status.in_(["waiting", "offered"]),
                )
            )
            if existing:
                return view(session, existing)
            # Join only an occupied valid slot; hide every customer's personal details.
            occupied = session.scalar(
                select(db.Appointment.id).where(
                    db.Appointment.slot_id == slot.id,
                    db.Appointment.status == "confirmed",
                    db.Appointment.service_id == service.id,
                    db.Appointment.duration_minutes == body.duration_minutes,
                )
            )
            if not occupied or slot.starts_at < db.now() + LEAD:
                raise HTTPException(
                    409, "This time is available or no longer eligible; refresh the booking page"
                )
            row = db.WaitlistEntry(
                customer_id=user.id,
                service_id=service.id,
                slot_id=slot.id,
                duration_minutes=body.duration_minutes,
            )
            session.add(row)
            session.flush()
            return view(session, row)

    @app.get("/api/waitlist")
    def mine(user: Auth):
        customer(user)
        with db.Session.begin() as session:
            rows = list(
                session.scalars(
                    select(db.WaitlistEntry)
                    .where(db.WaitlistEntry.customer_id == user.id)
                    .order_by(db.WaitlistEntry.id.desc())
                )
            )
            providers = sorted({session.get(db.Slot, row.slot_id).provider_id for row in rows})
            for identity in providers:
                locked(session, db.Provider, identity)
                advance(session, identity)
            return [view(session, row) for row in rows]

    @app.post("/api/waitlist/{identity}/cancel")
    def leave(identity: int, user: Auth):
        customer(user)
        with db.Session.begin() as session:
            locked(session, db.User, user.id)
            row = session.get(db.WaitlistEntry, identity)
            if not row or row.customer_id != user.id:
                raise HTTPException(404, "Waitlist entry not found")
            provider_id = session.get(db.Slot, row.slot_id).provider_id
            locked(session, db.Provider, provider_id)
            session.refresh(row)
            if row.status in ("waiting", "offered"):
                row.status = "cancelled"
                session.flush()
                advance(session, provider_id)
            return view(session, row)

    @app.post("/api/waitlist/{identity}/accept", response_model=s.AppointmentOut)
    def accept(identity: int, user: Auth):
        customer(user)
        with db.Session.begin() as session:
            locked(session, db.User, user.id)
            row = session.get(db.WaitlistEntry, identity)
            if not row or row.customer_id != user.id:
                raise HTTPException(404, "Waitlist entry not found")
            service = locked(session, db.Service, row.service_id)
            slot = session.get(db.Slot, row.slot_id)
            provider = locked(session, db.Provider, slot.provider_id)
            session.refresh(row)
            if row.status == "accepted":
                return appointment_data(session, session.get(db.Appointment, row.appointment_id), user)
            if row.status != "offered" or row.offered_until <= db.now():
                raise HTTPException(409, "This offer is no longer available; refresh your waitlist")
            if not service.active:
                raise HTTPException(422, "This service is archived; refresh your waitlist")
            duration_for(service, row.duration_minutes)
            end, blocked = validate_interval(
                session, provider, service, slot.starts_at, row.duration_minutes, user.id, waitlist_id=row.id
            )
            a = db.Appointment(
                customer_id=user.id,
                service_id=service.id,
                slot_id=slot.id,
                provider_id=provider.id,
                starts_at=slot.starts_at,
                ends_at=end,
                blocks_until=blocked,
                duration_minutes=row.duration_minutes,
                buffer_minutes=provider.buffer_minutes,
                service_name=service.name,
                provider_name=provider.name,
                delivery_mode=service.delivery_mode,
                location=service.location,
                joining_instructions=service.instructions,
            )
            session.add(a)
            session.flush()
            row.status = "accepted"
            row.appointment_id = a.id
            event(session, a, user, "booked", "Booked by accepting a waitlist offer.")
            return appointment_data(session, a, user)
