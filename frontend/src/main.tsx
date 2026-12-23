import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Icon } from "./icons";
import {
  Api,
  Appointment,
  User,
  Service,
  Provider,
  json,
  useLoad,
  Zone,
  Pager,
  dt,
  ErrorBox,
} from "./core";
import { Waitlist } from "./Waitlist";
import { Booking } from "./Booking";
import { Appointments } from "./Appointments";
import { Availability } from "./Availability";
import { Catalog } from "./Catalog";
function App() {
  const [token, setToken] = useState(
      localStorage.getItem("slotdesk-token") || "",
    ),
    [authError, setAuthError] = useState("");
  const api = useCallback<Api>(
    async (path, init) => {
      const response = await fetch("/api" + path, {
        ...init,
        headers: {
          ...(init?.body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...init?.headers,
        },
      });
      if (response.status === 204) return null;
      const body = await response.json();
      if (!response.ok) {
        if (
          response.status === 401 &&
          path !== "/session" &&
          !init?.signal?.aborted &&
          localStorage.getItem("slotdesk-token") === token
        ) {
          localStorage.removeItem("slotdesk-token");
          setToken("");
          setAuthError("Your session expired. Please sign in again.");
        }
        throw Error(body.error?.message || "Could not complete the request");
      }
      return body;
    },
    [token],
  );
  return (
    <main>
      <header>
        <a className="brand" href="/" aria-label="SlotDesk home">
          <span className="brand-mark">
            <Icon name="calendar" />
          </span>
          SlotDesk
        </a>
        <span className="local">
          <span />
          Local demo
        </span>
        {token && (
          <button
            className="quiet signout"
            onClick={async () => {
              try {
                await api("/session", { method: "DELETE" });
              } finally {
                localStorage.removeItem("slotdesk-token");
                setToken("");
              }
            }}
          >
            Sign out
          </button>
        )}
      </header>
      {token ? (
        <Workspace key={token} api={api} />
      ) : (
        <Auth
          api={api}
          error={authError}
          signed={(t) => {
            localStorage.setItem("slotdesk-token", t);
            setAuthError("");
            setToken(t);
          }}
        />
      )}
      <footer>
        SlotDesk · Appointment booking workspace{" "}
        <span>Customers · Providers · Staff</span>
      </footer>
    </main>
  );
}
function Auth({
  api,
  error,
  signed,
}: {
  api: Api;
  error: string;
  signed: (token: string) => void;
}) {
  const [email, setEmail] = useState("a@example.test"),
    [custom, setCustom] = useState(false),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [register, setRegister] = useState(false),
    [name, setName] = useState(""),
    [timezone, setTimezone] = useState(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    ),
    [localError, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="auth-layout">
      <div className="auth-story">
        <span className="eyebrow">A LITTLE MORE TIME FOR WHAT MATTERS</span>
        <h1>
          Good plans start
          <br />
          with a clear calendar.
        </h1>
        <p>
          Book help when you need it. Share the details, choose the right
          session length, and keep everyone in sync.
        </p>
        <div className="story-card">
          <Icon name="calendar" />
          <div>
            <h3>Your time, your time zone.</h3>
            <p>One booking. The right local time for everyone.</p>
          </div>
        </div>
        <div className="story-card">
          <Icon name="person" />
          <div>
            <h3>Three roles. One connected team.</h3>
            <p>
              Customers book. Providers set their hours. Staff keep the business
              running.
            </p>
          </div>
        </div>
      </div>
      <form
        className="auth-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            if (register)
              await api("/register", json({ email, password, name, timezone }));
            const result = await api("/session", json({ email, password }));
            signed(result.token);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span className="eyebrow">WELCOME TO SLOTDESK</span>
        <h2>{register ? "Create your account" : "Welcome back."}</h2>
        <p>
          {register
            ? "Create a customer account to book and manage appointments."
            : "Choose a demo role or use your own account."}
        </p>
        {!register && (
          <label>
            Email
            <select
              aria-label="Email"
              value={custom ? "custom" : email}
              onChange={(e) => {
                setCustom(e.target.value === "custom");
                setEmail(e.target.value === "custom" ? "" : e.target.value);
              }}
            >
              {["a", "b", "staff", "maya", "omar", "lina"].map((a) => (
                <option key={a} value={a + "@example.test"}>
                  {a === "a"
                    ? "Customer A"
                    : a === "b"
                      ? "Customer B"
                      : a === "staff"
                        ? "Staff"
                        : a[0].toUpperCase() + a.slice(1) + " · Provider"}{" "}
                  · {a}@example.test
                </option>
              ))}
              <option value="custom">Use another email</option>
            </select>
          </label>
        )}
        {(register || custom) && (
          <label>
            {register ? "Email" : "Account email"}
            <input
              type="email"
              required
              maxLength={120}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {register && (
          <>
            <label>
              Your name
              <input
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Time zone
              <input
                required
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
              <small>
                Use your IANA zone, for example Europe/London or Asia/Tokyo. You
                can change it later.
              </small>
            </label>
          </>
        )}
        <label htmlFor="password">Password</label>
        <div className="password-field">
          <input
            id="password"
            type={show ? "text" : "password"}
            required
            minLength={register ? 10 : 1}
            autoComplete={register ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow(!show)}
          >
            <Icon name={show ? "eyeOff" : "eye"} />
          </button>
        </div>
        <ErrorBox error={localError || error} />
        <button className="sign-in" disabled={busy}>
          {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
          <Icon name="arrow" />
        </button>
        <button
          className="quiet"
          type="button"
          onClick={() => {
            setRegister(!register);
            setCustom(false);
            setEmail(register ? "a@example.test" : "");
            setError("");
          }}
        >
          {register ? "Back to sign in" : "Create a customer account"}
        </button>
        {!register && (
          <details className="login-help">
            <summary>Where do I find the demo password?</summary>
            <p>
              Open the project’s <code>.env</code> file and copy the value after{" "}
              <code>DEMO_PASSWORD=</code>. The six demo accounts share it. New
              customer accounts use the password you choose.
            </p>
          </details>
        )}
      </form>
    </section>
  );
}
function Workspace({ api }: { api: Api }) {
  const [tick, setTick] = useState(0),
    [recent, setRecent] = useState(0),
    [tab, setTab] = useState(""),
    [editing, setEditing] = useState<Appointment | null>(null),
    [message, setMessage] = useState("");
  const me = useLoad<User | null>(api, "/me", null, tick),
    services = useLoad<Service[]>(api, "/services", [], tick),
    providers = useLoad<Provider[]>(
      api,
      me.data?.role === "staff" ? "/providers?manage=true" : "/providers",
      [],
      tick,
    ),
    zones = useLoad<string[]>(api, "/timezones", []);
  const u = me.data;
  if (
    !u ||
    (services.loading && !services.data.length) ||
    (providers.loading && !providers.data.length)
  )
    return (
      <section className="panel">
        <p role="status">Loading your workspace…</p>
        <ErrorBox error={me.error || services.error || providers.error} />
      </section>
    );
  const current = tab || (u.role === "customer" ? "book" : "appointments"),
    operator = u.role !== "customer";
  const navigate = (t: string) => {
    setRecent(0);
    setTab(t);
    setEditing(null);
    setMessage("");
  };
  const completed = (m: string) => {
    setMessage(m);
    setTick((x) => x + 1);
  };
  const names: Record<string, string> = {
    waitlist: "Your next opening.",
    book: editing ? "Let’s find a better time." : "Book your next appointment.",
    appointments:
      u.role === "staff" ? "Your team’s schedule." : "Your appointments.",
    availability: "Make room for good work.",
    catalog: "Your services and people.",
    account: "Make yourself at home.",
    notifications: "You’re in the loop.",
  };
  return (
    <>
      <div className="hero">
        <div>
          <span className="eyebrow">
            {u.role.toUpperCase()} WORKSPACE{" "}
            <span className="breadcrumb-divider">/</span> {u.name}
          </span>
          <h1>{names[current]}</h1>
          <p>
            All times are shown in <strong>{u.timezone}</strong>. Change your
            display time zone in Account.
          </p>
        </div>
        <div className="duration-note">
          <Icon name="clock" />
          <span>
            <strong>Time that fits real life</strong>
            <small>Flexible sessions · Clear responsibilities</small>
          </span>
        </div>
      </div>
      <nav aria-label="Main navigation">
        {[
          ...(u.role === "customer"
            ? [
                ["book", "Book an appointment"],
                ["appointments", "My appointments"],
                ["waitlist", "Waitlist & offers"],
              ]
            : [
                [
                  "appointments",
                  u.role === "staff" ? "Staff schedule" : "My schedule",
                ],
                ["availability", "Availability"],
                ...(u.role === "staff"
                  ? [
                      ["book", "Book for a customer"],
                      ["catalog", "Services & providers"],
                    ]
                  : []),
              ]),
          ["notifications", "Updates"],
          ["account", "Account"],
        ].map(([id, label]) => (
          <button
            key={id}
            aria-current={current === id ? "page" : undefined}
            className={current === id ? "active" : ""}
            onClick={() => navigate(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {message && (
        <div className="success" role="status" aria-label="Appointment update">
          {message}
        </div>
      )}
      {current === "book" && (
        <Booking
          key={editing?.id || "new"}
          api={api}
          user={u}
          services={services.data}
          providers={providers.data}
          editing={editing}
          done={(a) => {
            setRecent(a.id);
            completed(
              `Appointment #${a.id} ${editing ? "rescheduled" : "confirmed"}.`,
            );
            setEditing(null);
            setTab("appointments");
          }}
        />
      )}
      {current === "waitlist" && u.role === "customer" && (
        <Waitlist
          api={api}
          user={u}
          services={services.data}
          providers={providers.data}
        />
      )}
      {current === "appointments" && (
        <Appointments
          focusId={recent}
          api={api}
          user={u}
          providers={providers.data}
          tick={tick}
          done={completed}
          edit={(a) => {
            setEditing(a);
            setMessage("");
            setTab("book");
          }}
        />
      )}
      {current === "availability" && operator && (
        <Availability
          api={api}
          user={u}
          providers={providers.data}
          zones={zones.data}
          changed={completed}
        />
      )}{" "}
      {current === "catalog" && u.role === "staff" && (
        <Catalog api={api} zones={zones.data} changed={completed} />
      )}{" "}
      {current === "account" && (
        <Account api={api} user={u} zones={zones.data} changed={completed} />
      )}{" "}
      {current === "notifications" && (
        <Updates api={api} user={u} tick={tick} />
      )}
    </>
  );
}
function Account({
  api,
  user,
  zones,
  changed,
}: {
  api: Api;
  user: User;
  zones: string[];
  changed: (m: string) => void;
}) {
  const [name, setName] = useState(user.name),
    [tz, setTz] = useState(user.timezone),
    [old, setOld] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="two-panels">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          void save(async () => {
            await api("/me", json({ name, timezone: tz }, "PATCH"));
            changed(
              "Profile saved. Your booking times are shown in your chosen time zone.",
            );
          });
        }}
      >
        <span className="eyebrow">YOUR PROFILE</span>
        <h2>Local time, wherever you are.</h2>
        <p>
          {user.email} · {user.role}
        </p>
        <label>
          Name
          <input
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <Zone value={tz} set={setTz} zones={zones} />
        <p>
          Changing your display time zone never moves an appointment. Providers
          set their working time zone separately in Availability.
        </p>
        <button disabled={busy}>Save profile</button>
      </form>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          void save(async () => {
            await api(
              "/me/password",
              json({ current_password: old, new_password: password }),
            );
            localStorage.removeItem("slotdesk-token");
            location.reload();
          });
        }}
      >
        <span className="eyebrow">ACCOUNT SECURITY</span>
        <h2>Change your password.</h2>
        <p>
          Saving signs out every session for this account. Sign in again with
          the new password.
        </p>
        <label>
          Current password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={old}
            onChange={(e) => setOld(e.target.value)}
          />
        </label>
        <label>
          New password
          <input
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button disabled={busy}>Change password & sign out</button>
      </form>
      <ErrorBox error={error} />
    </div>
  );
}
function Updates({ api, user, tick }: { api: Api; user: User; tick: number }) {
  const [page, setPage] = useState(1),
    [refresh, setRefresh] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const q = useLoad<{
    items: {
      id: number;
      appointment_id: number;
      message: string;
      created_at: string;
      read_at: string | null;
    }[];
    total: number;
    unread: number;
  }>(
    api,
    "/notifications?page=" + page,
    { items: [], total: 0, unread: 0 },
    tick + refresh,
  );
  return (
    <section className="panel">
      <div className="panel-top">
        <div>
          <span className="eyebrow">IN-APP UPDATES</span>
          <h2>{q.data.unread} unread updates</h2>
        </div>
        <button
          className="quiet"
          disabled={busy || !q.data.unread}
          onClick={async () => {
            setBusy(true);
            try {
              await api("/notifications/read", { method: "POST" });
              setRefresh((x) => x + 1);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          Mark all as read
        </button>
      </div>
      <p>
        Booking changes relevant to your role. Up to 10 per page. No email is
        sent.
      </p>
      <ErrorBox error={q.error || error} />
      {q.loading ? (
        <p role="status">Loading updates…</p>
      ) : q.data.items.length ? (
        q.data.items.map((n) => (
          <div
            className={"update-row " + (!n.read_at ? "unread" : "")}
            key={n.id}
          >
            <strong>Appointment #{n.appointment_id}</strong>
            <p>{n.message}</p>
            <small>
              {dt(n.created_at, user.timezone)} ·{" "}
              {n.read_at ? "Read" : "Unread"}
            </small>
          </div>
        ))
      ) : (
        <p>No updates yet. Booking changes will appear here.</p>
      )}
      <Pager page={page} total={q.data.total} size={10} set={setPage} />
    </section>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
