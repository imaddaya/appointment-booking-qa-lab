import hashlib
import secrets
from datetime import date, timedelta
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from pwdlib import PasswordHash
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from . import db
from .db import Appointment, Provider, Service, Slot, Token, User
from .schemas import (
    AppointmentOut,
    ErrorOut,
    HealthOut,
    PageOut,
    ProviderOut,
    ServiceOut,
    SessionOut,
    SlotOut,
    UserOut,
)

app = FastAPI(
    title="SlotDesk",
    version="0.1.0",
    responses={code: {"model": ErrorOut} for code in (401, 403, 404, 409, 422, 503)},
)
passwords = PasswordHash.recommended()
CAIRO = ZoneInfo("Africa/Cairo")


@app.exception_handler(HTTPException)
async def errors(request, exc):
    return JSONResponse({"error": {"message": str(exc.detail)}}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation(request, exc):
    return JSONResponse(
        {
            "error": {
                "message": "Check the highlighted fields",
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
    digest = hashlib.sha256(authorization[7:].encode()).hexdigest()
    with db.Session() as session:
        token = session.get(Token, digest)
        if not token or token.expires_at <= db.now():
            raise HTTPException(401, "Your session expired. Sign in again.")
        user = session.get(User, token.user_id)
        return user


Auth = Annotated[User, Depends(current_user)]


def user_data(user):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}


class Login(BaseModel):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=200)


@app.post("/api/session", response_model=SessionOut)
def login(body: Login):
    with db.Session.begin() as session:
        user = session.scalar(select(User).where(User.email == body.email.lower().strip()))
        if not user or not passwords.verify(body.password, user.password_hash):
            raise HTTPException(401, "Email or password is incorrect")
        raw = secrets.token_urlsafe(32)
        session.add(
            Token(
                digest=hashlib.sha256(raw.encode()).hexdigest(),
                user_id=user.id,
                expires_at=db.now() + timedelta(hours=2),
            )
        )
        return {"token": raw, "user": user_data(user), "expires_in": 7200}


@app.get("/api/me", response_model=UserOut)
def me(user: Auth):
    return user_data(user)


@app.delete("/api/session", status_code=204)
def logout(user: Auth, authorization: Annotated[str, Header()]):
    with db.Session.begin() as session:
        token = session.get(Token, hashlib.sha256(authorization[7:].encode()).hexdigest())
        session.delete(token)


@app.get("/api/health", response_model=HealthOut)
def health():
    return {"status": "ok"}


@app.get("/api/ready", response_model=HealthOut)
def ready():
    try:
        with db.Session() as session:
            session.execute(text("SELECT 1 FROM services LIMIT 1"))
    except Exception:
        raise HTTPException(503, "Database is unavailable")
    return {"status": "ready"}


@app.get("/api/services", response_model=list[ServiceOut])
def services(user: Auth):
    with db.Session() as session:
        return [
            {"id": s.id, "name": s.name, "description": s.description, "duration_minutes": 30}
            for s in session.scalars(select(Service).order_by(Service.id))
        ]


@app.get("/api/providers", response_model=list[ProviderOut])
def providers(user: Auth):
    with db.Session() as session:
        return [
            {"id": p.id, "name": p.name, "service_id": p.service_id}
            for p in session.scalars(select(Provider).order_by(Provider.id))
        ]


@app.get("/api/slots", response_model=list[SlotOut])
def slots(user: Auth, provider_id: int = Query(ge=1), service_id: int = Query(ge=1), day: date | None = None):
    with db.Session() as session:
        provider = session.get(Provider, provider_id)
        if not provider or provider.service_id != service_id:
            raise HTTPException(422, "This provider does not offer that service")
        booked = select(Appointment.slot_id).where(Appointment.status == "confirmed")
        query = (
            select(Slot)
            .where(Slot.provider_id == provider_id, Slot.starts_at > db.now(), Slot.id.not_in(booked))
            .order_by(Slot.starts_at)
        )
        rows = session.scalars(query)
        return [
            {
                "id": s.id,
                "starts_at": s.starts_at,
                "ends_at": s.starts_at + timedelta(minutes=30),
                "date": s.starts_at.astimezone(CAIRO).date(),
                "timezone": "Africa/Cairo",
            }
            for s in rows
            if day is None or s.starts_at.astimezone(CAIRO).date() == day
        ][:200]


class Booking(BaseModel):
    service_id: int = Field(ge=1)
    slot_id: int = Field(ge=1)


class Reschedule(BaseModel):
    slot_id: int = Field(ge=1)


def valid_slot(session, slot_id, service_id):
    slot = session.get(Slot, slot_id)
    if not slot:
        raise HTTPException(404, "Slot not found")
    provider = session.get(Provider, slot.provider_id)
    if provider.service_id != service_id:
        raise HTTPException(422, "Slot is incompatible with the selected service")
    if slot.starts_at <= db.now():
        raise HTTPException(422, "Choose a future slot")
    return slot


def appointment_data(session, a):
    slot = session.get(Slot, a.slot_id)
    return {
        "id": a.id,
        "customer_id": a.customer_id,
        "customer": session.get(User, a.customer_id).name,
        "service_id": a.service_id,
        "service": session.get(Service, a.service_id).name,
        "provider_id": slot.provider_id,
        "provider": session.get(Provider, slot.provider_id).name,
        "slot_id": slot.id,
        "starts_at": slot.starts_at,
        "ends_at": slot.starts_at + timedelta(minutes=30),
        "status": a.status,
        "timezone": "Africa/Cairo",
    }


@app.post("/api/appointments", status_code=201, response_model=AppointmentOut)
def book(body: Booking, user: Auth):
    if user.role != "customer":
        raise HTTPException(403, "Use a customer account to book")
    try:
        with db.Session.begin() as session:
            valid_slot(session, body.slot_id, body.service_id)
            a = Appointment(customer_id=user.id, **body.model_dump())
            session.add(a)
            session.flush()
            return appointment_data(session, a)
    except IntegrityError:
        raise HTTPException(409, "That slot was just booked. Choose another available time.")


@app.get("/api/appointments", response_model=PageOut)
def appointments(
    user: Auth,
    page: int = Query(1, ge=1),
    page_size: int = Query(5, ge=1, le=20),
    period: Literal["all", "upcoming", "past"] = "all",
    status: Literal["all", "confirmed", "cancelled"] = "all",
    provider_id: int | None = None,
    day: date | None = None,
    staff: bool = False,
):
    if staff and user.role != "staff":
        raise HTTPException(403, "Staff access required")
    with db.Session() as session:
        query = select(Appointment).join(Slot, Appointment.slot_id == Slot.id)
        if not staff:
            query = query.where(Appointment.customer_id == user.id)
        if status != "all":
            query = query.where(Appointment.status == status)
        if period != "all":
            query = query.where(
                Slot.starts_at > db.now() if period == "upcoming" else Slot.starts_at <= db.now()
            )
        if provider_id:
            query = query.where(Slot.provider_id == provider_id)
        if day:
            query = query.where(func.date(func.timezone("Africa/Cairo", Slot.starts_at)) == day)
        total = session.scalar(select(func.count()).select_from(query.subquery()))
        ordering = (
            (Slot.starts_at, Appointment.id)
            if staff
            else (Appointment.created_at.desc(), Appointment.id.desc())
        )
        rows = session.scalars(query.order_by(*ordering).offset((page - 1) * page_size).limit(page_size))
        return {
            "items": [appointment_data(session, a) for a in rows],
            "total": total,
            "page": page,
            "page_size": page_size,
        }


def owned(session, appointment_id, user):
    a = session.scalar(select(Appointment).where(Appointment.id == appointment_id).with_for_update())
    if not a:
        raise HTTPException(404, "Appointment not found")
    if a.customer_id != user.id:
        raise HTTPException(403, "This appointment belongs to another customer")
    return a


@app.get("/api/appointments/{appointment_id}", response_model=AppointmentOut)
def detail(appointment_id: int, user: Auth):
    with db.Session() as session:
        a = session.get(Appointment, appointment_id)
        if not a:
            raise HTTPException(404, "Appointment not found")
        if user.role != "staff" and a.customer_id != user.id:
            raise HTTPException(403, "This appointment belongs to another customer")
        return appointment_data(session, a)


@app.post("/api/appointments/{appointment_id}/cancel", response_model=AppointmentOut)
def cancel(appointment_id: int, user: Auth):
    with db.Session.begin() as session:
        a = owned(session, appointment_id, user)
        if a.status == "cancelled":
            return appointment_data(session, a)
        if session.get(Slot, a.slot_id).starts_at <= db.now():
            raise HTTPException(422, "Only future confirmed appointments can change")
        a.status = "cancelled"
        session.flush()
        return appointment_data(session, a)


@app.post("/api/appointments/{appointment_id}/reschedule", response_model=AppointmentOut)
def reschedule(appointment_id: int, body: Reschedule, user: Auth):
    try:
        with db.Session.begin() as session:
            a = owned(session, appointment_id, user)
            if a.status != "confirmed" or session.get(Slot, a.slot_id).starts_at <= db.now():
                raise HTTPException(422, "Only future confirmed appointments can change")
            valid_slot(session, body.slot_id, a.service_id)
            a.slot_id = body.slot_id
            session.flush()
            return appointment_data(session, a)
    except IntegrityError:
        raise HTTPException(409, "That slot was just booked. Your original appointment is unchanged.")
