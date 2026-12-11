# Try SlotDesk yourself

You do **not** need to download a CSV. This app already includes fictional services, providers and appointment times. It has no AI feature.

Start it using the README, then open http://127.0.0.1:5187. Use this port for your own clicks; port 5188 is reserved for automated QA.

| What to click | What you should see | Why |
|---|---|---|
| Email → Customer A; enter `.env`'s DEMO_PASSWORD; Sign in | Booking form with service, provider, date and available times | This identifies whose bookings you are managing. |
| Where do I find the password? | Expandable instructions showing which local `.env` value to copy | Helps you sign in without displaying a secret in the app. |
| Eye icon beside Password | Shows your typed password; click again to hide it | Lets you check for a copying or typing mistake. |
| Service → Device setup | Maya Hassan and Omar Nabil in Provider | Providers only appear for services they offer. |
| Provider → Maya Hassan; choose a future Date | Available time buttons, or a clear empty message | The server removes times already reserved. All displayed times use Africa/Cairo. |
| Previous date / Next date arrows | Moves the date one day, refreshes times and clears the old selection | You can browse dates without reopening the date picker. |
| Any time button | Highlighted selection and populated summary; on a phone the view moves to that summary | This is your proposed appointment, not a reservation yet. |
| Review appointment | Confirm booking and Back to selection | You can check before submitting. |
| Back to selection | Editable selection and Review appointment | No database write has happened. |
| Review appointment → Confirm booking | Success reference, My appointments, Confirmed filter, your new card | The server has saved the reservation. If someone took it first, expect a conflict message and choose another time. |
| Appointment details | Reference and UTC timestamp | You can compare the displayed Cairo time with the stored instant. |
| Browser Reload → My appointments | Saved record; use Upcoming and Confirmed | Persistence survives a browser refresh. |
| Reschedule → another time → Review appointment → Confirm reschedule | Same reference, new time, success message | The original reservation is replaced atomically. A conflict preserves the old booking. |
| Stop rescheduling | Normal booking selection | No reschedule is submitted. |
| Cancel appointment → Keep appointment | Dialog closes, appointment stays confirmed | You backed out. |
| Cancel appointment → Confirm cancellation | Cancellation success message | The record is retained, and its time is released. |
| Status → Cancelled | Cancelled cards without Reschedule/Cancel controls | Completed cancellation is harmless if repeated through the API. |
| Period → Past | Only appointments whose time has passed, often an empty message | The seed starts with future slots; empty past results are normal. |
| Next / Previous, when more than five match | Another page of up to five cards | Pagination keeps the page readable. Filters reset to a valid first page. |
| Clear filters, when filters are active | Upcoming / All statuses for customers, or all providers/dates/statuses for staff | Restores a broad view and resets pagination. |
| Find a time, in an empty customer list | The booking form | Gives you a direct next step when there are no appointments yet. |
| Sign out → Customer B → Sign in → My appointments | Only Customer B's bookings | Accounts are isolated. |
| Sign out → Staff → Sign in | Staff schedule and matching total | Staff can inspect all customers, filter by provider/date/status, and cannot create customer bookings. |

If a recoverable request fails, **Refresh availability** retries the current view while preserving your service/provider/date choices. If the session expired, sign in again. A disabled Review button means no valid time is selected or availability is still loading.

There are no email notifications, real payments or automatic service delivery. A booking is a stored fictional appointment that you can inspect and change.
