"""Working-hour rules, materialized candidate starts, and interval validation."""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError, available_timezones

from fastapi import HTTPException
from sqlalchemy import select, text

from . import db

LEAD = timedelta(minutes=60)
HORIZON = timedelta(days=90)
QUARTER = timedelta(minutes=15)
ZONES = sorted(available_timezones())


def zone(value: str):
    try:
        return ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, "Choose a valid IANA time zone, such as Europe/Paris or UTC")


def ensure_slots(session, provider):
    """Idempotent internal candidate cache, never a reservation or a user-data reset."""
    through = db.now().astimezone(timezone.utc).date() + timedelta(days=92)
    if provider.slots_through and provider.slots_through >= through:
        return
    first = (
        provider.slots_through + timedelta(days=1)
        if provider.slots_through
        else db.now().astimezone(timezone.utc).date()
    )
    start = datetime.combine(first, datetime.min.time(), timezone.utc)
    end = datetime.combine(through + timedelta(days=1), datetime.min.time(), timezone.utc) - QUARTER
    session.execute(
        text("""INSERT INTO slots(provider_id,starts_at)
        SELECT :provider, instant FROM generate_series(CAST(:start AS timestamptz),CAST(:end AS timestamptz),interval '15 minutes') instant
        WHERE NOT EXISTS (SELECT 1 FROM slots s WHERE s.provider_id=:provider AND s.starts_at=instant)
        ON CONFLICT(provider_id,starts_at) DO NOTHING"""),
        {"provider": provider.id, "start": start, "end": end},
    )
    provider.slots_through = through


def schedule_data(session, provider):
    weekly = list(
        session.scalars(select(db.WorkingWindow).where(db.WorkingWindow.provider_id == provider.id))
    )
    exceptions = list(
        session.scalars(select(db.DateException).where(db.DateException.provider_id == provider.id))
    )
    return weekly, {x.day: x.windows for x in exceptions}


def fits_hours(start, end, schedule_zone, weekly, exceptions):
    tz = zone(schedule_zone)
    if (end - timedelta(microseconds=1)).astimezone(tz).date() != start.astimezone(tz).date():
        return False
    point = start
    while point < end:
        local = point.astimezone(tz)
        windows = exceptions.get(local.date())
        if windows is None:
            windows = [
                {"start": w.start_minute, "end": w.end_minute} for w in weekly if w.weekday == local.weekday()
            ]
        minute = local.hour * 60 + local.minute
        if not any(w["start"] <= minute and minute + 15 <= w["end"] for w in windows):
            return False
        point += QUARTER
    return True


def intervals_overlap(start, end, other_start, other_end):
    return start < other_end and other_start < end


def duration_for(service, selected, existing=None):
    duration = (
        selected
        if selected is not None
        else (existing.duration_minutes if existing else service.default_duration)
    )
    if duration not in service.allowed_durations and not (existing and duration == existing.duration_minutes):
        raise HTTPException(422, "Choose a duration offered by this service")
    return duration


def validate_interval(
    session, provider, service, start, duration, customer_id, exclude=None, waitlist_id=None
):
    if not provider.active:
        raise HTTPException(422, "This provider is not accepting new bookings")
    if not session.get(db.ProviderService, (provider.id, service.id)):
        raise HTTPException(422, "This provider does not offer that service")
    if start < db.now() + LEAD:
        raise HTTPException(422, "Choose a time at least 60 minutes from now")
    if start > db.now() + HORIZON:
        raise HTTPException(422, "Bookings can be made up to 90 days ahead")
    if start.second or start.microsecond or start.minute % 15:
        raise HTTPException(422, "Choose a time on a 15-minute boundary")
    end = start + timedelta(minutes=duration)
    blocked = end + timedelta(minutes=provider.buffer_minutes)
    weekly, exceptions = schedule_data(session, provider)
    if not fits_hours(start, end, provider.timezone, weekly, exceptions):
        raise HTTPException(
            409, "That time is outside the provider's current availability. Choose another time."
        )
    reservations = session.scalars(
        select(db.Appointment).where(
            db.Appointment.status == "confirmed",
            db.Appointment.id != (exclude or -1),
            db.Appointment.provider_id == provider.id,
            db.Appointment.starts_at < blocked,
            db.Appointment.blocks_until > start,
        )
    )
    if any(True for _ in reservations):
        raise HTTPException(
            409, "That slot was just booked or overlaps a reserved session. Choose another available time."
        )
    conflict = session.scalar(
        select(db.Appointment.id).where(
            db.Appointment.status == "confirmed",
            db.Appointment.customer_id == customer_id,
            db.Appointment.id != (exclude or -1),
            db.Appointment.starts_at < end,
            db.Appointment.ends_at > start,
        )
    )
    if conflict:
        raise HTTPException(
            409, "You already have an appointment during that time. Choose a non-overlapping time."
        )
    offer = session.scalar(
        select(db.WaitlistEntry.id)
        .join(db.Slot, db.WaitlistEntry.slot_id == db.Slot.id)
        .where(
            db.Slot.provider_id == provider.id,
            db.WaitlistEntry.status == "offered",
            db.WaitlistEntry.offered_until > db.now(),
            db.WaitlistEntry.id != (waitlist_id or -1),
            db.Slot.starts_at < blocked,
            db.Slot.starts_at
            + (db.WaitlistEntry.duration_minutes + provider.buffer_minutes) * text("interval '1 minute'")
            > start,
        )
    )
    if offer:
        raise HTTPException(409, "This time is reserved for a waitlist offer")
    return end, blocked


def checked_windows(windows):
    ordered = sorted(windows, key=lambda w: w["start"])
    if len(ordered) > 4:
        raise HTTPException(422, "Use at most four working windows per day")
    for i, w in enumerate(ordered):
        if not (0 <= w["start"] < w["end"] <= 1440) or w["start"] % 15 or w["end"] % 15:
            raise HTTPException(422, "Working hours must be within a day on 15-minute boundaries")
        if i and ordered[i - 1]["end"] > w["start"]:
            raise HTTPException(422, "Working windows must not overlap")
    return ordered


def protect_bookings(session, provider, weekly, exceptions, schedule_zone=None, buffer=None):
    tz = schedule_zone or provider.timezone
    minutes = provider.buffer_minutes if buffer is None else buffer
    future = list(
        session.scalars(
            select(db.Appointment)
            .where(
                db.Appointment.provider_id == provider.id,
                db.Appointment.status == "confirmed",
                db.Appointment.ends_at > db.now(),
            )
            .order_by(db.Appointment.starts_at)
        )
    )
    bad = [a.id for a in future if not fits_hours(a.starts_at, a.ends_at, tz, weekly, exceptions)]
    for a, b in zip(future, future[1:]):
        if a.ends_at + timedelta(minutes=minutes) > b.starts_at:
            bad.extend([a.id, b.id])
    if bad:
        refs = ", ".join(f"#{i}" for i in sorted(set(bad))[:8])
        raise HTTPException(
            409,
            f"Cannot save: confirmed bookings {refs} would conflict with these hours or buffers. Handle those bookings first.",
        )
    for a in future:
        a.buffer_minutes = minutes
        a.blocks_until = a.ends_at + timedelta(minutes=minutes)
    return future
