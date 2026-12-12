# Explain this project

SlotDesk helps a service business coordinate appointments. Customers describe what they need, choose a provider and a suitable duration, and manage their own bookings. Providers publish their working hours and time off, prepare for assigned sessions and record outcomes. Staff maintain the service/provider catalog and assist all customers.

The frontend is React and TypeScript. FastAPI validates identity, roles and scheduling rules. SQLAlchemy transactions and PostgreSQL store accounts, hours, date exceptions, explicit appointment intervals, snapshots, actor history and in-app updates. Alembic upgrades existing data. Docker Compose runs the app consistently; GitHub Actions repeats available checks.

For example, A books Maya for a 60-minute laptop session. B cannot book any overlapping part of that interval and cannot see A's description. Maya can read A's request and supply joining instructions. Staff can transfer the booking to Omar with a recorded reason; the previous provider's meeting link is cleared. A sees the update in their own time zone. Deletion from A's list cancels an eligible future reservation but retains business history.

The UI offers candidate starts; it is not the final authority. Two clients may read the same free time. Transactions lock customer/provider resources and PostgreSQL's GiST exclusion constraint rejects overlapping confirmed provider ranges, including different start times. Expected conflicts return409 and roll back. A failed reschedule preserves the original appointment. Availability edits are versioned and cannot strand confirmed bookings.

The QA work includes real PostgreSQL boundary/race tests, a reusable Postman collection, SQL invariants, real browser-to-API-to-database workflows, explicit slow/outage regressions, responsive screenshots and modest k6 experiments. See VERIFICATION.md for executed source/results. Appium's Android client is implemented; Actual device execution remains a separate prerequisite; real Jira use is recorded in JIRA.md with issue links, fresh retests and actual status transitions.

Useful defects to explain: D01 (explicit seed IDs did not advance database sequences), D02 (a Past filter hid a newly booked appointment), and D03 (duplicate-time detection repeatedly formatted the entire candidate list and blocked the browser). Read the reproduction and retest evidence before presenting them.

Describe your own work and understanding accurately. A possible project entry: “Built and tested a role-based appointment workspace using React/TypeScript, FastAPI and PostgreSQL, with provider availability, flexible sessions, time zones and transactional conflict protection. Automated API, database and browser checks using pytest, Postman, SQL, Playwright and k6; containerized with Docker and checked in GitHub Actions.” The owner worked with a coding assistant; this is independent portfolio work, not employer experience or a certification.
