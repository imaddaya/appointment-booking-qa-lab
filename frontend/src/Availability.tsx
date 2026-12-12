import { useEffect, useState } from "react";
import {
  Api,
  Provider,
  User,
  json,
  useLoad,
  Zone,
  Pager,
  ErrorBox,
  today,
  shiftDay,
} from "./core";
type Window = { start: number; end: number };
type Schedule = {
  provider_id: number;
  version: number;
  timezone: string;
  buffer_minutes: number;
  days: { weekday: number; windows: Window[] }[];
  exceptions: { id: number; day: string; windows: Window[]; note: string }[];
};
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const minutes = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
function Windows({
  value,
  set,
  disabled = false,
}: {
  value: Window[];
  set: (w: Window[]) => void;
  disabled?: boolean;
}) {
  return (
    <div className="windows">
      {value.length ? (
        value.map((w, i) => (
          <div className="window" key={i}>
            <select
              aria-label={`Start time ${i + 1}`}
              value={w.start}
              disabled={disabled}
              onChange={(e) =>
                set(
                  value.map((x, n) =>
                    n === i ? { ...x, start: +e.target.value } : x,
                  ),
                )
              }
            >
              {Array.from({ length: 96 }, (_, n) => n * 15).map((n) => (
                <option value={n} key={n}>
                  {minutes(n)}
                </option>
              ))}
            </select>
            <span>to</span>
            <select
              aria-label={`End time ${i + 1}`}
              value={w.end}
              disabled={disabled}
              onChange={(e) =>
                set(
                  value.map((x, n) =>
                    n === i ? { ...x, end: +e.target.value } : x,
                  ),
                )
              }
            >
              {Array.from({ length: 96 }, (_, n) => (n + 1) * 15).map((n) => (
                <option value={n} key={n}>
                  {minutes(n)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="quiet danger"
              disabled={disabled}
              aria-label={`Remove window ${i + 1}`}
              onClick={() => set(value.filter((_, n) => n !== i))}
            >
              Remove
            </button>
          </div>
        ))
      ) : (
        <span className="closed-label">Closed / not available</span>
      )}
      <button
        type="button"
        className="quiet small-button"
        disabled={disabled || value.length >= 4}
        onClick={() =>
          set([
            ...value,
            {
              start: Math.min(1380, value.at(-1)?.end || 540),
              end: Math.min(1440, (value.at(-1)?.end || 540) + 60),
            },
          ])
        }
      >
        Add time window
      </button>
    </div>
  );
}
export function Availability({
  api,
  user,
  providers,
  zones,
  changed,
}: {
  api: Api;
  user: User;
  providers: Provider[];
  zones: string[];
  changed: (m: string) => void;
}) {
  const [provider, setProvider] = useState(
      user.provider_id || providers[0]?.id || 0,
    ),
    [refresh, setRefresh] = useState(0),
    [draft, setDraft] = useState<Schedule | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [custom, setCustom] = useState(false),
    [windows, setWindows] = useState<Window[]>([{ start: 600, end: 720 }]),
    [note, setNote] = useState(""),
    [page, setPage] = useState(1),
    [dirty, setDirty] = useState(false);
  const q = useLoad<Schedule | null>(
    api,
    provider ? `/providers/${provider}/availability` : "",
    null,
    refresh,
  );
  useEffect(() => {
    if (q.data) {
      setDraft(q.data);
      setDirty(false);
      setPage(1);
    }
  }, [q.data]);
  const update = (next: Schedule) => {
    setDraft(next);
    setDirty(true);
  };
  async function save(
    path: string,
    body: unknown,
    method: string,
    message: string,
  ) {
    setBusy(true);
    setError("");
    try {
      const data = await api(
        `/providers/${provider}/` + path,
        json(body, method),
      );
      setDraft(data);
      setDirty(false);
      setRefresh((x) => x + 1);
      changed(message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="availability-workspace">
      {user.role === "staff" && (
        <label className="provider-picker">
          Manage provider
          <select
            value={provider}
            disabled={busy || dirty}
            onChange={(e) => {
              setProvider(+e.target.value);
              setDraft(null);
              setError("");
              setPage(1);
            }}
          >
            {providers.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="info-note">
        <strong>Your hours are a promise of availability.</strong>
        <p>
          Set your working time zone and repeat weekly hours. Add separate
          windows for a lunch break, and date exceptions for holidays or special
          hours. Existing confirmed appointments must be moved or cancelled
          before you close their times.
        </p>
      </div>
      <ErrorBox error={error || q.error} />
      {q.loading && !draft ? (
        <p role="status">Loading working hours…</p>
      ) : draft && draft.provider_id === provider ? (
        <div className="two-panels">
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              void save(
                "availability",
                {
                  version: draft.version,
                  timezone: draft.timezone,
                  buffer_minutes: draft.buffer_minutes,
                  days: draft.days,
                },
                "PUT",
                "Working hours saved. Customers now see these available times.",
              );
            }}
          >
            <div className="panel-top">
              <div>
                <span className="eyebrow">WEEKLY AVAILABILITY</span>
                <h2>Your working week.</h2>
              </div>
              <span className="tag">Version {draft.version}</span>
            </div>
            <Zone
              label="Working time zone"
              disabled={busy || q.loading}
              zones={zones}
              value={draft.timezone}
              set={(v) => update({ ...draft, timezone: v })}
            />
            <label>
              Break after each appointment
              <select
                value={draft.buffer_minutes}
                disabled={busy}
                onChange={(e) =>
                  update({ ...draft, buffer_minutes: +e.target.value })
                }
              >
                {[0, 15, 30, 45, 60].map((n) => (
                  <option value={n} key={n}>
                    {n === 0 ? "No buffer" : n + " minutes"}
                  </option>
                ))}
              </select>
              <small>
                Customers cannot book through this buffer. It may extend beyond
                your working window after the last session.
              </small>
            </label>
            {draft.days.map((d, i) => (
              <fieldset className="day-editor" key={d.weekday} disabled={busy}>
                <legend>{weekdays[d.weekday]}</legend>
                <Windows
                  value={d.windows}
                  disabled={busy}
                  set={(w) =>
                    update({
                      ...draft,
                      days: draft.days.map((x, n) =>
                        n === i ? { ...x, windows: w } : x,
                      ),
                    })
                  }
                />
              </fieldset>
            ))}
            <p>
              Up to 4 windows per day, with 15-minute boundaries. Empty days are
              closed. Appointments must fit entirely inside a window.
            </p>
            <div className="actions">
              <button disabled={busy || q.loading || !dirty}>
                Save working hours
              </button>
              <button
                className="quiet"
                type="button"
                disabled={busy || q.loading}
                onClick={() => {
                  setError("");
                  setRefresh((x) => x + 1);
                }}
              >
                Reload saved hours
              </button>
            </div>
            {dirty && (
              <small>
                Unsaved changes. Reload discards these edits; saving checks that
                no existing appointment is stranded.
              </small>
            )}
          </form>
          <section className="panel">
            <span className="eyebrow">HOLIDAYS & ONE-OFF CHANGES</span>
            <h2>A different kind of day.</h2>
            <p>
              Date exceptions replace your weekly hours for those dates in{" "}
              <strong>{draft.timezone}</strong>. Save weekly changes first. One
              request can cover up to 31 dates, within the next 90 days.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await save(
                    "exceptions",
                    {
                      version: draft.version,
                      from_date: from,
                      to_date: to,
                      windows: custom ? windows : [],
                      note,
                    },
                    "POST",
                    "Date exceptions saved. Availability has been updated.",
                  )
                ) {
                  setFrom("");
                  setTo("");
                  setNote("");
                }
              }}
            >
              <fieldset
                className="plain-fieldset"
                disabled={busy || dirty || q.loading}
              >
                <div className="fields">
                  <label>
                    From date
                    <input
                      required
                      type="date"
                      min={today(draft.timezone)}
                      max={shiftDay(today(draft.timezone), 90)}
                      value={from}
                      onChange={(e) => {
                        setFrom(e.target.value);
                        if (!to || to < e.target.value) setTo(e.target.value);
                      }}
                    />
                  </label>
                  <label>
                    Through date
                    <input
                      required
                      type="date"
                      min={from || today(draft.timezone)}
                      max={
                        from
                          ? shiftDay(from, 30)
                          : shiftDay(today(draft.timezone), 90)
                      }
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  Availability on these dates
                  <select
                    value={custom ? "custom" : "closed"}
                    onChange={(e) => setCustom(e.target.value === "custom")}
                  >
                    <option value="closed">Closed / time off</option>
                    <option value="custom">Custom working hours</option>
                  </select>
                </label>
                {custom && <Windows value={windows} set={setWindows} />}
                <label>
                  Reason / note (optional)
                  <input
                    maxLength={300}
                    placeholder="Holiday, conference, extended opening…"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <button
                  disabled={
                    !from ||
                    !to ||
                    busy ||
                    dirty ||
                    q.loading ||
                    (custom && !windows.length)
                  }
                >
                  Save date exception
                </button>
              </fieldset>
            </form>
            <h3 className="section-gap">Upcoming date exceptions</h3>
            {draft.exceptions.slice((page - 1) * 10, page * 10).map((x) => (
              <div className="exception-row" key={x.id}>
                <div>
                  <strong>{x.day}</strong>
                  <p>
                    {x.windows.length
                      ? x.windows
                          .map((w) => minutes(w.start) + "–" + minutes(w.end))
                          .join(", ")
                      : "Closed"}
                    {x.note ? " · " + x.note : ""}
                  </p>
                </div>
                <button
                  className="quiet danger"
                  disabled={busy || dirty || q.loading}
                  onClick={() =>
                    void save(
                      `exceptions/${x.id}`,
                      { version: draft.version },
                      "DELETE",
                      "Date exception removed. Weekly hours apply again.",
                    )
                  }
                >
                  Remove exception
                </button>
              </div>
            ))}
            {!draft.exceptions.length && (
              <p>No upcoming exceptions. Your weekly schedule applies.</p>
            )}
            <Pager
              page={page}
              total={draft.exceptions.length}
              size={10}
              set={setPage}
            />
          </section>
        </div>
      ) : (
        <p>No provider profile is available.</p>
      )}
    </div>
  );
}
