"""Scoped accounts and real-life service-booking workflows."""

import hashlib
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pwdlib import PasswordHash
from sqlalchemy import delete, func, or_, select, text, update
from sqlalchemy.exc import IntegrityError

from . import db, schemas as s
from .waitlist import advance, guard, install
from .scheduling import (
    HORIZON,
    LEAD,
    ZONES,
    checked_windows,
    duration_for,
    ensure_slots,
    fits_hours,
    intervals_overlap,
    protect_bookings,
    schedule_data,
    validate_interval,
    zone,
)

app = FastAPI(
    title="SlotDesk",
    version="0.2.0",
    responses={code: {"model": s.ErrorOut} for code in (401, 403, 404, 409, 422, 503)},
)
passwords = PasswordHash.recommended()


@app.exception_handler(HTTPException)
async def errors(request, exc):
    return JSONResponse({"error": {"message": str(exc.detail)}}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation(request, exc):
    return JSONResponse(
        {
            "error": {
                "message": "Check the entered values",
                "fields": [
                    {"field": ".".join(map(str, e["loc"])), "message": e["msg"]} for e in exc.errors()
                ],
            }
        },
        status_code=422,
    )


def current_user(authorization: Annotated[str | None, Header()] = None):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in to continue")
    with db.Session() as session:
        token = session.get(db.Token, hashlib.sha256(authorization[7:].encode()).hexdigest())
        if not token or token.expires_at <= db.now():
            raise HTTPException(401, "Your session expired. Sign in again.")
        return session.get(db.User, token.user_id)


Auth = Annotated[db.User, Depends(current_user)]


def clean(value, label="Name"):
    value = value.strip()
    if len(value) < 2:
        raise HTTPException(422, f"{label} must contain at least two characters")
    return value


def email_value(value):
    value = value.lower().strip()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value):
        raise HTTPException(422, "Enter a valid email address")
    return value


def staff(user):
    if user.role != "staff":
        raise HTTPException(403, "Staff access required")


def locked(session, model, identity):
    # NO KEY UPDATE serializes writers while remaining compatible with FK key-share locks.
    obj = session.scalar(select(model).where(model.id == identity).with_for_update(key_share=True))
    if not obj:
        raise HTTPException(404, f"{model.__name__} not found")
    return obj


def user_data(session, user):
    provider = session.scalar(select(db.Provider.id).where(db.Provider.user_id == user.id))
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "timezone": user.timezone,
        "provider_id": provider,
    }


@app.post("/api/register", status_code=201, response_model=s.UserOut)
def register(body: s.Register):
    zone(body.timezone)
    try:
        with db.Session.begin() as session:
            user = db.User(
                name=clean(body.name),
                email=email_value(body.email),
                role="customer",
                timezone=body.timezone,
                password_hash=passwords.hash(body.password),
            )
            session.add(user)
            session.flush()
            return user_data(session, user)
    except IntegrityError:
        raise HTTPException(409, "An account with that email already exists")


@app.post("/api/session", response_model=s.SessionOut)
def login(body: s.Login):
    with db.Session.begin() as session:
        user = session.scalar(select(db.User).where(db.User.email == body.email.lower().strip()))
        if not user or not passwords.verify(body.password, user.password_hash):
            raise HTTPException(401, "Email or password is incorrect")
        raw = secrets.token_urlsafe(32)
        session.add(
            db.Token(
                digest=hashlib.sha256(raw.encode()).hexdigest(),
                user_id=user.id,
                expires_at=db.now() + timedelta(hours=2),
            )
        )
        return {"token": raw, "user": user_data(session, user), "expires_in": 7200}


@app.get("/api/me", response_model=s.UserOut)
def me(user: Auth):
    with db.Session() as session:
        return user_data(session, user)


@app.patch("/api/me", response_model=s.UserOut)
def profile(body: s.Profile, user: Auth):
    zone(body.timezone)
    with db.Session.begin() as session:
        target = locked(session, db.User, user.id)
        target.name = clean(body.name)
        target.timezone = body.timezone
        provider = session.scalar(
            select(db.Provider).where(db.Provider.user_id == user.id).with_for_update(key_share=True)
        )
        if provider:
            provider.name = target.name
        return user_data(session, target)


@app.post("/api/me/password", status_code=204)
def change_password(body: s.PasswordChange, user: Auth):
    with db.Session.begin() as session:
        target = locked(session, db.User, user.id)
        if not passwords.verify(body.current_password, target.password_hash):
            raise HTTPException(422, "Current password is incorrect")
        if body.current_password == body.new_password:
            raise HTTPException(422, "Choose a different new password")
        target.password_hash = passwords.hash(body.new_password)
        session.execute(delete(db.Token).where(db.Token.user_id == user.id))


