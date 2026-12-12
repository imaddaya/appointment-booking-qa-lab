import { useEffect, useState } from "react";
export type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  timezone: string;
  provider_id: number | null;
};
export type Service = {
  id: number;
  name: string;
  description: string;
  allowed_durations: number[];
  default_duration: number;
  active: boolean;
  delivery_mode: string;
  location: string;
  instructions: string;
};
export type Provider = {
  id: number;
  name: string;
  service_ids: number[];
  timezone: string;
  active: boolean;
  buffer_minutes: number;
  availability_configured: boolean;
  email?: string;
};
export type Slot = {
  id: number;
  starts_at: string;
  ends_at: string;
  date: string;
};
export type Appointment = {
  id: number;
  customer_id: number;
  customer: string;
  customer_email: string;
  service_id: number;
  service: string;
  provider_id: number;
  provider: string;
  slot_id: number;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  status: string;
  description: string;
  delivery_mode: string;
  location: string;
  joining_instructions: string;
  meeting_url: string;
  cancel_reason: string;
  customer_hidden: boolean;
  can_reschedule: boolean;
  can_cancel: boolean;
  can_remove: boolean;
  can_edit_description: boolean;
  can_set_outcome: boolean;
  can_set_joining: boolean;
};
export type Api = (path: string, init?: RequestInit) => Promise<any>;
export const json = (body: unknown, method = "POST"): RequestInit => ({
  method,
  body: JSON.stringify(body),
});
export const dt = (v: string, tz: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(v));
export const time = (v: string, tz: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(v));
export const today = (tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const shiftDay = (day: string, n: number) => {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export function useLoad<T>(api: Api, path: string, initial: T, tick = 0) {
  const [data, setData] = useState<T>(initial),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    const c = new AbortController();
    setLoading(true);
    setError("");
    api(path, { signal: c.signal })
      .then((d) => {
        if (!c.signal.aborted) setData(d);
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [api, path, tick]);
  return { data, loading, error };
}
export function Pager({
  page,
  total,
  size = 5,
  set,
}: {
  page: number;
  total: number;
  size?: number;
  set: (p: number) => void;
}) {
  return (
    <div className="pagination">
      <span>
        Page {page} of {Math.max(1, Math.ceil(total / size))} · {total} total
      </span>
      <div className="actions">
        <button
          className="quiet"
          disabled={page <= 1}
          onClick={() => set(page - 1)}
        >
          Previous
        </button>
        <button
          className="quiet"
          disabled={page * size >= total}
          onClick={() => set(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
export function Zone({
  value,
  set,
  zones,
  label = "Time zone",
  disabled = false,
}: {
  value: string;
  set: (v: string) => void;
  zones: string[];
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {[...new Set([value, ...zones])].sort().map((z) => (
          <option key={z}>{z}</option>
        ))}
      </select>
    </label>
  );
}
export function ErrorBox({ error }: { error: string }) {
  return error ? (
    <p className="error" role="alert">
      {error}
    </p>
  ) : null;
}
