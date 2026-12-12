# API contract · real-life booking

Interactive schemas: http://127.0.0.1:8187/docs. OpenAPI JSON: `/openapi.json`. Browser calls use same-origin `/api` through nginx; demo API is 8187 and isolated QA API is 8188.

All routes below use `Authorization: Bearer TOKEN` except registration, login, liveness/readiness. `POST /api/session` accepts `{email,password}` and returns `{token,user,expires_in:7200}`. Tokens are opaque and stored only as SHA-256 digests; passwords use Argon2. User includes role, display timezone and optional provider_id.

| Method and route | Contract |
|---|---|
| GET /api/health; GET /api/ready | Liveness; database readiness (503 when unavailable). |
| POST /api/register | `{name,email,password,timezone}`; creates a customer only. Password 10–128 characters. |
| GET /api/me; PATCH /api/me | Read account; save `{name,timezone}` using a valid IANA zone. |
| POST /api/me/password | `{current_password,new_password}`; 204, revokes every session for that account. |
| DELETE /api/session | 204; revoke the current token. |
| GET /api/timezones | Supported IANA display/working zones. |
| GET /api/services | Active services, allowed/default durations, delivery mode, location and instructions. Staff may use `manage=true` for archived entries. |
| POST /api/services; PUT /api/services/{id} | Staff: name, description, allowed_durations, default_duration, delivery_mode (remote/in_person), location, instructions, active. In-person requires a location. |
| GET /api/providers | Active profiles, service_ids, timezone, buffer and configured status. Staff `manage=true` also includes retired profiles and email. |
| POST /api/providers | Staff: `{name,email,initial_password,timezone,service_ids,active}`; creates an individual provider account with no working windows. |
| PUT /api/providers/{id} | Staff: `{name,service_ids,active}`. Future confirmed appointments block retirement or incompatible service removal. |
| GET /api/providers/{id}/availability | Assigned provider/staff: version, working timezone, buffer_minutes, seven days, upcoming date exceptions. Monday=0. Windows use minute offsets `{start,end}` in a local day. |
| PUT /api/providers/{id}/availability | `{version,timezone,buffer_minutes,days:[{weekday,windows}]}`; exactly seven days, up to four windows/day; empty means closed. |
| POST /api/providers/{id}/exceptions | `{version,from_date,to_date,windows,note}`; 1–31 dates within 90 days; empty windows means closed. Overrides weekly hours. |
| DELETE /api/providers/{id}/exceptions/{id} | JSON `{version}`. Reverts to weekly hours after validating existing confirmed bookings. |
| GET /api/customers?q= | Staff-only existing customer search by name/email; at most 200 matches. |
| GET /api/slots | Required service_id/provider_id; optional day, duration_minutes, tz, exclude_appointment_id, staff-only customer_id. Returns eligible `{id,starts_at,ends_at,date,timezone}` candidates, at most 200. Without a day, finds the next eligible dates; UI narrows to one day. |
| POST /api/appointments | Customer `{service_id,slot_id,duration_minutes?,description?}`. Staff additionally requires customer_id. Provider role cannot book. 201. |
| GET /api/appointments | Role-scoped page; customer excludes hidden items, provider only assigned bookings, staff business-wide. |
| GET /api/appointments/{id} | Same role scope, including action capability flags and snapshotted service/provider details. |
| GET /api/appointments/{id}/events | Same scope; timestamped actor, role, kind and message. |
| POST /api/appointments/{id}/reschedule | Customer/staff `{slot_id,duration_minutes?,reason?}`. Staff reason required (3+ characters). Original service retained; transfer clears the previous provider's meeting instructions/link. |
| POST /api/appointments/{id}/cancel | Optional customer `{reason}`; staff/assigned provider require a reason. Idempotent cancelled result. |
| DELETE /api/appointments/{id} | Owner-only soft hide; eligible future confirmed booking is cancelled atomically. Business history retained. Repeated deletion returns 204. |
| PATCH /api/appointments/{id}/description | Owner `{description}`; active future booking only; max 1,000 characters. |
| PATCH /api/appointments/{id}/joining | Staff/assigned provider `{joining_instructions,meeting_url}`; active unfinished booking. Optional URL must be HTTPS without embedded credentials. |
| POST /api/appointments/{id}/outcome | Staff/assigned provider `{status:completed|no_show,reason?}` after the end; only from confirmed. |
| GET /api/notifications?page= | Current user's updates, 10/page, total and unread count. |
| POST /api/notifications/read | 204; mark that user's updates read. |

List queries: page>=1, page_size=1..20 (default 5), period=all/upcoming/past, status=all/confirmed/cancelled/completed/no_show; optional provider_id, day, q (max100), tz. `staff=true` remains a compatibility flag and requires staff. Upcoming means appointment end is still in the future, including in-progress sessions. Customer order is creation/id descending; operator order is start/id ascending. Day grouping uses the viewer's zone. Search covers reference, customer name, service/provider snapshots and description.

Scheduling: 60-minute lead, 90-day horizon, duration 15–120 in 15-minute steps within the service's allowed set; existing durations remain valid when handling older appointments. Customer move/cancel deadline is one hour before start. Operators can cancel a nearer future start with a reason; no in-progress/past rescheduling/cancellation. Completed/no-show outcomes remain in history.

UTC intervals and buffered ends are explicit. Transactions lock the customer and ordered providers; PostgreSQL GiST exclusions prevent confirmed provider overlap across different starts. Availability saves use versions and reject changes that strand confirmed bookings. A failed reschedule preserves the original reservation, description and duration. Service/provider renames do not rewrite booking snapshots.

Errors: `{"error":{"message":"..."}}`, with sanitized field messages for validation. 401 credentials/session; 403 wrong role/ownership; 404 missing or owner-hidden resource; 409 interval contention, conflicting hours or stale schedule version; 422 invalid fields, time zone, duration, policy or transition. Inputs reject unknown fields. Invalid requests do not echo passwords/tokens.
