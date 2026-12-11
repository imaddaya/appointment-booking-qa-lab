# API contract

Interactive schemas: http://127.0.0.1:8187/docs; JSON OpenAPI: `/openapi.json`. Browser traffic uses same-origin `/api` through nginx; direct local API ports are 8187 (demo) and 8188 (QA).

Login: `POST /api/session` with JSON `{"email":"a@example.test","password":"YOUR_LOCAL_VALUE"}`. The response contains `token`, `user` (id/name/email/role) and `expires_in:7200`. Use `Authorization: Bearer TOKEN` on all routes below except health/readiness/login. Passwords are Argon2 hashed; token digests are stored server-side, never raw tokens. `DELETE /api/session` revokes the current token (204). `GET /api/me` returns the account.

| Route | Behavior |
|---|---|
| GET /api/health | Liveness, no database query. |
| GET /api/ready | Database query; 503 if unavailable. |
| GET /api/services | Service id/name/description/duration_minutes. |
| GET /api/providers | Provider id/name/service_id. |
| GET /api/slots?service_id=1&provider_id=1&day=YYYY-MM-DD | Future compatible unreserved slots, up to 200; day is a Cairo calendar date. Each has id, starts_at and date. |
| POST /api/appointments | Customer-only body `{service_id,slot_id}`; 201 with persisted appointment. |
| GET /api/appointments | `{items,total,page,page_size}` scoped to current customer by default. |
| GET /api/appointments/{id} | Owner or staff detail. |
| POST /api/appointments/{id}/reschedule | Owner-only body `{slot_id}`; original service retained; 200. |
| POST /api/appointments/{id}/cancel | Owner-only, no body; 200, repeated cancellation also 200. |

List query: `page>=1`, `page_size=1..20` (default 5), `status=all|confirmed|cancelled`, `period=all|upcoming|past`, optional `provider_id`, `day`, and `staff=true` (requires staff). Dates use Cairo; instants serialize with UTC offset. Upcoming means strictly after the injected current instant; past includes equality. Customer order is creation descending/id descending; staff order is start time/id ascending.

Appointments contain id/customer_id/customer/service_id/service/provider_id/provider/slot_id/starts_at/status/timezone. A slot uniquely identifies a provider and instant; confirmed slots are protected by a PostgreSQL partial unique index. Cancelling releases availability. Successful rescheduling replaces the slot within one transaction; conflict rollback preserves the original. Only future confirmed appointments can change. Cancellation is idempotent after completion, including later reads of that cancelled record.

Errors consistently return `{"error":{"message":"..."}}`; validation also has sanitized `fields` entries. 401 = absent/expired/revoked credentials; 403 = another customer's record or prohibited role; 404 = missing resource; 409 = expected slot contention; 422 = invalid fields, incompatible service/provider, past slot or ineligible change. A conflict is recoverable: refresh availability and select another time.

The local nginx preview serves built assets and proxies `/api` to the relevant Compose API. Vite development proxies the same relative path. Android uses the host alias/reverse mapping described in TESTING.md, never a hard-coded phone localhost API address.
