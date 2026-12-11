import http from "k6/http";
import { check, sleep } from "k6";
const base = __ENV.BASE_URL || "http://qa-api:8000";
if (!/^http:\/\/(qa-api:8000|127\.0\.0\.1:8188|localhost:8188)$/.test(base))
  throw Error("Only the dedicated local QA API is allowed");
export const options = {
  vus: Number(__ENV.VUS || 5),
  duration: __ENV.DURATION || "30s",
  thresholds: {
    http_req_duration: ["p(95)<1000"],
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
  },
};
export function setup() {
  const r = http.post(
    base + "/api/session",
    JSON.stringify({ email: "b@example.test", password: __ENV.DEMO_PASSWORD }),
    { headers: { "Content-Type": "application/json" } },
  );
  if (r.status !== 200) throw Error("QA login failed");
  return { token: r.json("token") };
}
export default function (data) {
  const headers = { Authorization: "Bearer " + data.token };
  for (const path of [
    "/api/services",
    "/api/slots?service_id=1&provider_id=1",
    "/api/appointments",
  ]) {
    const r = http.get(base + path, { headers });
    check(r, { "nominal request succeeds": (r) => r.status === 200 });
  }
  sleep(0.2);
}
export function teardown(data) {
  http.del(base + "/api/session", null, {
    headers: { Authorization: "Bearer " + data.token },
  });
}
export function handleSummary(data) {
  const metrics = data.metrics;
  return {
    ["/results/" + (__ENV.SUMMARY_NAME || "k6-read") + ".json"]: JSON.stringify(
      { metrics },
      null,
      2,
    ),
    stdout:
      "k6 read: " +
      JSON.stringify({
        p95_ms: metrics.http_req_duration.values["p(95)"],
        requests: metrics.http_reqs.values.count,
        requests_per_second: metrics.http_reqs.values.rate,
        unexpected_failure_rate: metrics.http_req_failed.values.rate,
      }) +
      "\n",
  };
}