@app.delete("/api/session", status_code=204)
def logout(user: Auth, authorization: Annotated[str, Header()]):
    with db.Session.begin() as session:
        session.execute(
            delete(db.Token).where(db.Token.digest == hashlib.sha256(authorization[7:].encode()).hexdigest())
        )


@app.get("/api/timezones")
def timezones(user: Auth):
    return ZONES


@app.get("/api/health", response_model=s.HealthOut)
def health():
    return {"status": "ok"}


@app.get("/api/ready", response_model=s.HealthOut)
def ready():
    try:
        with db.Session() as session:
            session.execute(text("SELECT 1 FROM services LIMIT 1"))
    except Exception:
        raise HTTPException(503, "Database is unavailable")
    return {"status": "ready"}


def service_data(service):
    return {
        "id": service.id,
        "name": service.name,
        "description": service.description,
        "duration_minutes": service.default_duration,
        "default_duration": service.default_duration,
        "allowed_durations": service.allowed_durations,
        "active": service.active,
        "delivery_mode": service.delivery_mode,
        "location": service.location,
        "instructions": service.instructions,
    }


@app.get("/api/services", response_model=list[s.ServiceOut])
def services(user: Auth, manage: bool = False):
    if manage:
        staff(user)
    with db.Session() as session:
        q = select(db.Service).order_by(db.Service.id)
        if not manage:
            q = q.where(db.Service.active.is_(True))
        return [service_data(x) for x in session.scalars(q)]


def apply_service(session, target, body):
    if body.default_duration not in body.allowed_durations:
        raise HTTPException(422, "Default duration must be one of the offered durations")
    name = clean(body.name)
    duplicate = session.scalar(
        select(db.Service.id).where(
            func.lower(db.Service.name) == name.lower(),
            db.Service.active.is_(True),
            db.Service.id != (target.id or -1),
        )
    )
    if body.active and duplicate:
        raise HTTPException(409, "An active service already uses that name")
    if body.delivery_mode == "in_person" and not body.location.strip():
        raise HTTPException(422, "An in-person service needs a location")
    for key, value in body.model_dump().items():
        setattr(target, key, value.strip() if isinstance(value, str) else value)
    target.name = name


@app.post("/api/services", status_code=201, response_model=s.ServiceOut)
def create_service(body: s.ServiceInput, user: Auth):
    staff(user)
    with db.Session.begin() as session:
        target = db.Service()
        apply_service(session, target, body)
        session.add(target)
        session.flush()
        return service_data(target)


@app.put("/api/services/{service_id}", response_model=s.ServiceOut)
def update_service(service_id: int, body: s.ServiceInput, user: Auth):
    staff(user)
    with db.Session.begin() as session:
        target = locked(session, db.Service, service_id)
        apply_service(session, target, body)
        session.flush()
        return service_data(target)


def provider_data(session, p, user):
    ids = list(
        session.scalars(
            select(db.ProviderService.service_id)
            .where(db.ProviderService.provider_id == p.id)
            .order_by(db.ProviderService.service_id)
        )
    )
    account = session.get(db.User, p.user_id) if p.user_id else None
    return {
        "id": p.id,
        "name": p.name,
        "service_id": p.service_id,
        "service_ids": ids,
        "timezone": p.timezone,
        "active": p.active,
        "buffer_minutes": p.buffer_minutes,
        "schedule_version": p.schedule_version,
        "availability_configured": bool(
            session.scalar(select(db.WorkingWindow.id).where(db.WorkingWindow.provider_id == p.id).limit(1))
        ),
        "email": account.email if account and (user.role == "staff" or account.id == user.id) else None,
    }


@app.get("/api/providers", response_model=list[s.ProviderOut])
def providers(user: Auth, manage: bool = False):
    if manage:
        staff(user)
    with db.Session() as session:
        q = select(db.Provider).order_by(db.Provider.id)
        if not manage:
            q = q.where(db.Provider.active.is_(True))
        return [provider_data(session, p, user) for p in session.scalars(q)]


def checked_services(session, ids):
    if len(set(ids)) != len(ids) or any(i < 1 for i in ids):
        raise HTTPException(422, "Choose distinct valid services")
    if session.scalar(
        select(func.count())
        .select_from(db.Service)
        .where(db.Service.id.in_(ids), db.Service.active.is_(True))
    ) != len(ids):
        raise HTTPException(422, "Choose active services for this provider")


