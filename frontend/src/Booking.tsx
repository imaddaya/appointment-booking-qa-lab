import { useEffect, useMemo, useRef, useState } from "react";
import {
  Api,
  Appointment,
  Provider,
  Service,
  Slot,
  User,
  json,
  useLoad,
  dt,
  time,
  today,
  shiftDay,
  ErrorBox,
} from "./core";
export function Booking({
  api,
  user,
  services,
  providers,
  editing,
  done,
}: {
  api: Api;
  user: User;
  services: Service[];
  providers: Provider[];
  editing: Appointment | null;
  done: (a: Appointment) => void;
}) {
  const [service, setService] = useState(
      editing?.service_id || services[0]?.id || 0,
    ),
    [provider, setProvider] = useState(
      editing?.provider_id ||
        providers.find((p) => p.active && p.service_ids.includes(service))
          ?.id ||
        0,
    ),
    [duration, setDuration] = useState(
      editing?.duration_minutes ||
        services.find((s) => s.id === service)?.default_duration ||
        30,
    ),
    [day, setDay] = useState(""),
    [slot, setSlot] = useState<number | null>(null),
    [description, setDescription] = useState(""),
    [customer, setCustomer] = useState(editing?.customer_id || 0),
    [customerSearch, setCustomerSearch] = useState(""),
    [review, setReview] = useState(false),
    [reason, setReason] = useState(""),
    [refresh, setRefresh] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const serviceChoices = services.some((s) => s.id === service)
    ? services
    : editing
      ? [
          {
            id: service,
            name: editing.service,
            description: "This booking keeps its original service.",
            allowed_durations: [editing.duration_minutes],
            default_duration: editing.duration_minutes,
            active: false,
            delivery_mode: editing.delivery_mode,
            location: editing.location,
            instructions: "",
          },
          ...services,
        ]
      : services;
  const chosen = serviceChoices.find((s) => s.id === service);
  const providerChoices = providers.filter(
    (p) =>
      (p.active && p.service_ids.includes(service)) ||
      editing?.provider_id === p.id,
  );
  const customers = useLoad<User[]>(
    api,
    user.role === "staff" && !editing
      ? "/customers?q=" + encodeURIComponent(customerSearch)
      : "",
    [],
  );
  const params = new URLSearchParams({
    service_id: String(service),
    provider_id: String(provider),
    duration_minutes: String(duration),
    tz: user.timezone,
    ...(day ? { day } : {}),
    ...(editing ? { exclude_appointment_id: String(editing.id) } : {}),
    ...(user.role === "staff" && (customer || editing?.customer_id)
      ? { customer_id: String(customer || editing!.customer_id) }
      : {}),
  });
  const enabled =
    !!service &&
    !!provider &&
    (user.role !== "staff" || !!customer || !!editing);
  const available = useLoad<Slot[]>(
    api,
    enabled ? "/slots?" + params : "",
    [],
    refresh,
  );
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    if (slot && window.innerWidth <= 700)
      summary.current?.scrollIntoView({ block: "start" });
  }, [slot]);
  useEffect(() => {
    if (!day && available.data.length && !available.loading)
      setDay(available.data[0].date);
  }, [day, available.data, available.loading]);
  const visibleTimes = useMemo(
    () =>
      available.data
        .filter((s) => s.date === (day || available.data[0]?.date))
        .map((s) => ({ slot: s, label: time(s.starts_at, user.timezone) })),
    [available.data, day, user.timezone],
  );
  const labelCounts = new Map<string, number>();
  for (const t of visibleTimes)
    labelCounts.set(t.label, (labelCounts.get(t.label) || 0) + 1);
  const selected = available.data.find((s) => s.id === slot),
    allowed = [
      ...new Set([
        ...(chosen?.allowed_durations || []),
        ...(editing ? [editing.duration_minutes] : []),
      ]),
    ].sort((a, b) => a - b);
  const reset = () => {
    setSlot(null);
    setReview(false);
    setError("");
  };
  const changeDay = (value: string) => {
    setDay(value);
    reset();
  };
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const result = await api(
        editing ? `/appointments/${editing.id}/reschedule` : "/appointments",
        json(
          editing
            ? { slot_id: slot, duration_minutes: duration, reason }
            : {
                service_id: service,
                slot_id: slot,
                duration_minutes: duration,
                description,
                ...(user.role === "staff" ? { customer_id: customer } : {}),
              },
        ),
      );
      done(result);
    } catch (e) {
      setError((e as Error).message);
      setReview(false);
      setSlot(null);
      setRefresh((x) => x + 1);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="booking-layout">
      <section className="booking-panel" aria-label="Appointment selection">
        <span className="eyebrow">STEP 01 · THE DETAILS</span>
        <h2>{editing ? "Reschedule appointment" : "Choose your service"}</h2>
        <p>
          {chosen?.description || "Choose a service and a provider to begin."}
        </p>
        {editing && (
          <p className="info-note">
            Moving appointment #{editing.id} for {editing.customer}. Its
            description and history stay with it. The original time is kept
            until you confirm the move.
          </p>
        )}
        {!editing && user.role === "staff" && (
          <div>
            <label>
              Find a customer
              <input
                maxLength={100}
                placeholder="Search name or email"
                value={customerSearch}
                onChange={(e) => {
                  setCustomerSearch(e.target.value);
                  setCustomer(0);
                  reset();
                }}
              />
            </label>
            <label>
              Customer
              <select
                aria-label="Customer"
                required
                value={customer}
                onChange={(e) => {
                  setCustomer(+e.target.value);
                  setDay("");
                  reset();
                }}
              >
                <option value={0}>Choose a registered customer</option>
                {customers.data.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name} · {c.email}
                  </option>
                ))}
              </select>
              <small>
                The customer can register on the sign-in screen. Staff can only
                book for existing customers.
              </small>
            </label>
          </div>
        )}
        <div className="fields">
          <label>
            Service
            <select
              aria-label="Service"
              value={service}
              disabled={!!editing || busy}
              onChange={(e) => {
                const id = +e.target.value;
                setService(id);
                setDuration(
                  services.find((s) => s.id === id)!.default_duration,
                );
                setProvider(
                  providers.find((p) => p.active && p.service_ids.includes(id))
                    ?.id || 0,
                );
                setDay("");
                reset();
              }}
            >
              {!serviceChoices.length && <option>No active services</option>}
              {serviceChoices.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Provider
            <select
              aria-label="Provider"
              value={provider}
              disabled={busy}
              onChange={(e) => {
                setProvider(+e.target.value);
                setDay("");
                reset();
              }}
            >
              {!providerChoices.length && (
                <option value={0}>No available providers</option>
              )}
              {providerChoices.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Session length
            <select
              aria-label="Session length"
              value={duration}
              disabled={busy}
              onChange={(e) => {
                setDuration(+e.target.value);
                reset();
              }}
            >
              {allowed.map((n) => (
                <option value={n} key={n}>
                  {n} minutes
                </option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              aria-label="Date"
              type="date"
              min={today(user.timezone)}
              max={shiftDay(today(user.timezone), 90)}
              value={day}
              disabled={busy}
              onChange={(e) => changeDay(e.target.value)}
            />
          </label>
        </div>
        {!editing && (
          <label>
            What is this appointment about?{" "}
            <span className="optional">Optional</span>
            <textarea
              maxLength={1000}
              rows={3}
              placeholder="For example: My printer stops working after the latest update. I use Windows 11."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setReview(false);
              }}
            />
            <small>
              {description.length}/1000 · Shared with your provider and business
              staff. Leave out passwords and payment details.
            </small>
          </label>
        )}
        {editing && user.role !== "customer" && (
          <label>
            Reason for moving this appointment
            <input
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReview(false);
              }}
            />
          </label>
        )}
        <div className="panel-top">
          <div>
            <span className="eyebrow">STEP 02 · YOUR TIME</span>
            <h3>Available start times</h3>
          </div>
          <div className="actions">
            <button
              className="quiet"
              aria-label="Previous date"
              disabled={!day || day <= today(user.timezone) || busy}
              onClick={() => changeDay(shiftDay(day, -1))}
            >
              ←
            </button>
            <button
              className="quiet"
              aria-label="Next date"
              disabled={
                !day || day >= shiftDay(today(user.timezone), 90) || busy
              }
              onClick={() => changeDay(shiftDay(day, 1))}
            >
              →
            </button>
          </div>
        </div>
        <small>
          {user.timezone} · {duration}-minute sessions · Provider works in{" "}
          {providers.find((p) => p.id === provider)?.timezone ||
            "their own time zone"}
          .
        </small>
        <ErrorBox error={error || available.error || customers.error} />
        {available.error && (
          <button className="quiet" onClick={() => setRefresh((x) => x + 1)}>
            Refresh availability
          </button>
        )}
        {available.loading ? (
          <p role="status">Finding available times…</p>
        ) : enabled ? (
          <div className="slots">
            {visibleTimes.map(({ slot: s, label }) => {
              const duplicate = (labelCounts.get(label) || 0) > 1;
              return (
                <button
                  key={s.id}
                  className={slot === s.id ? "selected" : ""}
                  aria-pressed={slot === s.id}
                  disabled={busy}
                  onClick={() => {
                    setSlot(s.id);
                    setReview(false);
                    setError("");
                  }}
                >
                  {label}
                  {duplicate
                    ? " " +
                      new Intl.DateTimeFormat("en", {
                        timeZone: user.timezone,
                        timeZoneName: "shortOffset",
                      })
                        .formatToParts(new Date(s.starts_at))
                        .find((p) => p.type === "timeZoneName")?.value
                    : ""}
                </button>
              );
            })}
            {!available.data.length && (
              <p className="empty-state">
                No available times for this date and session length. Try another
                date, provider or duration.
              </p>
            )}
          </div>
        ) : (
          <p>
            Choose {user.role === "staff" ? "a customer, " : ""}a service and a
            provider to see their available hours.
          </p>
        )}
        <p className="slot-hint">
          Book 1 hour to 90 days ahead. Customers can move or cancel until 1
          hour before the start.
        </p>
        <button
          className="quiet"
          disabled={busy || available.loading || !enabled}
          onClick={() => {
            reset();
            setRefresh((x) => x + 1);
          }}
        >
          Refresh times
        </button>
      </section>
      <aside ref={summary} className="summary" aria-label="Appointment summary">
        <div className="summary-heading">
          <span className="eyebrow">STEP 03 · CHECK & CONFIRM</span>
          <h2>{review ? "Ready when you are." : "Your appointment"}</h2>
          <span className="reservation-note">
            <span />A time is reserved only after confirmation
          </span>
        </div>
        <div className="summary-body">
          <dl>
            <dt>Service</dt>
            <dd>{chosen?.name || "Choose a service"}</dd>
            <dt>Provider</dt>
            <dd>
              {providers.find((p) => p.id === provider)?.name ||
                editing?.provider ||
                "Choose a provider"}
            </dd>
            <dt>When</dt>
            <dd>
              {selected
                ? `${dt(selected.starts_at, user.timezone)} – ${time(selected.ends_at, user.timezone)}`
                : "Choose a time to continue"}
              <small>
                {duration} minutes · {user.timezone}
              </small>
            </dd>
            <dt>Where</dt>
            <dd>
              {chosen?.delivery_mode === "in_person"
                ? chosen.location
                : "Remote appointment"}
            </dd>
            {(description || editing?.description) && (
              <>
                <dt>About</dt>
                <dd className="preserve">
                  {description || editing?.description}
                </dd>
              </>
            )}
          </dl>
          {chosen?.instructions && (
            <p className="preserve">{chosen.instructions}</p>
          )}
          {review ? (
            <>
              <p>
                Check the start, end and time zone above.{" "}
                {editing
                  ? "Confirming releases your previous time."
                  : "Your provider will see your booking details."}
              </p>
              <button
                disabled={busy || !selected || available.loading}
                onClick={() => void confirm()}
              >
                {busy
                  ? "Saving…"
                  : editing
                    ? "Confirm reschedule"
                    : "Confirm booking"}
              </button>
              <button
                className="quiet"
                disabled={busy}
                onClick={() => setReview(false)}
              >
                Back to choices
              </button>
            </>
          ) : (
            <button
              disabled={
                busy ||
                !selected ||
                available.loading ||
                !!available.error ||
                (!!editing &&
                  user.role !== "customer" &&
                  reason.trim().length < 3)
              }
              onClick={() => setReview(true)}
            >
              Review appointment
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
