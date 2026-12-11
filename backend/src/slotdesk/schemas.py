from datetime import date as Date, datetime

from pydantic import BaseModel


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str


class SessionOut(BaseModel):
    token: str
    user: UserOut
    expires_in: int


class HealthOut(BaseModel):
    status: str


class ServiceOut(BaseModel):
    id: int
    name: str
    description: str
    duration_minutes: int


class ProviderOut(BaseModel):
    id: int
    name: str
    service_id: int


class SlotOut(BaseModel):
    id: int
    starts_at: datetime
    ends_at: datetime
    date: Date
    timezone: str


class AppointmentOut(BaseModel):
    id: int
    customer_id: int
    customer: str
    service_id: int
    service: str
    provider_id: int
    provider: str
    slot_id: int
    starts_at: datetime
    ends_at: datetime
    status: str
    timezone: str


class PageOut(BaseModel):
    items: list[AppointmentOut]
    total: int
    page: int
    page_size: int


class ErrorDetail(BaseModel):
    message: str
    fields: list[dict[str, str]] | None = None


class ErrorOut(BaseModel):
    error: ErrorDetail
