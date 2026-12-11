# Explain this portfolio project

“SlotDesk is a fictional service-appointment app. I worked with a coding assistant to implement it and build repeatable QA evidence. The frontend is React/TypeScript, the API is FastAPI/Pydantic/SQLAlchemy, and PostgreSQL stores users, predefined slots and appointments. Docker Compose makes the environment repeatable.” Adapt this to what you personally understand and can demonstrate; do not present assistant-generated code as unaided professional experience.

The browser chooses a predefined service/provider/time and calls the API only after review and confirmation. The API verifies the account, future time and compatible service, then commits a PostgreSQL transaction. My appointments are owner-scoped; staff have a read-only schedule view with filters. UTC instants display explicitly in Cairo regardless of the browser timezone.

| Tool | What it proves here |
|---|---|
| Manual cases/exploration | Design expected behavior, priorities and reproduction steps; inspect actual layouts. Most manual cases remain designs with automated equivalents clearly identified. |
| pytest + PostgreSQL | Boundary conditions, ownership, cancellation, atomic rollback, and a synchronized race across independent connections. |
| SQL | Active-slot uniqueness and owner/service consistency; inspect UTC/Cairo instants and cancelled-slot availability. B05 checks preservation after failed rescheduling inside a database session. |
| Postman CLI | A real imported-format collection of HTTP workflows and assertions, with extracted tokens/IDs and ownership negatives. |
| Playwright | Real browser → web proxy → API → database workflows on Chromium/Firefox, plus phone emulation. Explicit failure/latency interception is limited to error recovery tests. |
| k6 | A small measured read workload and separate contention experiment, not production capacity certification. |
| Appium | Implemented Android Chrome booking suite and preflight. Actual device execution is blocked; do not say it has passed. |
| Jira | Portable real defect records and CSV are ready. Actual Jira import/use is deferred; do not list it as verified experience yet. |
| GitHub Actions | Repeats available non-device checks on pushes/PRs; inspect the linked real run rather than assuming a workflow file passed. |

A useful real bug to explain is D02: booking succeeded in PostgreSQL but the Past filter concealed the new future record. W05 reproduced the missing card. Success now resets the view to Upcoming/Confirmed/page 1, and customer order puts recently created bookings first. Read the report, reproduce the fixed workflow and explain why persistence and visible UI state are different checks.

D01 is a database lesson: explicitly seeded primary keys do not move PostgreSQL sequences. Default inserts collided until seed/migration advanced those sequences. Fixtures caught this before publication.

For concurrency, the UI is not the final authority. Two clients can read the same free slot. A partial unique index allows only one confirmed appointment for that slot; the losing transaction rolls back and returns 409. Cancellation removes the record from the index predicate. Failed rescheduling rolls back the slot update and preserves the original reservation. No SQLite substitute was used for these rules.

Practise: start the app; book/reload/reschedule/cancel; show customer isolation; open one Postman request/assertion; explain the SQL index; show the pytest race and one genuine defect; distinguish phone emulation from an actual Android session. Keep “implemented”, “executed”, “manually tested”, and “pending access” separate.

Proposed GitHub profile entry, for later review only: “**SlotDesk — Appointment Booking QA Lab:** Built a fictional booking app with React/TypeScript, FastAPI and PostgreSQL; verified booking, ownership and concurrency using pytest, Postman CLI, SQL, Playwright and k6. Includes Docker setup, real defect reports and GitHub Actions.” Add the repository link and only say hosted CI passed after checking the actual recorded run. The owner's profile/CV has not been edited by this project.
