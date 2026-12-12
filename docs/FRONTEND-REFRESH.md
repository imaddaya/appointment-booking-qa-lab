# Frontend design record

The current real-life expansion adds provider availability, staff catalog/assistance, account preferences and updates. The capture helper now waits for completed data and checks eight views at five widths (40 checks), with readable two-column phone navigation. See the latest VERIFICATION.md section; the original redraw notes below are historical.

The interface was reviewed at desktop and phone sizes after the owner asked for a cleaner design. This revision replaces the oversized serif headings, tiny labels and pale controls with stronger typography, clearer contrast and a consistent set of local SVG icons.

- Sign-in has a focused account/password form, password visibility control and expandable local-password guidance.
- Booking has three labelled stages: details, available time, review/confirm. The summary shows whether the time is reserved. On phones, selecting a time brings the summary into view.
- Previous/next date controls refresh availability and clear the previous selection. Explicit Date label association keeps these controls accessible.
- Appointment and staff cards show month/day, service, reference, status and useful actions. Lists remain five per page; Clear filters restores a broad view.
- Mobile controls wrap without overlapping summary labels; narrow headers avoid horizontal scrolling. Reduced-motion preferences are respected.
- Explicit sign-out clears the prior account's selection and filters so another demo account starts with a clean workspace.

Real screenshots: [login](screenshots/desktop-login.png), [booking](screenshots/desktop-booking.png), [review](screenshots/desktop-review.png), [appointments](screenshots/desktop-appointments.png), [staff](screenshots/desktop-staff.png), [phone login](screenshots/phone-login.png), [phone booking](screenshots/phone-booking.png).

The capture helper uses the dedicated QA app, never confirms a booking, and disables capture-time CSS transitions so screenshots reflect the finished state. It also checks login, booking, customer list and staff view at 320, 393, 768, 1024 and 1440 CSS pixels, including visibility of the mobile Review action after selection. It preserves existing bookings. Reproduce with `node scripts/capture-preview.mjs` after starting the QA stack.

W09 exercises the new password/date/filter controls through the real app. The original booking, rescheduling, cancellation, permissions, latency and recovery scenarios remain in the suite. During the initial redraw, the browser checks caught a Date label accidentally associated with an adjacent arrow button; that was corrected with an explicit input ID/label before publication. This was an implementation regression, not an issue claimed against the original published app.

See [verification](VERIFICATION.md) for executed results and [the click guide](CLICK-GUIDE.md) for owner testing.
