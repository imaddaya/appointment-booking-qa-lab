# SlotDesk: usable service-booking workflows

Owner-authorized expansion, 2026-12-12. Implement this inventory, exercise the scenarios, and leave Jira for after the owner's hands-on review. This is one business serving customers in different countries; it is not a general personal calendar or a multi-company marketplace.

## People and permissions

| Role | Owns / can do | Cannot do |
|---|---|---|
| Customer | Register/sign in; update own name/password/display time zone; book offered services; describe needs; review, reschedule, cancel and remove own records; read own updates. | View another customer's identity, descriptions or bookings; create business services/providers; edit working hours. |
| Provider | Sign in with an individual account; manage own weekly working hours, breaks, time zone and date exceptions; see only assigned bookings/customer contact details; add joining instructions; cancel with a reason; record completed/no-show outcomes after the session. | See another provider's private schedule/details; manage the whole catalog; edit a customer's description or impersonate another customer. |
| Staff | View the business schedule; search/filter; create/edit/archive services; create/edit/retire provider accounts and offerings; manage provider availability when needed; book for existing customers; reschedule/cancel with a reason; record outcomes; inspect booking history. | Silently erase business history; expose one customer's information to other customers; silently move confirmed bookings when editing availability. |

Provider is a person delivering a service. Staff is the business coordinator. The demo includes Customer A/B, Staff, and individual Maya/Omar/Lina provider accounts. Staff-created providers receive an initial password to share directly; the app does not pretend an email was sent.

## Required features and acceptance

| ID | Feature | Acceptance |
|---|---|---|
| F01 | Accounts | Customer registration; existing demo logins preserved; individual provider logins; staff-only provider creation; hashed passwords and expiring/revocable sessions. |
| F02 | Account preferences | Save name and IANA display time zone; change password with current-password verification; password change revokes sessions. |
| F03 | Service catalog | Staff creates/edits/archives name, description, allowed durations, default duration, remote/in-person delivery and location/instructions. Customers only select offered services. |
| F04 | Provider catalog | Staff creates/edits providers and service assignments; one provider can offer several services; inactive providers are not bookable. Existing references/history survive edits. |
| F05 | Weekly availability | Provider edits own seven-day schedule with multiple windows per day (including lunch gaps), schedule time zone and between-session buffer. Staff may manage it too. |
| F06 | Exceptions / leave | Provider/staff adds closed dates or custom hours, including a short multi-day time-off range; removes exceptions safely. Exceptions override weekly rules. |
| F07 | Safe schedule changes | Versioned saves prevent accidental overwrite. Reject changes that would strand confirmed future appointments or make reserved intervals overlap. Show the affected references so they can be handled first. |
| F08 | Actual availability | Start times every 15 minutes, derived from hours/exceptions, chosen duration, buffers, existing reservations, lead time and booking horizon. Offer only complete sessions that fit. |
| F09 | Flexible duration | 15–120 minutes in 15-minute increments; staff selects each service's allowed subset. Default retained for clients that omit duration. Existing bookings retain their original duration if catalog options change. |
| F10 | Description | Optional customer description, maximum 1,000 characters; readable in details; editable only on the owner's future confirmed appointment. |
| F11 | Review / confirmation | Show service, provider, start/end, duration, delivery/location and selected time zone before committing. Return a stable reference and a useful success message. |
| F12 | Interval safety | No overlapping confirmed intervals for a provider, including its buffer, even for different starts/durations or racing clients. Reject new overlapping bookings for a customer too. PostgreSQL protects provider reservations. |
| F13 | Atomic changes | Rescheduling can choose another eligible provider/time/duration; failure preserves the original. Transactions use a consistent lock order. |
| F14 | Cancellation | Customer may cancel sufficiently early. Staff/provider may cancel a future assigned/business booking with a reason. Repeated cancellation is harmless. Slot availability is released. |
| F15 | Remove from my list | Customer-only soft removal. Removing an eligible future booking cancels and releases it atomically; completed/cancelled history can be hidden. Staff/provider records and audit events remain. |
| F16 | Details / history | Description, local start/end, duration, delivery/joining instructions, reason/status and event history are prominent. Reference remains useful; raw UTC is in optional technical details. |
| F17 | Staff assistance | Staff can book for an existing customer and change/cancel business bookings with a recorded reason. Customers/providers cannot use that privilege. |
| F18 | Outcomes | Assigned provider/staff marks completed or no-show only after the session ends. Customers cannot self-award an outcome. |
| F19 | In-app updates | Booking/reschedule/cancellation/outcome/joining-detail changes notify the relevant customer/provider and business staff. Read/unread controls; no fabricated email delivery. |
| F20 | Working views | Customer, provider and staff lists have appropriate scope, period/status/provider/date/search filters, useful empty states, refresh and pagination. Hidden customer records stay visible to operators. |
| F21 | Global times | UTC instants remain fixed when a user's display zone changes. Provider working hours use the separately named provider schedule zone. Handle missing/ambiguous daylight-saving times without offering impossible instants. |
| F22 | Catalog lifecycle | Archive services rather than deleting booked history. Retiring a provider or removing an offering with future confirmed bookings requires resolving those bookings first. Historical names/durations are snapshotted. |
| F23 | Usability | Responsive readable screens; clear permissions/policy hints; valid dates and durations; accessible controls/dialogs; loading/error/retry states; preserve choices on recoverable failure. |
| F24 | Migration / evidence | Preserve existing appointments and local secrets; back up demo data before migration; extend PostgreSQL/API/browser/SQL/Postman/performance checks; record actual results and an owner click-through guide. |

## Explicit initial policies

- A session starts at least **60 minutes from now**, and at most **90 days** ahead.
- Customers reschedule/cancel an active booking at least **60 minutes before its start**. Operators can cancel nearer the start with a reason; no past/in-progress cancellation pretending to release usable time.
- Working windows are within a local day, 00:00–24:00, on 15-minute boundaries; up to four windows/day. Overnight shifts can be represented using windows on adjacent days.
- Buffers are **0–60 minutes**, in 15-minute increments. Actual session end must fit working hours; the reserved buffer also blocks subsequent appointments. Buffer changes are checked against existing future reservations.
- Closed/custom exceptions are editable within the booking horizon. Bulk time-off is bounded to 31 dates per request.
- No real payment, automatic email/SMS, video hosting, recurring customer appointments, waitlist, multi-company tenancy or Jira account is silently added. These require distinct business/integration choices; core booking works locally without them.

## Data and concurrency decisions

Retain slot IDs for compatible existing clients, but represent each appointment's actual start/end/provider/duration and buffered end explicitly. Preserve legacy 30-minute appointments during migration. A PostgreSQL GiST exclusion constraint protects each confirmed provider time range; the previous exact-slot index alone cannot cover variable durations. Customer-row and ordered provider-row locks serialize conflicting changes and availability edits; failed transactions roll back. Hours/zone edits do not move a reservation's UTC instant.

Staff/customer/provider permission checks live in the API as well as the UI. A description is customer-authored; joining instructions are operator-authored. Catalog rename/archive does not rewrite a historical booking's snapshots. Deletion from a customer view is not deletion from the business record.

References consulted: [PostgreSQL range constraints](https://www.postgresql.org/docs/17/rangetypes.html), [SQLAlchemy PostgreSQL exclusions](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html#sqlalchemy.dialects.postgresql.ExcludeConstraint), [Python IANA time zones](https://docs.python.org/3/library/zoneinfo.html).