@app.post("/api/providers", status_code=201, response_model=s.ProviderOut)
def create_provider(body: s.ProviderCreate, user: Auth):
    staff(user)
    zone(body.timezone)
    try:
        with db.Session.begin() as session:
            checked_services(session, body.service_ids)
            account = db.User(
                name=clean(body.name),
                email=email_value(body.email),
                role="provider",
                timezone=body.timezone,
                password_hash=passwords.hash(body.initial_password),
            )
            session.add(account)
            session.flush()
            p = db.Provider(
                name=account.name,
                user_id=account.id,
                service_id=body.service_ids[0],
                timezone=body.timezone,
                active=body.active,
            )
            session.add(p)
            session.flush()
            session.add_all([db.ProviderService(provider_id=p.id, service_id=i) for i in body.service_ids])
            session.flush()
            ensure_slots(session, p)
            return provider_data(session, p, user)
    except IntegrityError:
        raise HTTPException(409, "An account with that email already exists")


@app.put("/api/providers/{provider_id}", response_model=s.ProviderOut)
def update_provider(provider_id: int, body: s.ProviderInput, user: Auth):
    staff(user)
    with db.Session.begin() as session:
        p = session.get(db.Provider, provider_id)
        if not p:
            raise HTTPException(404, "Provider not found")
        account = locked(session, db.User, p.user_id) if p.user_id else None
        p = locked(session, db.Provider, provider_id)
        old = set(
            session.scalars(
                select(db.ProviderService.service_id).where(db.ProviderService.provider_id == p.id)
            )
        )
        additions = set(body.service_ids) - old
        if additions:
            checked_services(session, list(additions))
        if len(set(body.service_ids)) != len(body.service_ids):
            raise HTTPException(422, "Choose distinct services")
        future = list(
            session.scalars(
                select(db.Appointment).where(
                    db.Appointment.provider_id == p.id,
                    db.Appointment.status == "confirmed",
                    db.Appointment.ends_at > db.now(),
                )
            )
        )
        affected = [a.id for a in future if not body.active or a.service_id not in body.service_ids]
        if affected:
            raise HTTPException(
                409,
                "Handle future bookings "
                + ", ".join(f"#{i}" for i in affected[:8])
                + " before retiring this provider or removing its service",
            )
        p.name = clean(body.name)
        p.active = body.active
        p.service_id = body.service_ids[0]
        if account:
            account.name = p.name
        session.execute(delete(db.ProviderService).where(db.ProviderService.provider_id == p.id))
        session.add_all([db.ProviderService(provider_id=p.id, service_id=i) for i in body.service_ids])
        session.flush()
        return provider_data(session, p, user)


def provider_operator(session, identity, user, lock=False):
    p = locked(session, db.Provider, identity) if lock else session.get(db.Provider, identity)
    if not p:
        raise HTTPException(404, "Provider not found")
    if user.role != "staff" and not (user.role == "provider" and p.user_id == user.id):
        raise HTTPException(403, "Only this provider or staff can manage its availability")
    return p


def availability_data(session, p):
    weekly, _ = schedule_data(session, p)
    today = db.now().astimezone(zone(p.timezone)).date()
    return {
        "provider_id": p.id,
        "version": p.schedule_version,
        "timezone": p.timezone,
        "buffer_minutes": p.buffer_minutes,
        "days": [
            {
                "weekday": d,
                "windows": [
                    {"start": w.start_minute, "end": w.end_minute}
                    for w in sorted(weekly, key=lambda x: x.start_minute)
                    if w.weekday == d
                ],
            }
            for d in range(7)
        ],
        "exceptions": [
            {"id": e.id, "day": e.day, "windows": e.windows, "note": e.note}
            for e in session.scalars(
                select(db.DateException)
                .where(db.DateException.provider_id == p.id, db.DateException.day >= today)
                .order_by(db.DateException.day)
            )
        ],
    }


@app.get("/api/providers/{provider_id}/availability")
def availability(provider_id: int, user: Auth):
    with db.Session() as session:
        return availability_data(session, provider_operator(session, provider_id, user))


def check_version(p, value):
    if p.schedule_version != value:
        raise HTTPException(
            409, "This schedule changed in another session. Reload its latest version before saving again."
        )


@app.put("/api/providers/{provider_id}/availability")
def save_availability(provider_id: int, body: s.ScheduleInput, user: Auth):
    zone(body.timezone)
    try:
        with db.Session.begin() as session:
            p = provider_operator(session, provider_id, user, True)
            check_version(p, body.version)
            if {d.weekday for d in body.days} != set(range(7)):
                raise HTTPException(422, "Include each weekday exactly once")
            weekly = []
            for day in body.days:
                for w in checked_windows([w.model_dump() for w in day.windows]):
                    weekly.append(
                        SimpleNamespace(weekday=day.weekday, start_minute=w["start"], end_minute=w["end"])
                    )
            _, exceptions = schedule_data(session, p)
            protect_bookings(session, p, weekly, exceptions, body.timezone, body.buffer_minutes)
            p.timezone = body.timezone
            p.buffer_minutes = body.buffer_minutes
            p.schedule_version += 1
            session.execute(delete(db.WorkingWindow).where(db.WorkingWindow.provider_id == p.id))
            session.add_all(
                [
                    db.WorkingWindow(
                        provider_id=p.id,
                        weekday=w.weekday,
                        start_minute=w.start_minute,
                        end_minute=w.end_minute,
                    )
                    for w in weekly
                ]
            )
            session.flush()
            ensure_slots(session, p)
            return availability_data(session, p)
    except IntegrityError:
        raise HTTPException(409, "These hours or buffers conflict with a confirmed booking")


