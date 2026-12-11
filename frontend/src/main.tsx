import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Icon } from "./icons";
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
const cairoDate = (value: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
function App() {
  const [token, setToken] = useState(
      localStorage.getItem("slotdesk-token") || "",
    ),
    [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("a@example.test"),
    [password, setPassword] = useState(""),
    [showPassword, setShowPassword] = useState(false),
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
  const summaryPanel = useRef<HTMLElement>(null);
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
    setSlot(null);
  }
  function shiftDay(amount: number) {
    const next = new Date((day || cairoDate(new Date())) + "T12:00:00Z");
    next.setUTCDate(next.getUTCDate() + amount);
    setDay(next.toISOString().slice(0, 10));
    setSlot(null);
    setConfirmation(false);
  }
  const chosen = slots.find((s) => s.id === slot),
    chosenService = services.find((s) => s.id === service),
    chosenProvider = providers.find((p) => p.id === provider),
    visibleSlots = slots.filter((s) => !day || s.date === day),
    hasFilters =
      status !== "all" ||
      (tab === "staff" ? !!staffProvider || !!staffDay : period !== "upcoming");
  return (
    <main id="top" className={user ? "app-shell" : "auth-shell"}>
      <header>
        <a className="brand" href="#top">
          <span className="brand-mark">
            <Icon name="calendar" />
          </span>
          SlotDesk
        </a>
        <span className="local">
          <span /> Demo workspace
        </span>
        {user && (
          <div className="account">
            <span className="avatar" aria-hidden="true">
              {user.name
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)}
            </span>
            <span className="account-name">
              {user.name}
              <small>
                {user.role === "staff"
                  ? "Staff workspace"
                  : "Personal workspace"}
              </small>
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
                  setShowPassword(false);
                  setPeriod("upcoming");
                  setStatus("all");
                  setStaffProvider("");
                  setStaffDay("");
                  setPage(1);
                  setDay("");
                  setSlot(null);
                  setEditing(null);
                  setConfirmation(false);
                  setItems([]);
                  setSlots([]);
                  setTotal(0);
                  setService(1);
                  setProvider(1);
                })
              }
            >
              <Icon name="logout" />
              Sign out
            </button>
          </div>
        )}
      </header>
      {!user ? (
        <section className="login">
          <div className="login-story">
            <span className="eyebrow">A LITTLE TIME, WELL BOOKED</span>
            <h1>
              Your appointments.
              <br />
              <em>A little simpler.</em>
            </h1>
            <p>
              Find a time that works, keep track of your plans, and make changes
              when life happens.
            </p>
            <div className="principles">
              <div>
                <Icon name="calendar" />
                <span>
                  <strong>Book with confidence</strong>
                  <small>Choose your service, provider and time.</small>
                </span>
              </div>
              <div>
                <Icon name="refresh" />
                <span>
                  <strong>Plans change. That’s fine.</strong>
                  <small>Reschedule or cancel in a few clicks.</small>
                </span>
              </div>
              <div>
                <Icon name="list" />
                <span>
                  <strong>Everything in one place</strong>
                  <small>Your appointments, always easy to find.</small>
                </span>
              </div>
            </div>
            <div className="demo-note">
              <span /> A local demo with fictional services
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
            <span className="eyebrow">LET’S GET YOU STARTED</span>
            <h2>Sign in to your workspace</h2>
            <p>Choose a demo account and enter your local password.</p>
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
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                aria-label="Password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword(!showPassword)}
              >
                <Icon name={showPassword ? "eyeOff" : "eye"} />
              </button>
            </div>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="sign-in" disabled={busy || loading}>
              {busy ? "Signing in…" : "Sign in"}
              <Icon name="arrow" />
            </button>
            <details className="login-help">
              <summary>Where do I find the password?</summary>
              <p>
                Open the <code>.env</code> file in your project folder. Copy the
                value after <code>DEMO_PASSWORD=</code> and paste it above. All
                three demo accounts use that password.
              </p>
            </details>
            <p className="auth-footnote">
              <Icon name="person" /> Customer A, Customer B or Staff — pick a
              view to explore.
            </p>
          </form>
        </section>
      ) : (
        <>
          <div className="hero">
            <div>
              <span className="eyebrow">
                {user.role === "staff" ? "TEAM WORKSPACE" : "YOUR WORKSPACE"}{" "}
                <span className="breadcrumb-divider">/</span> APPOINTMENTS
              </span>
              <h1>
                {tab === "book"
                  ? editing
                    ? "Let’s find a better time."
                    : "Book your next appointment."
                  : tab === "staff"
                    ? "Your team’s schedule."
                    : "Your appointments."}
              </h1>
              <p>
                {tab === "book"
                  ? "Choose a service and a time that works for you. "
                  : "Keep your plans organised, one appointment at a time. "}
                All times are shown in <strong>Africa/Cairo</strong>.
              </p>
            </div>
            <div className="duration-note">
              <Icon name="clock" />
              <span>
                <strong>30-minute sessions</strong>
                <small>Simple plans. Clear timings.</small>
              </span>
            </div>
          </div>
          <nav aria-label="Main navigation">
            {user.role === "customer" ? (
              <>
                <button
                  className={tab === "book" ? "active" : ""}
                  aria-current={tab === "book" ? "page" : undefined}
                  onClick={() => navigate("book")}
                >
                  <Icon name="calendar" />
                  Book an appointment
                </button>
                <button
                  className={tab === "mine" ? "active" : ""}
                  aria-current={tab === "mine" ? "page" : undefined}
                  onClick={() => navigate("mine")}
                >
                  <Icon name="list" />
                  My appointments
                </button>
              </>
            ) : (
              <button
                className="active"
                aria-current="page"
                onClick={() => navigate("staff")}
              >
                <Icon name="list" />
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
                <Icon name="refresh" />{" "}
                {tab === "book"
                  ? "Refresh availability"
                  : "Refresh appointments"}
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
              <section
                className="booking-panel"
                aria-label="Appointment selection"
              >
                <div className="section-title">
                  <span className="section-icon">
                    <Icon name="calendar" />
                  </span>
                  <div>
                    <span className="eyebrow">STEP 01 · THE DETAILS</span>
                    <h2>
                      {editing
                        ? "Reschedule appointment"
                        : "Choose your service"}
                    </h2>
                  </div>
                </div>
                <p className="service-description">
                  {chosenService?.description ||
                    "Select a service and a provider to see available times."}
                </p>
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
                  <div className="date-field">
                    <label htmlFor="booking-date">Date</label>
                    <div className="date-controls">
                      <button
                        className="quiet icon-button"
                        aria-label="Previous date"
                        disabled={!day || day <= cairoDate(new Date())}
                        onClick={() => shiftDay(-1)}
                      >
                        <Icon name="chevronLeft" />
                      </button>
                      <input
                        id="booking-date"
                        aria-label="Date"
                        type="date"
                        required
                        value={day}
                        onChange={(e) => {
                          setDay(e.target.value);
                          setSlot(null);
                          setConfirmation(false);
                        }}
                      />
                      <button
                        className="quiet icon-button"
                        aria-label="Next date"
                        onClick={() => shiftDay(1)}
                      >
                        <Icon name="chevronRight" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="availability-heading">
                  <div>
                    <span className="eyebrow">STEP 02 · PICK A TIME</span>
                    <h3>Available times</h3>
                  </div>
                  <span className="availability-count">
                    {loading ? "Updating…" : `${visibleSlots.length} available`}
                  </span>
                </div>
                {loading ? (
                  <p role="status">Loading availability…</p>
                ) : visibleSlots.length ? (
                  <div className="slots">
                    {visibleSlots.map((s) => (
                      <button
                        key={s.id}
                        className={slot === s.id ? "selected" : ""}
                        aria-pressed={slot === s.id}
                        onClick={() => {
                          setSlot(s.id);
                          setConfirmation(false);
                          if (window.matchMedia("(max-width: 760px)").matches) {
                            summaryPanel.current?.scrollIntoView({
                              behavior: window.matchMedia(
                                "(prefers-reduced-motion: reduce)",
                              ).matches
                                ? "auto"
                                : "smooth",
                              block: "start",
                            });
                          }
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
                <p className="slot-hint">
                  <Icon name="clock" /> Each session lasts 30 minutes ·
                  Africa/Cairo
                </p>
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
              <aside
                className="summary"
                ref={summaryPanel}
                aria-label="Your appointment summary"
              >
                <div className="summary-heading">
                  <span className="eyebrow">STEP 03 · REVIEW & BOOK</span>
                  <h2>Your appointment</h2>
                  <span className="reservation-note">
                    <span />{" "}
                    {confirmation ? "Ready to confirm" : "Not reserved yet"}
                  </span>
                </div>
                <div className="summary-body">
                  <dl>
                    <dt>Service</dt>
                    <dd>{chosenService?.name || "Choose a service"}</dd>
                    <dt>Provider</dt>
                    <dd>{chosenProvider?.name || "Choose a provider"}</dd>
                    <dt>Date & time</dt>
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
                      : chosen
                        ? "Your time is selected. Review the details before confirming."
                        : "Select an available time to continue."}
                  </p>
                  {!confirmation ? (
                    <button
                      disabled={!chosen || busy || loading}
                      onClick={() => setConfirmation(true)}
                    >
                      Review appointment
                      <Icon name="arrow" />
                    </button>
                  ) : (
                    <div>
                      <p>
                        <strong>Ready to confirm?</strong> Your selection is
                        shown above.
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
                  <div className="summary-footnote">
                    <Icon name="check" /> You can reschedule or cancel later.
                  </div>
                </div>
              </aside>
            </div>
          ) : (
            <section className="list-panel">
              <div className="section-title">
                <span className="section-icon">
                  <Icon name="list" />
                </span>
                <div>
                  <span className="eyebrow">
                    {tab === "staff"
                      ? "THE BIG PICTURE"
                      : "YOUR SAVED BOOKINGS"}
                  </span>
                  <h2>
                    {tab === "staff" ? "Staff schedule" : "My appointments"}
                  </h2>
                </div>
                <span className="count">{total} matching appointments</span>
              </div>
              <p className="list-description">
                {tab === "staff"
                  ? "Filter the schedule by provider, date or status."
                  : "View your bookings or make a change. Most recently booked first."}{" "}
                Up to 5 appointments per page.
              </p>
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
                {hasFilters && (
                  <button
                    className="quiet clear-filters"
                    onClick={() => {
                      setPeriod("upcoming");
                      setStatus("all");
                      setStaffProvider("");
                      setStaffDay("");
                      setPage(1);
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
              {loading ? (
                <p role="status">Loading appointments…</p>
              ) : !items.length ? (
                <div className="empty">
                  <span className="empty-icon">
                    <Icon name="calendar" />
                  </span>
                  <p>No appointments match these filters.</p>
                  <small>
                    {hasFilters
                      ? "Try clearing your filters to see more appointments."
                      : "When you make a booking, you’ll find it here."}
                  </small>
                  {user.role === "customer" && !hasFilters && (
                    <button className="quiet" onClick={() => navigate("book")}>
                      Find a time <Icon name="arrow" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="appointments">
                  {items.map((a) => (
                    <article key={a.id} data-testid={`appointment-${a.id}`}>
                      <span className="appointment-icon" aria-hidden="true">
                        <small>
                          {new Intl.DateTimeFormat("en-GB", {
                            timeZone: "Africa/Cairo",
                            month: "short",
                          }).format(new Date(a.starts_at))}
                        </small>
                        {new Intl.DateTimeFormat("en-GB", {
                          timeZone: "Africa/Cairo",
                          day: "2-digit",
                        }).format(new Date(a.starts_at))}
                      </span>
                      <div className="appointment-content">
                        <div className="appointment-title">
                          <h3>{a.service}</h3>
                          <span className="reference">#{a.id}</span>
                          <span className={"status " + a.status}>
                            {a.status}
                          </span>
                        </div>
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
