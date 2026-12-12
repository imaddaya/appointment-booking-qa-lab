import { useEffect, useState } from "react";
import {
  Api,
  Provider,
  Service,
  json,
  useLoad,
  Zone,
  ErrorBox,
  Pager,
} from "./core";
const emptyService = {
  name: "",
  description: "",
  allowed_durations: [30],
  default_duration: 30,
  active: true,
  delivery_mode: "remote",
  location: "",
  instructions: "",
};
type ServiceDraft = typeof emptyService & { id?: number };
type ProviderDraft = {
  id?: number;
  name: string;
  email: string;
  initial_password: string;
  service_ids: number[];
  active: boolean;
  timezone: string;
};
export function Catalog({
  api,
  zones,
  changed,
}: {
  api: Api;
  zones: string[];
  changed: (m: string) => void;
}) {
  const [tick, setTick] = useState(0),
    [mode, setMode] = useState("services"),
    [status, setStatus] = useState("active"),
    [draft, setDraft] = useState<ServiceDraft | null>(null),
    [person, setPerson] = useState<ProviderDraft | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [page, setPage] = useState(1);
  const services = useLoad<Service[]>(api, "/services?manage=true", [], tick),
    providers = useLoad<Provider[]>(api, "/providers?manage=true", [], tick);
  async function save() {
    setBusy(true);
    setError("");
    try {
      if (draft) {
        const { id, ...body } = draft;
        await api(
          "/services" + (id ? "/" + id : ""),
          json(body, id ? "PUT" : "POST"),
        );
        setDraft(null);
        changed(
          id
            ? "Service updated. Existing appointments keep their saved details."
            : "Service created. Assign it to a provider to make it bookable.",
        );
      } else if (person) {
        const { id, ...all } = person;
        const body = id
          ? { name: all.name, service_ids: all.service_ids, active: all.active }
          : all;
        await api(
          "/providers" + (id ? "/" + id : ""),
          json(body, id ? "PUT" : "POST"),
        );
        setPerson(null);
        changed(
          id
            ? "Provider updated."
            : "Provider account created. Set their working hours in Availability before customers can book.",
        );
      }
      setTick((x) => x + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const editor = draft || person;
  const visibleServices = services.data.filter(
    (s) => status === "all" || s.active === (status === "active"),
  );
  const visibleProviders = providers.data.filter(
    (p) => status === "all" || p.active === (status === "active"),
  );
  const total =
    mode === "services" ? visibleServices.length : visibleProviders.length;
  useEffect(() => {
    if (
      !services.loading &&
      !providers.loading &&
      page > Math.max(1, Math.ceil(total / 10))
    )
      setPage(Math.max(1, Math.ceil(total / 10)));
  }, [total, page, services.loading, providers.loading]);
  return (
    <section className="panel">
      <div className="panel-top">
        <div>
          <span className="eyebrow">BUSINESS SETTINGS · STAFF ONLY</span>
          <h2>What you offer. Who delivers it.</h2>
        </div>
        <div className="actions">
          <button
            className="quiet"
            disabled={busy || !!editor}
            onClick={() => {
              setMode("services");
              setStatus("active");
              setPage(1);
            }}
          >
            Services
          </button>
          <button
            className="quiet"
            disabled={busy || !!editor}
            onClick={() => {
              setMode("providers");
              setStatus("active");
              setPage(1);
            }}
          >
            Providers
          </button>
        </div>
      </div>
      <p>
        Customers choose from the catalog. Staff maintain it. Providers set
        their own hours and joining instructions.
      </p>
      <ErrorBox error={error || services.error || providers.error} />
      {!editor && (
        <label className="provider-picker">
          Catalog status
          <select
            aria-label="Catalog status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="active">Active only</option>
            <option value="inactive">
              {mode === "services" ? "Archived only" : "Retired only"}
            </option>
            <option value="all">All records</option>
          </select>
        </label>
      )}
      {editor ? (
        <form
          className="catalog-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset className="plain-fieldset" disabled={busy}>
            <span className="eyebrow">
              {editor.id ? "EDIT" : "ADD"} {draft ? "SERVICE" : "PROVIDER"}
            </span>
            {draft && (
              <>
                <label>
                  Service name
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={draft.name}
                    onChange={(e) =>
                      setDraft({ ...draft, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Service description
                  <textarea
                    maxLength={1000}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                  />
                </label>
                <fieldset className="duration-options">
                  <legend>Allowed session lengths</legend>
                  {[15, 30, 45, 60, 75, 90, 105, 120].map((n) => (
                    <label key={n}>
                      <input
                        type="checkbox"
                        checked={draft.allowed_durations.includes(n)}
                        onChange={(e) => {
                          const durations = e.target.checked
                            ? [...draft.allowed_durations, n].sort(
                                (a, b) => a - b,
                              )
                            : draft.allowed_durations.filter((x) => x !== n);
                          setDraft({
                            ...draft,
                            allowed_durations: durations,
                            default_duration: durations.includes(
                              draft.default_duration,
                            )
                              ? draft.default_duration
                              : durations[0] || 30,
                          });
                        }}
                      />
                      {n} min
                    </label>
                  ))}
                </fieldset>
                <div className="fields">
                  <label>
                    Default session length
                    <select
                      value={draft.default_duration}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          default_duration: +e.target.value,
                        })
                      }
                    >
                      {draft.allowed_durations.map((n) => (
                        <option key={n} value={n}>
                          {n} minutes
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Delivery
                    <select
                      value={draft.delivery_mode}
                      onChange={(e) =>
                        setDraft({ ...draft, delivery_mode: e.target.value })
                      }
                    >
                      <option value="remote">Remote</option>
                      <option value="in_person">In person</option>
                    </select>
                  </label>
                </div>
                <label>
                  {draft.delivery_mode === "in_person"
                    ? "Meeting location"
                    : "Location note (optional)"}
                  <input
                    required={draft.delivery_mode === "in_person"}
                    maxLength={300}
                    value={draft.location}
                    onChange={(e) =>
                      setDraft({ ...draft, location: e.target.value })
                    }
                  />
                </label>
                <label>
                  Preparation instructions
                  <textarea
                    maxLength={1000}
                    value={draft.instructions}
                    onChange={(e) =>
                      setDraft({ ...draft, instructions: e.target.value })
                    }
                  />
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(e) =>
                      setDraft({ ...draft, active: e.target.checked })
                    }
                  />
                  Available for new bookings
                </label>
                <p>
                  Archiving hides the service from new bookings. Existing
                  appointments keep their service details and can still be
                  handled.
                </p>
              </>
            )}
            {person && (
              <>
                <label>
                  Provider name
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={person.name}
                    onChange={(e) =>
                      setPerson({ ...person, name: e.target.value })
                    }
                  />
                </label>
                {person.id ? (
                  <p>
                    Login: {person.email}. The provider can change their own
                    password in Account and working time zone in Availability.
                  </p>
                ) : (
                  <>
                    <label>
                      Provider email
                      <input
                        type="email"
                        required
                        maxLength={120}
                        value={person.email}
                        onChange={(e) =>
                          setPerson({ ...person, email: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Initial password
                      <input
                        type="password"
                        required
                        minLength={10}
                        maxLength={128}
                        autoComplete="new-password"
                        value={person.initial_password}
                        onChange={(e) =>
                          setPerson({
                            ...person,
                            initial_password: e.target.value,
                          })
                        }
                      />
                      <small>
                        Share this privately with the provider. They should
                        change it on their first sign-in.
                      </small>
                    </label>
                    <Zone
                      label="Initial working & display time zone"
                      value={person.timezone}
                      set={(v) => setPerson({ ...person, timezone: v })}
                      zones={zones}
                    />
                  </>
                )}
                <fieldset className="duration-options">
                  <legend>Services this provider can deliver</legend>
                  {services.data
                    .filter(
                      (s) => s.active || person.service_ids.includes(s.id),
                    )
                    .map((s) => (
                      <label key={s.id}>
                        <input
                          type="checkbox"
                          checked={person.service_ids.includes(s.id)}
                          onChange={(e) =>
                            setPerson({
                              ...person,
                              service_ids: e.target.checked
                                ? [...person.service_ids, s.id]
                                : person.service_ids.filter(
                                    (id) => id !== s.id,
                                  ),
                            })
                          }
                        />
                        {s.name}
                        {!s.active ? " (archived)" : ""}
                      </label>
                    ))}
                </fieldset>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={person.active}
                    onChange={(e) =>
                      setPerson({ ...person, active: e.target.checked })
                    }
                  />
                  Accepting new bookings
                </label>
                <p>
                  A new provider starts with no bookable hours. Retirement and
                  service removal are blocked until you handle affected
                  confirmed appointments.
                </p>
              </>
            )}
            <div className="actions">
              <button
                disabled={
                  busy ||
                  (!!draft && !draft.allowed_durations.length) ||
                  (!!person && !person.service_ids.length)
                }
              >
                {busy ? "Saving…" : draft ? "Save service" : "Save provider"}
              </button>
              <button
                className="quiet"
                type="button"
                disabled={busy}
                onClick={() => {
                  setDraft(null);
                  setPerson(null);
                  setError("");
                }}
              >
                Discard edits
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <div className="actions section-gap">
            <button
              disabled={services.loading || providers.loading}
              onClick={() => {
                setError("");
                if (mode === "services") setDraft({ ...emptyService });
                else
                  setPerson({
                    name: "",
                    email: "",
                    initial_password: "",
                    service_ids: [],
                    active: true,
                    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                  });
              }}
            >
              {mode === "services" ? "Add service" : "Add provider"}
            </button>
          </div>
          {services.loading || providers.loading ? (
            <p role="status">Loading catalog…</p>
          ) : (
            <div className="catalog-grid">
              {mode === "services"
                ? visibleServices.slice((page - 1) * 10, page * 10).map((s) => (
                    <article className="catalog-card" key={s.id}>
                      <div className="panel-top">
                        <h3>{s.name}</h3>
                        <span className="tag">
                          {s.active ? "Active" : "Archived"}
                        </span>
                      </div>
                      <p>{s.description || "No description"}</p>
                      <small>
                        {s.allowed_durations.join(", ")} minutes · Default{" "}
                        {s.default_duration} min ·{" "}
                        {s.delivery_mode === "remote" ? "Remote" : s.location}
                      </small>
                      <button
                        className="quiet"
                        onClick={() =>
                          setDraft({
                            id: s.id,
                            name: s.name,
                            description: s.description,
                            allowed_durations: s.allowed_durations,
                            default_duration: s.default_duration,
                            active: s.active,
                            delivery_mode: s.delivery_mode,
                            location: s.location,
                            instructions: s.instructions,
                          })
                        }
                      >
                        Edit service
                      </button>
                    </article>
                  ))
                : visibleProviders
                    .slice((page - 1) * 10, page * 10)
                    .map((p) => (
                      <article className="catalog-card" key={p.id}>
                        <div className="panel-top">
                          <h3>{p.name}</h3>
                          <span className="tag">
                            {p.active ? "Active" : "Retired"}
                          </span>
                        </div>
                        <p>{p.email}</p>
                        <small>
                          {p.service_ids
                            .map(
                              (id) =>
                                services.data.find((s) => s.id === id)?.name,
                            )
                            .join(", ")}{" "}
                          · {p.timezone}
                        </small>
                        <small>
                          {p.availability_configured
                            ? "Working hours configured"
                            : "No weekly hours yet"}{" "}
                          · {p.buffer_minutes}-minute buffer
                        </small>
                        <button
                          className="quiet"
                          onClick={() =>
                            setPerson({
                              id: p.id,
                              name: p.name,
                              email: p.email || "",
                              initial_password: "",
                              service_ids: p.service_ids,
                              active: p.active,
                              timezone: p.timezone,
                            })
                          }
                        >
                          Edit provider
                        </button>
                      </article>
                    ))}
            </div>
          )}
          <Pager
            page={page}
            total={
              mode === "services"
                ? visibleServices.length
                : visibleProviders.length
            }
            size={10}
            set={setPage}
          />
          {!services.loading && !providers.loading && !total && (
            <p className="empty-state">
              No{" "}
              {status === "active"
                ? "active"
                : status === "inactive"
                  ? mode === "services"
                    ? "archived"
                    : "retired"
                  : "matching"}{" "}
              {mode} to display.
            </p>
          )}
        </>
      )}
    </section>
  );
}