@app.post("/api/providers/{provider_id}/exceptions")
def save_exception(provider_id: int, body: s.ExceptionInput, user: Auth):
    with db.Session.begin() as session:
        p = provider_operator(session, provider_id, user, True)
        check_version(p, body.version)
        today = db.now().astimezone(zone(p.timezone)).date()
        count = (body.to_date - body.from_date).days + 1
        if count < 1 or count > 31 or body.from_date < today or body.to_date > today + timedelta(days=90):
            raise HTTPException(422, "Choose 1–31 dates within the next 90 days")
        windows = checked_windows([w.model_dump() for w in body.windows])
        weekly, exceptions = schedule_data(session, p)
        dates = [body.from_date + timedelta(days=i) for i in range(count)]
        proposed = {**exceptions, **{d: windows for d in dates}}
        protect_bookings(session, p, weekly, proposed)
        for day in dates:
            e = session.scalar(
                select(db.DateException).where(
                    db.DateException.provider_id == p.id, db.DateException.day == day
                )
            )
            if not e:
                e = db.DateException(provider_id=p.id, day=day)
                session.add(e)
            e.windows = windows
            e.note = body.note.strip()
        p.schedule_version += 1
        session.flush()
        return availability_data(session, p)


@app.delete("/api/providers/{provider_id}/exceptions/{exception_id}")
def remove_exception(provider_id: int, exception_id: int, body: s.VersionInput, user: Auth):
    with db.Session.begin() as session:
        p = provider_operator(session, provider_id, user, True)
        check_version(p, body.version)
        e = session.get(db.DateException, exception_id)
        if not e or e.provider_id != p.id:
            raise HTTPException(404, "Date exception not found")
        weekly, exceptions = schedule_data(session, p)
        exceptions.pop(e.day, None)
        protect_bookings(session, p, weekly, exceptions)
        session.delete(e)
        p.schedule_version += 1
        session.flush()
        return availability_data(session, p)


def read_access(session, a, user):
    if user.role == "staff":
        return
    if user.role == "provider" and session.get(db.Provider, a.provider_id).user_id == user.id:
        return
    if user.role == "customer" and a.customer_id == user.id:
        if a.customer_hidden:
            raise HTTPException(404, "This appointment was removed from your list")
        return
    raise HTTPException(403, "This appointment belongs to another customer or provider")


def operator_for(session, a, user):
    return user.role == "staff" or (
        user.role == "provider" and session.get(db.Provider, a.provider_id).user_id == user.id
    )


def appointment_data(session, a, user):
    customer = session.get(db.User, a.customer_id)
    operator = operator_for(session, a, user)
    future = a.starts_at > db.now()
    early = a.starts_at >= db.now() + LEAD
    active = a.status == "confirmed"
    owner = user.role == "customer" and a.customer_id == user.id
    return {
        "id": a.id,
        "customer_id": a.customer_id,
        "customer": customer.name,
        "customer_email": customer.email,
        "service_id": a.service_id,
        "service": a.service_name,
        "provider_id": a.provider_id,
        "provider": a.provider_name,
        "slot_id": a.slot_id,
        "starts_at": a.starts_at,
        "ends_at": a.ends_at,
        "duration_minutes": a.duration_minutes,
        "buffer_minutes": a.buffer_minutes,
        "status": a.status,
        "timezone": user.timezone,
        "description": a.description,
        "delivery_mode": a.delivery_mode,
        "location": a.location,
        "joining_instructions": a.joining_instructions,
        "meeting_url": a.meeting_url,
        "cancel_reason": a.cancel_reason,
        "customer_hidden": a.customer_hidden,
        "can_reschedule": active and future and (user.role == "staff" or (owner and early)),
        "can_cancel": active and future and (operator or (owner and early)),
        "can_remove": owner and not a.customer_hidden and (not active or not future or early),
        "can_edit_description": owner and active and future,
        "can_set_outcome": operator and active and a.ends_at <= db.now(),
        "can_set_joining": operator and active and a.ends_at > db.now(),
    }


def locked_appointment(session, identity, user, target_provider=None, service_lock=False):
    a = session.get(db.Appointment, identity)
    if not a:
        raise HTTPException(404, "Appointment not found")
    read_access(session, a, user)
    locked(session, db.User, a.customer_id)
    session.refresh(a)
    if service_lock:
        locked(session, db.Service, a.service_id)
    ids = sorted({a.provider_id} | ({target_provider} if target_provider else set()))
    for identity in ids:
        locked(session, db.Provider, identity)
    session.refresh(a, with_for_update={"key_share": True})
    return a


