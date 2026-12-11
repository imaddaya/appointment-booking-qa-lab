import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type User = { id: number; name: string; email: string; role: string };
type Service = {
  id: number;
  name: string;
  description: string;
  duration_minutes: number;
};
type Provider = { id: number; name: string; service_id: number };
type Slot = { id: number; starts_at: string; date: string };
type Appointment = {
  id: number;
  service_id: number;
  service: string;
  provider_id: number;
  provider: string;
  customer: string;
  starts_at: string;
  status: string;
  slot_id: number;
};
const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
function App() {
  const [token, setToken] = useState(
      localStorage.getItem("slotdesk-token") || "",
    ),
    [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("a@example.test"),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [services, setServices] = useState<Service[]>([]),
    [providers, setProviders] = useState<Provider[]>([]),
    [tab, setTab] = useState("book");
  const [service, setService] = useState(1),
    [provider, setProvider] = useState(1),
    [day, setDay] = useState(""),
    [slots, setSlots] = useState<Slot[]>([]),
    [slot, setSlot] = useState<number | null>(null),
    [refresh, setRefresh] = useState(0),
    [loading, setLoading] = useState(false);
  const [items, setItems] = useState<Appointment[]>([]),
    [total, setTotal] = useState(0),
    [page, setPage] = useState(1),
    [period, setPeriod] = useState("upcoming"),
    [status, setStatus] = useState("all"),
    [staffProvider, setStaffProvider] = useState(""),
    [staffDay, setStaffDay] = useState("");
  const [editing, setEditing] = useState<Appointment | null>(null),
    [confirmation, setConfirmation] = useState(false),
    [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const cancelDialog = useRef<HTMLDialogElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = cancelDialog.current;
    if (cancelTarget && dialog) {
      dialog.showModal();
      keepButton.current?.focus();
      return () => dialog.close();
    }
  }, [cancelTarget]);
  async function api(path: string, init?: RequestInit) {
    const response = await fetch("/api" + path, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...init?.headers,
      },
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (!response.ok) {
      if (response.status === 401 && path !== "/session") {
        localStorage.removeItem("slotdesk-token");
        setToken("");
        setUser(null);
      }
      throw new Error(data.error?.message || "Request failed");
    }
    return data;
  }
  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    void (async () => {
      setLoading(true);
      try {
        const [u, s, p] = await Promise.all([
          api("/me", { signal: controller.signal }),
          api("/services", { signal: controller.signal }),
          api("/providers", { signal: controller.signal }),
        ]);
        if (controller.signal.aborted) return;
        setUser(u);
        setServices(s);
        setProviders(p);
        setTab(u.role === "staff" ? "staff" : "book");
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [token]);
  useEffect(() => {
    if (!user || tab !== "book") return;
    const controller = new AbortController();
    setLoading(true);
    void api(
      "/slots?" +
        new URLSearchParams({
          service_id: String(service),
          provider_id: String(provider),
          ...(day ? { day } : {}),
        }),
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setSlots(data);
          if (!day && data.length) setDay(data[0].date);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user, service, provider, day, refresh, tab]);
  useEffect(() => {
    if (!user || tab === "book") return;
    const controller = new AbortController();
    setLoading(true);
    void api(
      "/appointments?" +
        new URLSearchParams({
          page: String(page),
          page_size: "5",
          period: tab === "staff" ? "all" : period,
          status,
          ...(tab === "staff"
            ? {
                staff: "true",
                ...(staffProvider ? { provider_id: staffProvider } : {}),
                ...(staffDay ? { day: staffDay } : {}),
              }
            : {}),
        }),
      { signal: controller.signal },
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setItems(data.items);
          setTotal(data.total);
          if (page > 1 && (page - 1) * 5 >= data.total)
            setPage(Math.max(1, Math.ceil(data.total / 5)));
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user, tab, page, period, status, staffProvider, staffDay, refresh]);
  function navigate(next: string) {
    setTab(next);
    setPage(1);
    setStatus("all");
    setError("");
    setMessage("");
    setEditing(null);
    setConfirmation(false);
    setCancelTarget(null);
  }
  const chosen = slots.find((s) => s.id === slot),
    chosenService = services.find((s) => s.id === service),
    chosenProvider = providers.find((p) => p.id === provider);
  return (
    <main>
      <header>
        <a className="brand" href="#top">
          <span aria-hidden="true">
            s<span>•</span>
          </span>
          SlotDesk
        </a>
        <span className="local">FICTIONAL SERVICE APPOINTMENTS</span>
        {user && (
          <div className="account">
            <span>
              {user.name} · {user.role}
            </span>
            <button
              className="quiet"
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await api("/session", { method: "DELETE" });
                  localStorage.removeItem("slotdesk-token");
                  setToken("");
                  setUser(null);
                  setPassword("");
                })
              }
            >
              Sign out
            </button>
          </div>
        )}
      </header>
      {!user ? (
        <section className="login">
          <div>
            <span className="eyebrow">A LITTLE TIME, WELL BOOKED.</span>
            <h1>
              Your next appointment,
              <br />
              <em>without the back-and-forth.</em>
            </h1>
            <p>
              Book a fictional service, manage your plans and explore a
              carefully tested scheduling workflow.
            </p>
            <div className="principles">
              <span>30-minute appointments</span>
              <span>Africa/Cairo timezone</span>
              <span>Synthetic demo accounts</span>
            </div>
          </div>
          <form
            className="login-card"
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                const r = await api("/session", {
                  method: "POST",
                  body: JSON.stringify({ email, password }),
                });
                localStorage.setItem("slotdesk-token", r.token);
                setToken(r.token);
                setUser(r.user);
                setTab(r.user.role === "staff" ? "staff" : "book");
              });
            }}
          >
            <span className="eyebrow">WELCOME TO SLOTDESK</span>
            <h2>Sign in to your workspace</h2>
            <p>
              Pick a local demo account, then enter the password generated by
              setup.
            </p>
            <label>
              Email
              <select
                aria-label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              >
                <option value="a@example.test">
                  Customer A · a@example.test
                </option>
                <option value="b@example.test">
                  Customer B · b@example.test
                </option>
                <option value="staff@example.test">
                  Staff · staff@example.test
                </option>
              </select>
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button disabled={busy || loading}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <small>
              Find your local password in .env → DEMO_PASSWORD. No real customer
              data or payments.
            </small>
          </form>
        </section>
      ) : (
        <>
          <div className="hero">
            <div>
              <span className="eyebrow">YOUR TIME, YOUR WAY</span>
              <h1>
                {tab === "book"
                  ? editing
                    ? "A better time for your plans."
                    : "Make room for what matters."
                  : tab === "staff"
                    ? "A clear view of the day."
                    : "Your plans, all in one place."}
              </h1>
              <p>
                Every appointment is 30 minutes. All times are shown in{" "}
                <strong>Africa/Cairo</strong>.
              </p>
            </div>
            <span className="seal">
              SLOT
              <br />
              <b>30</b>
              <br />
              MINUTES
            </span>
          </div>
          <nav aria-label="Main navigation">
            {user.role === "customer" ? (
              <>
                <button
                  className={tab === "book" ? "active" : ""}
                  onClick={() => navigate("book")}
                >
                  Book an appointment
                </button>
                <button
                  className={tab === "mine" ? "active" : ""}
                  onClick={() => navigate("mine")}
                >
                  My appointments
                </button>
              </>
            ) : (
              <button className="active" onClick={() => navigate("staff")}>
                Staff schedule
              </button>
            )}
          </nav>
          {error && (
            <div role="alert" className="error">
              {error}
              <button
                className="quiet"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setRefresh((r) => r + 1);
                }}
              >
                Refresh availability
              </button>
            </div>
          )}
          {message && (
            <div
              role="status"
              aria-label="Appointment update"
              className="success"
            >
              {message}
            </div>
          )}
          {tab === "book" ? (
            <div className="booking-layout">
              <section>
                <div className="section-title">
                  <span>01</span>
                  <div>
                    <span className="eyebrow">CHOOSE WHAT WORKS</span>
                    <h2>
                      {editing
                        ? "Reschedule appointment"
                        : "Find your appointment"}
                    </h2>
                  </div>
                </div>
                <div className="fields">
                  <label>
                    Service
                    <select
                      disabled={!!editing}
                      aria-label="Service"
                      value={service}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        setService(id);
                        setProvider(
                          providers.find((p) => p.service_id === id)!.id,
                        );
                        setDay("");
                        setSlot(null);
                        setConfirmation(false);
                      }}
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · 30 min
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Provider
                    <select
                      aria-label="Provider"
                      value={provider}
                      onChange={(e) => {
                        setProvider(Number(e.target.value));
                        setSlot(null);
                        setConfirmation(false);
                      }}
                    >
                      {providers
                        .filter((p) => p.service_id === service)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Date
                    <input
                      type="date"
                      required
                      value={day}
                      onChange={(e) => {
                        setDay(e.target.value);
                        setSlot(null);
                        setConfirmation(false);
                      }}
                    />
                  </label>
                </div>
                <h3>
                  Available times <small>Africa/Cairo</small>
                </h3>
                {loading ? (
                  <p role="status">Loading availability…</p>
                ) : slots.length ? (
                  <div className="slots">
                    {slots
                      .filter((s) => !day || s.date === day)
                      .map((s) => (
                        <button
                          key={s.id}
                          className={slot === s.id ? "selected" : ""}
                          aria-pressed={slot === s.id}
                          onClick={() => {
                            setSlot(s.id);
                            setConfirmation(false);
                          }}
                        >
                          {new Intl.DateTimeFormat("en-GB", {
                            timeZone: "Africa/Cairo",
                            hour: "2-digit",
                            minute: "2-digit",
                          }).format(new Date(s.starts_at))}
                        </button>
                      ))}
                  </div>
                ) : (
                  <div className="empty">
                    No available times on this date. Choose another date or
                    provider.
                  </div>
                )}
                {editing && (
                  <button
                    className="quiet"
                    onClick={() => {
                      setEditing(null);
                      setConfirmation(false);
                      setSlot(null);
                    }}
                  >
                    Stop rescheduling
                  </button>
                )}
              </section>
              <aside className="summary">
                <span className="eyebrow">BEFORE YOU CONFIRM</span>
                <h2>Your appointment</h2>
                <dl>
                  <dt>Service</dt>
                  <dd>{chosenService?.name || "Choose a service"}</dd>
                  <dt>Provider</dt>
                  <dd>{chosenProvider?.name || "Choose a provider"}</dd>
                  <dt>When</dt>
                  <dd>
                    {chosen
                      ? dateTime(chosen.starts_at)
                      : "Choose an available time"}
                  </dd>
                  <dt>Duration / timezone</dt>
                  <dd>30 minutes · Africa/Cairo</dd>
                </dl>
                <p>
                  {editing
                    ? "Your old appointment stays reserved until this change succeeds."
                    : "Review these details. The time is reserved only after confirmation."}
                </p>
                {!confirmation ? (
                  <button
                    disabled={!chosen || busy || loading}
                    onClick={() => setConfirmation(true)}
                  >
                    Review appointment
                  </button>
                ) : (
                  <div>
                    <p>
                      <strong>Ready to confirm?</strong> Your selection is shown
                      above.
                    </p>
                    <button
                      disabled={busy || !chosen}
                      onClick={() =>
                        void action(async () => {
                          try {
                            const result = await api(
                              editing
                                ? `/appointments/${editing.id}/reschedule`
                                : "/appointments",
                              {
                                method: "POST",
                                body: JSON.stringify(
                                  editing
                                    ? { slot_id: slot }
                                    : { service_id: service, slot_id: slot },
                                ),
                              },
                            );
                            setMessage(
                              `Appointment #${result.id} ${editing ? "rescheduled" : "confirmed"} for ${dateTime(result.starts_at)} · Africa/Cairo.`,
                            );
                            setEditing(null);
                            setSlot(null);
                            setConfirmation(false);
                            setTab("mine");
                            setPeriod("upcoming");
                            setStatus("confirmed");
                            setPage(1);
                            setRefresh((r) => r + 1);
                          } catch (e) {
                            setConfirmation(false);
                            setSlot(null);
                            setRefresh((r) => r + 1);
                            throw e;
                          }
                        })
                      }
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
                      onClick={() => setConfirmation(false)}
                    >
                      Back to selection
                    </button>
                  </div>
                )}
              </aside>
            </div>
          ) : (
            <section>
              <div className="section-title">
                <span>{tab === "staff" ? "03" : "02"}</span>
                <div>
                  <span className="eyebrow">A LITTLE MORE ORGANISED</span>
                  <h2>
                    {tab === "staff" ? "Staff schedule" : "My appointments"}
                  </h2>
                </div>
                <span className="count">{total} matching appointments</span>
              </div>
              <div className="filters">
                {tab !== "staff" && (
                  <label>
                    Period
                    <select
                      aria-label="Period"
                      value={period}
                      onChange={(e) => {
                        setPeriod(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="past">Past</option>
                      <option value="all">All dates</option>
                    </select>
                  </label>
                )}
                <label>
                  Status
                  <select
                    aria-label="Status"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </label>
                {tab === "staff" && (
                  <>
                    <label>
                      Provider filter
                      <select
                        aria-label="Provider filter"
                        value={staffProvider}
                        onChange={(e) => {
                          setStaffProvider(e.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="">All providers</option>
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Schedule date
                      <input
                        type="date"
                        value={staffDay}
                        onChange={(e) => {
                          setStaffDay(e.target.value);
                          setPage(1);
                        }}
                      />
                    </label>
                  </>
                )}
              </div>
              {loading ? (
                <p role="status">Loading appointments…</p>
              ) : !items.length ? (
                <div className="empty">
                  No appointments match these filters.
                </div>
              ) : (
                <div className="appointments">
                  {items.map((a) => (
                    <article key={a.id} data-testid={`appointment-${a.id}`}>
                      <span className="appointment-icon" aria-hidden="true">
                        {new Intl.DateTimeFormat("en-GB", {
                          timeZone: "Africa/Cairo",
                          day: "2-digit",
                        }).format(new Date(a.starts_at))}
                      </span>
                      <div>
                        <span className={"status " + a.status}>{a.status}</span>
                        <h3>{a.service}</h3>
                        <p>
                          {dateTime(a.starts_at)} · Africa/Cairo
                          <br />
                          {a.provider} · 30 minutes{" "}
                          {tab === "staff" && `· ${a.customer}`}
                        </p>
                        <details>
                          <summary>Appointment details</summary>
                          <p>
                            Reference #{a.id} · UTC: {a.starts_at}
                          </p>
                        </details>
                      </div>
                      {tab !== "staff" &&
                        a.status === "confirmed" &&
                        new Date(a.starts_at) > new Date() && (
                          <div className="actions">
                            <button
                              className="quiet"
                              disabled={busy}
                              onClick={() => {
                                setEditing(a);
                                setService(a.service_id);
                                setProvider(a.provider_id);
                                setDay("");
                                setSlot(null);
                                setConfirmation(false);
                                setTab("book");
                              }}
                            >
                              Reschedule
                            </button>
                            <button
                              className="danger quiet"
                              disabled={busy}
                              onClick={() => setCancelTarget(a)}
                            >
                              Cancel appointment
                            </button>
                          </div>
                        )}
                    </article>
                  ))}
                </div>
              )}
              {total > 5 && (
                <div className="pagination">
                  <button
                    className="quiet"
                    disabled={page === 1 || busy}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {Math.max(1, Math.ceil(total / 5))}
                  </span>
                  <button
                    className="quiet"
                    disabled={page * 5 >= total || busy}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          )}
          {cancelTarget && (
            <dialog
              ref={cancelDialog}
              onCancel={(event) => {
                if (busy) event.preventDefault();
                else setCancelTarget(null);
              }}
              aria-modal="true"
              aria-labelledby="cancel-title"
              className="modal"
            >
              <div>
                <h2 id="cancel-title">Cancel this appointment?</h2>
                <p>
                  {cancelTarget.service} · {dateTime(cancelTarget.starts_at)} ·
                  Africa/Cairo
                </p>
                <p>
                  This releases the time for someone else. You can book again
                  afterward.
                </p>
                <button
                  disabled={busy}
                  onClick={() =>
                    void action(async () => {
                      await api(`/appointments/${cancelTarget.id}/cancel`, {
                        method: "POST",
                      });
                      setCancelTarget(null);
                      setMessage(
                        "Appointment cancelled. The slot is available again.",
                      );
                      setRefresh((r) => r + 1);
                    })
                  }
                >
                  Confirm cancellation
                </button>
                <button
                  className="quiet"
                  ref={keepButton}
                  disabled={busy}
                  onClick={() => setCancelTarget(null)}
                >
                  Keep appointment
                </button>
              </div>
            </dialog>
          )}
        </>
      )}
      <footer>
        <span>SlotDesk · fictional appointments</span>
        <span>QA portfolio lab · Imadeddine Dayeh</span>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
