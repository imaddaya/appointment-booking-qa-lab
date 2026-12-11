# Scope and decisions

Build SlotDesk as a compact fictional service-booking application and QA portfolio, independently from the existing support-ticket project. Requirement source: the owner's Appointment-Booking-QA-Lab brief and [target advert](https://nilerobot.com/careers/junior-qa-engineer).

- Book predefined 30-minute service/provider slots; inspect, reschedule and cancel future confirmed appointments.
- Separate customer and staff views; enforce identity and ownership in the API.
- Store UTC instants; display Cairo times explicitly, including when a browser uses another timezone.
- Enforce one active booking per slot with a PostgreSQL partial unique index; handle contention using transaction rollback and HTTP 409.
- Keep the demo database separate from the automated QA database. Use synthetic accounts, generated local secrets and loopback-only application ports.
- Implement and execute pytest/PostgreSQL, SQL invariants, Postman CLI, Playwright Chromium/Firefox/phone emulation and modest local k6 experiments.
- Implement Appium Android Chrome checks and preflight. Do not install a substantial Android SDK/image without discussing storage/prerequisites. Actual device verification depends on an available SDK/device.
- Provide manual cases, exploratory records, real defects and Jira-importable CSV. The owner explicitly deferred Jira until the application and QA work are finished.
- Publish coherent Git milestones and a genuine PR; inspect actual hosted results. Do not edit the owner's profile or CV in this task.

Out of scope: real healthcare, payments, notifications, AI, OAuth, native Android/iOS applications, an ISTQB certificate, employer experience or simulated colleague reviews.

Current topology: nginx/React on 5187 → FastAPI on internal 8000 (direct loopback 8187) → PostgreSQL database `slotdesk`. QA mirrors this on 5188/8188 with database `slotdesk_test`. Each service belongs to Compose project `slotdesk-qa-lab`; PostgreSQL is internal to its network.