def event(session, a, actor, kind, message, extra_recipient=None):
    session.flush()
    session.add(
        db.AppointmentEvent(
            appointment_id=a.id, actor_name=actor.name, actor_role=actor.role, kind=kind, message=message
        )
    )
    p = session.get(db.Provider, a.provider_id)
    recipients = {a.customer_id} | set(session.scalars(select(db.User.id).where(db.User.role == "staff")))
    if p.user_id:
        recipients.add(p.user_id)
    if extra_recipient:
        recipients.add(extra_recipient)
    recipients.discard(actor.id)
    for identity in recipients:
        session.add(
            db.Notification(user_id=identity, appointment_id=a.id, message=f"Appointment #{a.id}: {message}")
        )


def change_eligible(a, user):
    if a.status != "confirmed" or a.starts_at <= db.now():
        raise HTTPException(422, "Only future confirmed appointments can change")
    if user.role == "customer" and a.starts_at < db.now() + LEAD:
        raise HTTPException(
            422, "Customer changes close 60 minutes before the appointment. Contact staff for help."
        )


def operator_reason(user, value):
    if user.role in ("staff", "provider") and len(value.strip()) < 3:
        raise HTTPException(422, "Enter a reason for this operator change")


@app.get("/api/slots", response_model=list[s.SlotOut])
def slots(
    user: Auth,
    provider_id: int = Query(ge=1),
    service_id: int = Query(ge=1),
    day: date | None = None,
    duration_minutes: int | None = Query(None, ge=15, le=120, multiple_of=15),
    tz: str | None = None,
    exclude_appointment_id: int | None = None,
    customer_id: int | None = None,
):
    display = tz or user.timezone
    tzinfo = zone(display)
    if customer_id is not None and user.role != "staff":
        raise HTTPException(403, "Only staff can check availability on behalf of another customer")
    target_customer = customer_id if user.role == "staff" else (user.id if user.role == "customer" else None)
    with db.Session.begin() as session:
        p = session.get(db.Provider, provider_id)
        service = session.get(db.Service, service_id)
        existing = session.get(db.Appointment, exclude_appointment_id) if exclude_appointment_id else None
        if exclude_appointment_id:
            if not existing:
                raise HTTPException(404, "Appointment not found")
            read_access(session, existing, user)
            if existing.service_id != service_id:
                raise HTTPException(422, "Reschedule the original service")
            target_customer = existing.customer_id
        if not service or (not service.active and not existing):
            raise HTTPException(404, "Service not available")
        if not p or not p.active or not session.get(db.ProviderService, (provider_id, service_id)):
            raise HTTPException(422, "This provider does not offer that active service")
        duration = duration_for(service, duration_minutes, existing)
        ensure_slots(session, p)
        start = db.now() + LEAD
        end = db.now() + HORIZON
        if day:
            start = max(start, datetime.combine(day, datetime.min.time(), tzinfo).astimezone(timezone.utc))
            end = min(
                end,
                datetime.combine(day + timedelta(days=1), datetime.min.time(), tzinfo).astimezone(
                    timezone.utc
                ),
            )
        if end <= start:
            return []
        reserved = list(
            session.scalars(
                select(db.Appointment).where(
                    db.Appointment.provider_id == p.id,
                    db.Appointment.status == "confirmed",
                    db.Appointment.id != (exclude_appointment_id or -1),
                    db.Appointment.blocks_until > start,
                    db.Appointment.starts_at < end + timedelta(minutes=180),
                )
            )
        )
        for offer, held_slot in session.execute(
            select(db.WaitlistEntry, db.Slot)
            .join(db.Slot)
            .where(
                db.Slot.provider_id == p.id,
                db.WaitlistEntry.status == "offered",
                db.WaitlistEntry.offered_until > db.now(),
                db.Slot.starts_at < end + timedelta(minutes=180),
            )
        ):
            reserved.append(
                SimpleNamespace(
                    starts_at=held_slot.starts_at,
                    blocks_until=held_slot.starts_at
                    + timedelta(minutes=offer.duration_minutes + p.buffer_minutes),
                )
            )
        customer_busy = (
            list(
                session.scalars(
                    select(db.Appointment).where(
                        db.Appointment.customer_id == target_customer,
                        db.Appointment.status == "confirmed",
                        db.Appointment.id != (exclude_appointment_id or -1),
                        db.Appointment.ends_at > start,
                        db.Appointment.starts_at < end + timedelta(minutes=120),
                    )
                )
            )
            if target_customer
            else []
        )
        weekly, exceptions = schedule_data(session, p)
        output = []
        for candidate in session.scalars(
            select(db.Slot)
            .where(db.Slot.provider_id == p.id, db.Slot.starts_at >= start, db.Slot.starts_at <= end)
            .order_by(db.Slot.starts_at)
        ):
            finish = candidate.starts_at + timedelta(minutes=duration)
            if day and candidate.starts_at.astimezone(tzinfo).date() != day:
                continue
            if not fits_hours(candidate.starts_at, finish, p.timezone, weekly, exceptions):
                continue
            if any(
                intervals_overlap(
                    candidate.starts_at,
                    finish + timedelta(minutes=p.buffer_minutes),
                    a.starts_at,
                    a.blocks_until,
                )
                for a in reserved
            ):
                continue
            if any(
                intervals_overlap(candidate.starts_at, finish, a.starts_at, a.ends_at) for a in customer_busy
            ):
                continue
            output.append(
                {
                    "id": candidate.id,
                    "starts_at": candidate.starts_at,
                    "ends_at": finish,
                    "date": candidate.starts_at.astimezone(tzinfo).date(),
                    "timezone": display,
                }
            )
            if len(output) == 200:
                break
        return output


