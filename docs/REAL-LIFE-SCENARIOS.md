# Real-life scenarios to implement and test

These are product scenarios and acceptance checks, not claims that they have already passed. Results will be recorded after implementation. The example business offers device support and design consultations.

| ID | People / situation | Expected workflow and result |
|---|---|---|
| S01 | A needs printer/laptop help | A selects Device setup, Maya, 60 minutes and describes the problem. Review shows the full interval; confirmation creates one persisted booking. Maya and staff can prepare from the description. |
| S02 | B wants Maya during A's session | B sees only free times, never A's identity/description. A 10:00–11:00 session also blocks B's 10:30 start. B can choose Omar or a later time. |
| S03 | A and B race | Both loaded a free interval. One confirmation wins; the other gets a helpful conflict, retains entered description/duration and chooses again. Database contains one reservation. |
| S04 | A books two different providers simultaneously | The customer's second overlapping booking is rejected even though the provider is free; another non-overlapping time works. |
| S05 | A changes plans | A chooses another eligible provider/time/duration. Successful save updates the same reference and releases the old interval; an occupied target preserves the original. A provider transfer clears the previous joining instructions/link. |
| S06 | A cancels; B takes the time | Early cancellation releases availability. B books it. A's cancelled record remains understandable; repeated cancellation does not break anything. |
| S07 | A removes a future booking | A confirms that removal also cancels the reservation. It vanishes from A's list, releases availability, and remains in staff/provider history with an event. |
| S08 | A removes old history | Removing a finished/cancelled record hides it only from A; business history/outcomes remain. B cannot remove A's record. |
| S09 | Staff assists a customer | Staff books for an existing A account, or reschedules/cancels with a reason. A sees the update and the business can trace who changed it. |
| S10 | Maya sets a normal work week | Maya signs into her own provider account and saves Monday–Friday hours, with morning/afternoon windows around lunch. Only complete appointments inside those windows are offered. |
| S11 | Maya takes holiday leave | Maya adds closed dates. If a confirmed appointment would be stranded, saving is refused with its reference. Staff/provider handles that booking, then leave can be saved. |
| S12 | Maya works an exceptional Saturday | A custom date window overrides an otherwise closed Saturday; customers see only those hours. Removing the override cannot silently strand a reservation. |
| S13 | Omar protects preparation time | Omar saves a 15-minute buffer. A session ending 11:00 prevents an 11:00 start but allows 11:15. A conflicting buffer increase is refused. |
| S14 | A requests too long a late session | Working hours finish 17:00. A 16:30 start is offered for 30 minutes, not for 60; a longer session needs an earlier start or another date. |
| S15 | A and staff/provider use different zones | Each list shows the same UTC reservation in the viewer's selected zone. Changing display zone changes labels/date grouping, not the actual appointment. |
| S16 | Daylight saving changes clocks | Spring-gap starts are not offered. Repeated autumn clock times correspond to distinct UTC instants and are labelled with their offset where needed. Real duration is unchanged. |
| S17 | Staff adds a new offering | Staff creates Printer setup, selects 30/45 minutes, and assigns Maya/Omar. Customers can choose it; customer/provider direct catalog-write attempts are rejected. |
| S18 | Staff changes a catalog item | Renaming or archiving a service does not rewrite existing booking names/durations. New customers cannot book an archived offering. |
| S19 | Staff retires a provider | Future confirmed bookings must be handled before retirement or removing the service assignment. Completed history remains. |
| S20 | Provider sees only their work | Maya sees her assigned customer names, descriptions and contact details. Omar's private bookings are inaccessible even through direct detail URLs. Staff can inspect the business schedule. |
| S21 | Last-minute changes | Customer sees why the one-hour change window has closed. Staff/provider may cancel a future booking with a reason; past/in-progress changes cannot masquerade as normal rescheduling. |
| S22 | A needs joining instructions | Assigned provider/staff adds useful meeting instructions and optionally an HTTPS joining link. A receives an in-app update and reads them in details; unrelated users cannot alter them. |
| S23 | Session finished or customer absent | Provider/staff records completed/no-show after the end. It appears in history and updates; premature/unauthorized outcome changes fail. |
| S24 | Two people edit availability | Staff and Maya opened the same schedule version. One saves; the other's stale save is rejected rather than overwriting it. A new booking racing an hours edit is checked against committed availability. |
| S25 | New customer joins | Customer registers, signs in and selects their local time zone. Their list starts empty. Registration cannot choose staff/provider privileges. |
| S26 | Password and expired sessions | Incorrect current password cannot change credentials. Successful password change revokes sessions; sign-in with the new password works. Sign-in recovery works without reviving revoked tokens. |
| S27 | Poor connection / stale responses | Loading and retry states are visible. Older availability/search responses cannot overwrite newer choices. Failed submit restores controls without creating duplicates. |
| S28 | Staff follows up | Search by reference/customer/description and filter by provider/day/status; counts and pages match. Archived/hidden customer history is still traceable by authorized staff. |

Owner's final walkthrough: staff prepares a service/provider; provider saves hours/leave; A books with description/duration in a chosen zone; B checks privacy/conflicts; staff assists/cancels with a reason; A sees updates, reschedules and removes a booking; provider records an eligible outcome. The later Jira onboarding is now documented in [JIRA.md](JIRA.md), with the owner walkthrough tracked as KAN-7.
