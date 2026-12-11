import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";
const conflicts = new Counter("expected_conflicts"),
  wins = new Counter("booking_successes");
const base = __ENV.BASE_URL || "http://qa-api:8000";
if (!/^http:\/\/(qa-api:8000|127\.0\.0\.1:8188|localhost:8188)$/.test(base))
  throw Error("QA API only");
export const options = {
  scenarios: {
    race: {
      executor: "shared-iterations",
      vus: 2,
      iterations: 2,
      maxDuration: "15s",
    },
  },
  thresholds: {
    booking_successes: ["count==1"],
    expected_conflicts: ["count==1"],
    checks: ["rate==1"],
  },
};
export function setup() {
  const login = http.post(
    base + "/api/session",
    JSON.stringify({ email: "b@example.test", password: __ENV.DEMO_PASSWORD }),
    { headers: { "Content-Type": "application/json" } },
  );
  const token = login.json("token");
  const slots = http
    .get(base + "/api/slots?provider_id=2&service_id=1", {
      headers: { Authorization: "Bearer " + token },
    })
    .json();
  return { token, slot: slots[0].id };
}
export default function (data) {
  const r = http.post(
    base + "/api/appointments",
    JSON.stringify({ service_id: 1, slot_id: data.slot }),
    {
      headers: {
        Authorization: "Bearer " + data.token,
        "Content-Type": "application/json",
      },
      responseCallback: http.expectedStatuses(201, 409),
    },
  );
  if (r.status === 201) wins.add(1);
  if (r.status === 409) conflicts.add(1);
  check(r, {
    "only success or expected conflict": (r) =>
      r.status === 201 || r.status === 409,
  });
}
export function teardown(data) {
  const headers = { Authorization: "Bearer " + data.token };
  const items = http
    .get(base + "/api/appointments?page_size=20", { headers })
    .json("items");
  for (const a of items)
    if (a.slot_id === data.slot && a.status === "confirmed")
      http.post(base + `/api/appointments/${a.id}/cancel`, null, { headers });
  http.del(base + "/api/session", null, { headers });
}
export function handleSummary(data) {
  const metrics = data.metrics;
  return {
    "/results/k6-contention.json": JSON.stringify({ metrics }, null, 2),
    stdout:
      "k6 contention: " +
      JSON.stringify({
        successes: metrics.booking_successes.values.count,
        expected_conflicts: metrics.expected_conflicts.values.count,
        checks: metrics.checks.values.rate,
      }) +
      "\n",
  };
}