@app.post("/api/appointments", status_code=201, response_model=s.AppointmentOut)
def book(body: s.Booking, user: Auth):
    if user.role not in ("customer", "staff"):
        raise HTTPException(403, "Use a customer account or staff assistance to book")
    if body.customer_id and user.role != "staff":
        raise HTTPException(403, "Only staff can book for another customer")
    try:
        with db.Session.begin() as session:
            customer_id = body.customer_id if user.role == "staff" else user.id
            if not customer_id:
                raise HTTPException(422, "Select the customer for this staff-assisted booking")
            customer = locked(session, db.User, customer_id)
            if customer.role != "customer":
                raise HTTPException(422, "Select a customer account")
            service = locked(session, db.Service, body.service_id)
            if not service.active:
                raise HTTPException(422, "This service is archived")
            slot = session.get(db.Slot, body.slot_id)
            if not slot:
                raise HTTPException(404, "Slot not found")
            p = locked(session, db.Provider, slot.provider_id)
            guard(session, p.id)
            duration = duration_for(service, body.duration_minutes)
            end, blocked = validate_interval(session, p, service, slot.starts_at, duration, customer.id)
            a = db.Appointment(
                customer_id=customer.id,
                service_id=service.id,
                slot_id=slot.id,
                provider_id=p.id,
                starts_at=slot.starts_at,
                ends_at=end,
                blocks_until=blocked,
                duration_minutes=duration,
                buffer_minutes=p.buffer_minutes,
                service_name=service.name,
                provider_name=p.name,
                delivery_mode=service.delivery_mode,
                location=service.location,
                description=body.description.strip(),
                joining_instructions=service.instructions,
            )
            session.add(a)
            session.flush()
            event(session, a, user, "booked", f"Booked {a.service_name} for {duration} minutes.")
            return appointment_data(session, a, user)
    except IntegrityError:
        raise HTTPException(409, "That slot was just booked. Choose another available time.")


@app.get("/api/appointments", response_model=s.PageOut)
def appointments(
    user: Auth,
    page: int = Query(1, ge=1),
    page_size: int = Query(5, ge=1, le=20),
    period: Literal["all", "upcoming", "past"] = "all",
    status: Literal["all", "confirmed", "cancelled", "completed", "no_show"] = "all",
    provider_id: int | None = None,
    day: date | None = None,
    staff: bool = False,
    q: str = Query("", max_length=100),
    tz: str | None = None,
):
    if staff and user.role != "staff":
        raise HTTPException(403, "Staff access required")
    display = tz or user.timezone
    zone(display)
    with db.Session() as session:
        query = select(db.Appointment)
        if user.role == "customer":
            query = query.where(
                db.Appointment.customer_id == user.id, db.Appointment.customer_hidden.is_(False)
            )
        elif user.role == "provider":
            query = query.join(db.Provider, db.Appointment.provider_id == db.Provider.id).where(
                db.Provider.user_id == user.id
            )
        elif user.role != "staff":
            raise HTTPException(403, "Account role not allowed")
        if status != "all":
            query = query.where(db.Appointment.status == status)
        if period != "all":
            query = query.where(
                db.Appointment.ends_at > db.now()
                if period == "upcoming"
                else db.Appointment.ends_at <= db.now()
            )
        if provider_id:
            query = query.where(db.Appointment.provider_id == provider_id)
        if day:
            query = query.where(func.date(func.timezone(display, db.Appointment.starts_at)) == day)
        if q.strip():
            search = "%" + q.strip() + "%"
            query = query.join(db.User, db.Appointment.customer_id == db.User.id).where(
                or_(
                    db.Appointment.description.ilike(search),
                    db.Appointment.service_name.ilike(search),
                    db.Appointment.provider_name.ilike(search),
                    db.User.name.ilike(search),
                    db.Appointment.id == int(q.strip().lstrip("#"))
                    if q.strip().lstrip("#").isdigit()
                    else False,
                )
            )
        total = session.scalar(select(func.count()).select_from(query.subquery()))
        order = (
            (db.Appointment.starts_at, db.Appointment.id)
            if user.role != "customer"
            else (db.Appointment.created_at.desc(), db.Appointment.id.desc())
        )
        rows = session.scalars(query.order_by(*order).offset((page - 1) * page_size).limit(page_size))
        return {
            "items": [appointment_data(session, a, user) for a in rows],
            "total": total,
            "page": page,
            "page_size": page_size,
        }


