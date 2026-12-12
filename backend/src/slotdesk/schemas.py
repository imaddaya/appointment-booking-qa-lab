from datetime import date as Date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Login(Input):
    email: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=1, max_length=200)


class Register(Login):
    name: str = Field(min_length=2, max_length=80)
    timezone: str = "UTC"
    password: str = Field(min_length=10, max_length=128)


class Profile(Input):
    name: str = Field(min_length=2, max_length=80)
    timezone: str


class PasswordChange(Input):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=10, max_length=128)


class ServiceInput(Input):
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=1000)
    allowed_durations: list[int] = Field(min_length=1, max_length=8)
    default_duration: int
    delivery_mode: Literal["remote", "in_person"] = "remote"
    location: str = Field(default="", max_length=300)
    instructions: str = Field(default="", max_length=1000)
    active: bool = True

    @field_validator("allowed_durations")
    @classmethod
    def durations(cls, value):
        if len(set(value)) != len(value) or any(v < 15 or v > 120 or v % 15 for v in value):
            raise ValueError("Use distinct durations of 15–120 minutes in 15-minute steps")
        return sorted(value)


class ProviderInput(Input):
    name: str = Field(min_length=2, max_length=80)
    service_ids: list[int] = Field(min_length=1, max_length=30)
    active: bool = True


class ProviderCreate(ProviderInput):
    email: str = Field(min_length=3, max_length=120)
    initial_password: str = Field(min_length=10, max_length=128)
    timezone: str = "UTC"


class Window(Input):
    start: int = Field(ge=0, le=1425)
    end: int = Field(ge=15, le=1440)


class WeeklyDay(Input):
    weekday: int = Field(ge=0, le=6)
    windows: list[Window] = Field(default_factory=list, max_length=4)


class ScheduleInput(Input):
    version: int = Field(ge=0)
    timezone: str
    buffer_minutes: int = Field(ge=0, le=60, multiple_of=15)
    days: list[WeeklyDay] = Field(min_length=7, max_length=7)


class ExceptionInput(Input):
    version: int = Field(ge=0)
    from_date: Date
    to_date: Date
    windows: list[Window] = Field(default_factory=list, max_length=4)
    note: str = Field(default="", max_length=300)


class VersionInput(Input):
    version: int = Field(ge=0)


class Booking(Input):
    service_id: int = Field(ge=1)
    slot_id: int = Field(ge=1)
    duration_minutes: int | None = Field(default=None, ge=15, le=120, multiple_of=15)
    description: str = Field(default="", max_length=1000)
    customer_id: int | None = Field(default=None, ge=1)


class Reschedule(Input):
    slot_id: int = Field(ge=1)
    duration_minutes: int | None = Field(default=None, ge=15, le=120, multiple_of=15)
    reason: str = Field(default="", max_length=500)


class Reason(Input):
    reason: str = Field(default="", max_length=500)


class DescriptionInput(Input):
    description: str = Field(max_length=1000)


class JoiningInput(Input):
    joining_instructions: str = Field(default="", max_length=1000)
    meeting_url: str = Field(default="", max_length=500)


class OutcomeInput(Input):
    status: Literal["completed", "no_show"]
    reason: str = Field(default="", max_length=500)


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    timezone: str
    provider_id: int | None = None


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
    default_duration: int
    allowed_durations: list[int]
    active: bool
    delivery_mode: str
    location: str
    instructions: str


class ProviderOut(BaseModel):
    id: int
    name: str
    service_id: int
    service_ids: list[int]
    timezone: str
    active: bool
    buffer_minutes: int
    schedule_version: int
    availability_configured: bool
    email: str | None = None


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
    customer_email: str
    service_id: int
    service: str
    provider_id: int
    provider: str
    slot_id: int
    starts_at: datetime
    ends_at: datetime
    duration_minutes: int
    buffer_minutes: int
    status: str
    timezone: str
    description: str
    delivery_mode: str
    location: str
    joining_instructions: str
    meeting_url: str
    cancel_reason: str
    customer_hidden: bool
    can_reschedule: bool
    can_cancel: bool
    can_remove: bool
    can_edit_description: bool
    can_set_outcome: bool
    can_set_joining: bool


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
