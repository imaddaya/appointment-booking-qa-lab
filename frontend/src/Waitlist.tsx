import { useState } from "react";

import {
  Api,
  Provider,
  Service,
  User,
  dt,
  json,
  useLoad,
  ErrorBox,
} from "./core";

type Entry = {
  id: number;
  service: string;
  provider: string;
  starts_at: string;
  duration_minutes: number;
  status: string;
  offered_until: string | null;
};

type FullSlot = {
  slot_id: number;
  starts_at: string;
  duration_minutes: number;
};

export function Waitlist({
  api,
  user,
  services,
  providers,
}: {
  api: Api;
  user: User;
  services: Service[];
  providers: Provider[];
}) {
  const [service, setService] = useState(services[0]?.id || 0);

  const choices = providers.filter(
    (p) => p.active && p.service_ids.includes(service),
  );

  const [provider, setProvider] = useState(0);

  const selectedProvider = choices.some((p) => p.id === provider)
    ? provider
    : choices[0]?.id || 0;

  const [tick, setTick] = useState(0),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");

  const rows = useLoad<Entry[]>(api, "/waitlist", [], tick);

  const slots = useLoad<FullSlot[]>(
    api,
    selectedProvider
      ? `/waitlist/slots?provider_id=${selectedProvider}&service_id=${service}`
      : "",
    [],
    tick,
  );

  async function act(path: string, body?: unknown) {
    setBusy(true);
    setMessage("");

    try {
      await api(path, json(body || {}));
      setTick((x) => x + 1);
      setMessage(
        path.endsWith("accept")
          ? "Offer accepted. Your appointment is in My appointments."
          : "Waitlist updated.",
      );
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Waitlist & offers</h2>

      <p>
        Choose a reserved time to join its queue. When it becomes free, the
        earliest eligible customer gets a 30-minute in-app offer. Refresh to
        check; no email is sent. Offers close 60 minutes before the session.
      </p>

      <div className="actions">
        <label>
          Service
          <select
            value={service}
            onChange={(e) => setService(Number(e.target.value))}
          >
            {services
              .filter((s) => s.active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>

        <label>
          Provider
          <select
            aria-label="Waitlist provider"
            value={selectedProvider}
            onChange={(e) => setProvider(Number(e.target.value))}
          >
            {choices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <button onClick={() => setTick((x) => x + 1)} disabled={busy}>
          Refresh offers
        </button>
      </div>

      <ErrorBox error={rows.error || slots.error} />
      <p role="status">{message}</p>

      <h3>Reserved times</h3>

      {slots.loading ? (
        <p>Loading times…</p>
      ) : slots.data.length === 0 ? (
        <p>
          No reserved times for this service and provider. Use Book an
          appointment to view available times.
        </p>
      ) : (
        <ul>
          {slots.data.map((slot) => (
            <li key={slot.slot_id}>
              {dt(slot.starts_at, user.timezone)} · {slot.duration_minutes} min{" "}
              <button
                disabled={
                  busy ||
                  rows.data.some(
                    (r) =>
                      r.starts_at === slot.starts_at &&
                      ["waiting", "offered"].includes(r.status),
                  )
                }
                onClick={() =>
                  void act("/waitlist", {
                    slot_id: slot.slot_id,
                    service_id: service,
                    duration_minutes: slot.duration_minutes,
                  })
                }
              >
                Join waitlist
              </button>
            </li>
          ))}
        </ul>
      )}

      <h3>Your queue entries</h3>

      {rows.data.length === 0 ? (
        <p>You have no waitlist entries.</p>
      ) : (
        rows.data.map((row) => (
          <article className="panel" key={row.id}>
            <h4>
              {row.service} · {row.provider}
            </h4>
            <p>
              {dt(row.starts_at, user.timezone)} · {row.duration_minutes} min ·{" "}
              <strong>{row.status}</strong>
            </p>

            {row.status === "offered" && (
              <>
                <p>Offer expires {dt(row.offered_until!, user.timezone)}</p>
                <button
                  disabled={busy}
                  onClick={() => void act(`/waitlist/${row.id}/accept`)}
                >
                  Accept offer
                </button>
              </>
            )}

            {["waiting", "offered"].includes(row.status) && (
              <button
                className="quiet"
                disabled={busy}
                onClick={() => void act(`/waitlist/${row.id}/cancel`)}
              >
                {row.status === "offered" ? "Decline offer" : "Leave waitlist"}
              </button>
            )}
          </article>
        ))
      )}
    </section>
  );
}