@app.get("/api/appointments/{appointment_id}", response_model=s.AppointmentOut)
def detail(appointment_id: int, user: Auth):
    with db.Session() as session:
        a = session.get(db.Appointment, appointment_id)
        if not a:
            raise HTTPException(404, "Appointment not found")
        read_access(session, a, user)
        return appointment_data(session, a, user)


@app.get("/api/appointments/{appointment_id}/events")
def events(appointment_id: int, user: Auth):
    with db.Session() as session:
        a = session.get(db.Appointment, appointment_id)
        if not a:
            raise HTTPException(404, "Appointment not found")
        read_access(session, a, user)
        return [
            {
                "id": e.id,
                "kind": e.kind,
                "message": e.message,
                "actor": e.actor_name,
                "role": e.actor_role,
                "created_at": e.created_at,
            }
            for e in session.scalars(
                select(db.AppointmentEvent)
                .where(db.AppointmentEvent.appointment_id == a.id)
                .order_by(db.AppointmentEvent.created_at, db.AppointmentEvent.id)
            )
        ]


@app.post("/api/appointments/{appointment_id}/reschedule", response_model=s.AppointmentOut)
def reschedule(appointment_id: int, body: s.Reschedule, user: Auth):
    if user.role == "provider":
        raise HTTPException(403, "Ask staff to assist with rescheduling a customer")
    try:
        with db.Session.begin() as session:
            target = session.get(db.Slot, body.slot_id)
            if not target:
                raise HTTPException(404, "Slot not found")
            a = locked_appointment(session, appointment_id, user, target.provider_id, True)
            change_eligible(a, user)
            operator_reason(user, body.reason)
            service = session.get(db.Service, a.service_id)
            p = session.get(db.Provider, target.provider_id)
            guard(session, p.id)
            duration = duration_for(service, body.duration_minutes, a)
            end, blocked = validate_interval(
                session, p, service, target.starts_at, duration, a.customer_id, a.id
            )
            old_provider = session.get(db.Provider, a.provider_id)
            old_provider_id = a.provider_id
            transferred = a.provider_id != p.id
            if transferred:
                a.joining_instructions = ""
                a.meeting_url = ""
            a.provider_id = p.id
            a.provider_name = p.name
            a.slot_id = target.id
            a.starts_at = target.starts_at
            a.ends_at = end
            a.blocks_until = blocked
            a.duration_minutes = duration
            a.buffer_minutes = p.buffer_minutes
            session.flush()
            advance(session, old_provider_id)
            event(
                session,
                a,
                user,
                "rescheduled",
                f"Rescheduled with {p.name} for {duration} minutes."
                + (" Previous provider joining instructions cleared." if transferred else "")
                + (" Reason: " + body.reason.strip() if body.reason.strip() else ""),
                old_provider.user_id,
            )
            return appointment_data(session, a, user)
    except IntegrityError:
        raise HTTPException(409, "That slot was just booked. Your original appointment is unchanged.")


@app.post("/api/appointments/{appointment_id}/cancel", response_model=s.AppointmentOut)
def cancel(appointment_id: int, user: Auth, body: s.Reason | None = None):
    with db.Session.begin() as session:
        a = locked_appointment(session, appointment_id, user)
        if a.status == "cancelled":
            return appointment_data(session, a, user)
        change_eligible(a, user)
        reason = body.reason.strip() if body else ""
        operator_reason(user, reason)
        a.status = "cancelled"
        a.cancel_reason = reason
        session.flush()
        advance(session, a.provider_id)
        event(session, a, user, "cancelled", "Cancelled." + (" Reason: " + reason if reason else ""))
        return appointment_data(session, a, user)


