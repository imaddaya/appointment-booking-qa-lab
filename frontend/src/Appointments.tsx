import { useEffect, useRef, useState } from "react";
import {
  Api,
  Appointment,
  Provider,
  User,
  json,
  useLoad,
  dt,
  time,
  Pager,
  ErrorBox,
} from "./core";
export function Appointments({
  focusId,
  api,
  user,
  providers,
  tick,
  done,
  edit,
}: {
  focusId: number;
  api: Api;
  user: User;
  providers: Provider[];
  tick: number;
  done: (m: string) => void;
  edit: (a: Appointment) => void;
}) {
  const [page, setPage] = useState(1),
    [period, setPeriod] = useState(
      user.role === "customer" ? "upcoming" : "all",
    ),
    [status, setStatus] = useState("all"),
    [provider, setProvider] = useState(""),
    [day, setDay] = useState(""),
    [search, setSearch] = useState(
      user.role === "staff" && focusId ? "#" + focusId : "",
    ),
    [refresh, setRefresh] = useState(0),
    [target, setTarget] = useState<{ a: Appointment; kind: string } | null>(
      null,
    ),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (target && dialog.current) {
      dialog.current.showModal();
      keep.current?.focus();
      return () => dialog.current?.close();
    }
  }, [target]);
  const q = useLoad<{ items: Appointment[]; total: number }>(
    api,
    "/appointments?" +
      new URLSearchParams({
        page: String(page),
        page_size: "5",
        period,
        status,
        tz: user.timezone,
        ...(provider ? { provider_id: provider } : {}),
        ...(day ? { day } : {}),
        ...(search ? { q: search } : {}),
      }),
    { items: [], total: 0 },
    tick + refresh,
  );
  useEffect(() => {
    if (!q.loading && page > 1 && (page - 1) * 5 >= q.data.total)
      setPage(Math.max(1, Math.ceil(q.data.total / 5)));
  }, [q.loading, q.data.total, page]);
  const filter = (fn: () => void) => {
    fn();
    setPage(1);
  };
  async function confirm() {
    if (!target) return;
    setBusy(true);
    setError("");
    try {
      await api(
        `/appointments/${target.a.id}` +
          (target.kind === "cancel" ? "/cancel" : ""),
        target.kind === "cancel" ? json({ reason }) : { method: "DELETE" },
      );
      const m = `Appointment #${target.a.id} ${target.kind === "cancel" ? "cancelled" : "removed from your list"}.`;
      setTarget(null);
      setRefresh((x) => x + 1);
      done(m);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel appointment-workspace">
      <div className="panel-top">
        <div>
          <span className="eyebrow">
            {user.role === "customer" ? "YOUR PLANS" : "BOOKING OPERATIONS"}
          </span>
          <h2>
            {user.role === "staff"
              ? "All business appointments"
              : user.role === "provider"
                ? "Your assigned appointments"
                : "My appointments"}
          </h2>
        </div>
        <button
          className="quiet"
          onClick={() => setRefresh((x) => x + 1)}
          disabled={busy || q.loading}
        >
          Refresh appointments
        </button>
      </div>
      <p>
        {user.role === "staff"
          ? "Staff coordinate Customer A, Customer B and all other customers. Providers see only the bookings assigned to them."
          : user.role === "provider"
            ? "Only bookings assigned to you appear here. Open details to add joining instructions or record the outcome after a session."
            : "Only your appointments appear here. Open details to read joining instructions and the booking history."}
      </p>
      <div className="filter-grid">
        <label>
          Period
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => filter(() => setPeriod(e.target.value))}
          >
            <option value="upcoming">Upcoming</option>
            <option value="past">Past</option>
            <option value="all">All dates</option>
          </select>
        </label>
        <label>
          Status
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => filter(() => setStatus(e.target.value))}
          >
            {["all", "confirmed", "cancelled", "completed", "no_show"].map(
              (s) => (
                <option key={s} value={s}>
                  {s === "all" ? "All statuses" : s.replace("_", " ")}
                </option>
              ),
            )}
          </select>
        </label>
        {user.role === "staff" && (
          <label>
            Provider filter
            <select
              aria-label="Provider filter"
              value={provider}
              onChange={(e) => filter(() => setProvider(e.target.value))}
            >
              <option value="">All providers</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          On date
          <input
            type="date"
            value={day}
            onChange={(e) => filter(() => setDay(e.target.value))}
          />
        </label>
        <label>
          Search appointments
          <input
            maxLength={100}
            placeholder="Service, name or description"
            value={search}
            onChange={(e) => filter(() => setSearch(e.target.value))}
          />
        </label>
        <button
          className="quiet"
          onClick={() => {
            setPeriod(user.role === "customer" ? "upcoming" : "all");
            setStatus("all");
            setProvider("");
            setDay("");
            setSearch("");
            setPage(1);
          }}
        >
          Clear filters
        </button>
      </div>
      <ErrorBox error={q.error || (!target ? error : "")} />
      {q.loading ? (
        <p role="status">Loading appointments…</p>
      ) : (
        <div className="appointments">
          {q.data.items.map((a) => (
            <article key={a.id} data-testid={`appointment-${a.id}`}>
              <div className="appointment-main">
                <div>
                  <span className="eyebrow">APPOINTMENT #{a.id}</span>
                  <h3>{a.description || a.service}</h3>
                  <p>
                    {a.service} · {a.provider}
                    {user.role !== "customer" ? ` · ${a.customer}` : ""}
                  </p>
                  <strong>
                    {dt(a.starts_at, user.timezone)} –{" "}
                    {time(a.ends_at, user.timezone)}
                  </strong>
                  <small>
                    {a.duration_minutes} minutes · {user.timezone}
                  </small>
                </div>
                <span className={"status " + a.status}>
                  {a.status.replace("_", " ")}
                </span>
              </div>
              {user.role === "customer" &&
                a.status === "confirmed" &&
                !a.can_cancel &&
                Date.parse(a.starts_at) > Date.now() && (
                  <p className="info-note">
                    Online moving and cancellation close 1 hour before the
                    start. Contact the business staff if you need help.
                  </p>
                )}
              <div className="actions">
                {a.can_reschedule && (
                  <button className="quiet" onClick={() => edit(a)}>
                    Reschedule
                  </button>
                )}
                {a.can_cancel && (
                  <button
                    className="quiet danger"
                    onClick={() => {
                      setReason("");
                      setError("");
                      setTarget({ a, kind: "cancel" });
                    }}
                  >
                    Cancel appointment
                  </button>
                )}
                {a.can_remove && (
                  <button
                    className="quiet danger"
                    onClick={() => {
                      setReason("");
                      setError("");
                      setTarget({ a, kind: "remove" });
                    }}
                  >
                    Delete appointment
                  </button>
                )}
              </div>
              <AppointmentDetails
                api={api}
                a={a}
                user={user}
                done={(m) => {
                  setRefresh((x) => x + 1);
                  done(m);
                }}
              />
            </article>
          ))}
          {!q.data.items.length && (
            <p className="empty-state">No appointments match these filters.</p>
          )}
        </div>
      )}
      <Pager page={page} total={q.data.total} set={setPage} />
      {target && (
        <dialog
          ref={dialog}
          aria-labelledby="dialog-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
            else setTarget(null);
          }}
        >
          <h2 id="dialog-title">
            {target.kind === "cancel"
              ? "Cancel this appointment?"
              : "Delete from your appointments?"}
          </h2>
          <p>
            {dt(target.a.starts_at, user.timezone)} · {target.a.service}
          </p>
          <p>
            {target.kind === "remove"
              ? target.a.status === "confirmed" &&
                Date.parse(target.a.starts_at) > Date.now()
                ? "This cancels the appointment, releases its time, and removes it from your list. Staff and the provider keep the booking history."
                : "This removes the appointment from your list. Staff and the provider keep the booking history."
              : "This releases the time for someone else. The cancellation remains in your history."}
          </p>
          {target.kind === "cancel" && (
            <label>
              {user.role === "customer"
                ? "Cancellation reason (optional)"
                : "Cancellation reason"}
              <textarea
                required={user.role !== "customer"}
                minLength={user.role !== "customer" ? 3 : undefined}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          )}
          <ErrorBox error={error} />
          <div className="actions">
            <button
              ref={keep}
              className="quiet"
              disabled={busy}
              onClick={() => setTarget(null)}
            >
              Keep appointment
            </button>
            <button
              disabled={
                busy ||
                (target.kind === "cancel" &&
                  user.role !== "customer" &&
                  reason.trim().length < 3)
              }
              onClick={() => void confirm()}
            >
              {busy
                ? "Saving…"
                : target.kind === "cancel"
                  ? "Confirm cancellation"
                  : "Confirm deletion"}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
function AppointmentDetails({
  api,
  a,
  user,
  done,
}: {
  api: Api;
  a: Appointment;
  user: User;
  done: (m: string) => void;
}) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [description, setDescription] = useState(a.description),
    [joining, setJoining] = useState(a.joining_instructions),
    [url, setUrl] = useState(a.meeting_url),
    [outcome, setOutcome] = useState("completed"),
    [reason, setReason] = useState("");
  const events = useLoad<
    { id: number; message: string; actor: string; created_at: string }[]
  >(
    api,
    open ? `/appointments/${a.id}/events` : "",
    [],
    a.status.length + a.starts_at.length,
  );
  async function save(path: string, body: unknown, method = "PATCH") {
    setBusy(true);
    setError("");
    try {
      await api(`/appointments/${a.id}/` + path, json(body, method));
      done(`Appointment #${a.id} updated.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="appointment-details"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Appointment details</summary>
      {open && (
        <div className="details-body">
          <dl>
            {user.role !== "customer" && (
              <>
                <dt>Customer contact</dt>
                <dd>
                  {a.customer} · {a.customer_email}
                </dd>
              </>
            )}
            <dt>About this appointment</dt>
            <dd className="preserve">
              {a.description || "No additional description was provided."}
            </dd>
            <dt>Where</dt>
            <dd>
              {a.delivery_mode === "in_person"
                ? a.location
                : "Remote appointment"}
            </dd>
            <dt>Joining instructions</dt>
            <dd className="preserve">
              {a.joining_instructions ||
                "No joining instructions yet. Your provider can add them here."}
              {a.meeting_url && (
                <p>
                  <a
                    href={a.meeting_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open meeting link ↗
                  </a>
                </p>
              )}
            </dd>
            {a.cancel_reason && (
              <>
                <dt>Cancellation reason</dt>
                <dd>{a.cancel_reason}</dd>
              </>
            )}
            {a.customer_hidden && (
              <>
                <dt>Customer visibility</dt>
                <dd>
                  Removed from the customer’s list. Retained here for the
                  business record.
                </dd>
              </>
            )}
          </dl>
          <ErrorBox error={error} />
          {a.can_edit_description && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save("description", { description });
              }}
            >
              <label>
                Edit appointment description
                <textarea
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
              <button disabled={busy || description === a.description}>
                Save description
              </button>
            </form>
          )}
          {a.can_set_joining && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save("joining", {
                  joining_instructions: joining,
                  meeting_url: url,
                });
              }}
            >
              <label>
                Joining instructions
                <textarea
                  maxLength={1000}
                  value={joining}
                  onChange={(e) => setJoining(e.target.value)}
                />
              </label>
              <label>
                Meeting link (optional)
                <input
                  type="url"
                  placeholder="https://…"
                  maxLength={500}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <small>
                  Use an HTTPS link. SlotDesk does not create a video call.
                </small>
              </label>
              <button
                disabled={
                  busy ||
                  (joining === a.joining_instructions && url === a.meeting_url)
                }
              >
                Save joining instructions
              </button>
            </form>
          )}
          {a.can_set_outcome && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save("outcome", { status: outcome, reason }, "POST");
              }}
            >
              <label>
                Session outcome
                <select
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                >
                  <option value="completed">Completed</option>
                  <option value="no_show">Customer did not attend</option>
                </select>
              </label>
              <label>
                Outcome note (optional)
                <input
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button disabled={busy}>Record outcome</button>
              <small>
                Available after the scheduled end. A recorded outcome cannot be
                changed in this version.
              </small>
            </form>
          )}
          <h3>Booking history</h3>
          <ErrorBox error={events.error} />
          {events.loading ? (
            <p>Loading history…</p>
          ) : (
            events.data.map((e) => (
              <div className="history-row" key={e.id}>
                <p>{e.message}</p>
                <small>
                  {e.actor} · {dt(e.created_at, user.timezone)}
                </small>
              </div>
            ))
          )}
          <details className="technical">
            <summary>Reference & UTC timestamps</summary>
            <small>
              Reference #{a.id} · UTC start: {a.starts_at} · UTC end:{" "}
              {a.ends_at}. These identify the same time worldwide.
            </small>
          </details>
        </div>
      )}
    </details>
  );
}