@app.delete("/api/appointments/{appointment_id}", status_code=204)
def remove_booking(appointment_id: int, user: Auth):
    if user.role != "customer":
        raise HTTPException(403, "Only customers can remove records from their own list")
    with db.Session.begin() as session:
        a = session.get(db.Appointment, appointment_id)
        if not a:
            raise HTTPException(404, "Appointment not found")
        if a.customer_id != user.id:
            raise HTTPException(403, "This appointment belongs to another customer")
        if a.customer_hidden:
            return
        a = locked_appointment(session, appointment_id, user)
        if a.status == "confirmed" and a.starts_at > db.now():
            change_eligible(a, user)
            a.status = "cancelled"
            a.cancel_reason = "Cancelled when removed by the customer."
            session.flush()
            advance(session, a.provider_id)
            event(session, a, user, "cancelled", a.cancel_reason)
        a.customer_hidden = True
        event(
            session,
            a,
            user,
            "removed",
            "Removed from the customer's personal list; business history retained.",
        )


@app.patch("/api/appointments/{appointment_id}/description", response_model=s.AppointmentOut)
def edit_description(appointment_id: int, body: s.DescriptionInput, user: Auth):
    with db.Session.begin() as session:
        a = locked_appointment(session, appointment_id, user)
        if user.role != "customer" or a.customer_id != user.id:
            raise HTTPException(403, "Only the customer can edit their description")
        if a.status != "confirmed" or a.starts_at <= db.now():
            raise HTTPException(422, "Descriptions can be edited on future confirmed bookings")
        a.description = body.description.strip()
        event(session, a, user, "description_updated", "Customer updated the appointment description.")
        return appointment_data(session, a, user)


@app.patch("/api/appointments/{appointment_id}/joining", response_model=s.AppointmentOut)
def joining(appointment_id: int, body: s.JoiningInput, user: Auth):
    address = body.meeting_url.strip()
    if address:
        parsed = urlsplit(address)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            raise HTTPException(422, "Use an HTTPS meeting link without embedded credentials")
    with db.Session.begin() as session:
        a = locked_appointment(session, appointment_id, user)
        if not operator_for(session, a, user):
            raise HTTPException(403, "Only the assigned provider or staff can set joining details")
        if a.status != "confirmed" or a.ends_at <= db.now():
            raise HTTPException(422, "Joining details can be changed for an active, unfinished booking")
        a.joining_instructions = body.joining_instructions.strip()
        a.meeting_url = address
        event(session, a, user, "joining_updated", "Joining instructions were updated.")
        return appointment_data(session, a, user)


@app.post("/api/appointments/{appointment_id}/outcome", response_model=s.AppointmentOut)
def outcome(appointment_id: int, body: s.OutcomeInput, user: Auth):
    with db.Session.begin() as session:
        a = locked_appointment(session, appointment_id, user)
        if not operator_for(session, a, user):
            raise HTTPException(403, "Only the assigned provider or staff can record the outcome")
        if a.status != "confirmed" or a.ends_at > db.now():
            raise HTTPException(422, "Record an outcome only after a confirmed session ends")
        a.status = body.status
        event(
            session,
            a,
            user,
            "outcome",
            f"Marked {body.status.replace('_', ' ')}."
            + (" Note: " + body.reason.strip() if body.reason.strip() else ""),
        )
        return appointment_data(session, a, user)


@app.get("/api/customers", response_model=list[s.UserOut])
def customers(user: Auth, q: str = Query("", max_length=100)):
    staff(user)
    with db.Session() as session:
        query = select(db.User).where(db.User.role == "customer")
        if q.strip():
            query = query.where(
                or_(db.User.name.ilike("%" + q.strip() + "%"), db.User.email.ilike("%" + q.strip() + "%"))
            )
        return [user_data(session, u) for u in session.scalars(query.order_by(db.User.id.desc()).limit(200))]


@app.get("/api/notifications")
def notifications(user: Auth, page: int = Query(1, ge=1)):
    with db.Session() as session:
        query = select(db.Notification).where(db.Notification.user_id == user.id)
        total = session.scalar(select(func.count()).select_from(query.subquery()))
        unread = session.scalar(
            select(func.count())
            .select_from(db.Notification)
            .where(db.Notification.user_id == user.id, db.Notification.read_at.is_(None))
        )
        rows = session.scalars(query.order_by(db.Notification.id.desc()).offset((page - 1) * 10).limit(10))
        return {
            "items": [
                {
                    "id": n.id,
                    "appointment_id": n.appointment_id,
                    "message": n.message,
                    "read_at": n.read_at,
                    "created_at": n.created_at,
                }
                for n in rows
            ],
            "total": total,
            "unread": unread,
            "page": page,
            "page_size": 10,
        }


@app.post("/api/notifications/read", status_code=204)
def read_notifications(user: Auth):
    with db.Session.begin() as session:
        session.execute(
            update(db.Notification)
            .where(db.Notification.user_id == user.id, db.Notification.read_at.is_(None))
            .values(read_at=db.now())
        )


install(app, Auth, locked, event, appointment_data)
