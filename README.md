# SlotDesk · Appointment Booking QA Lab

A fictional service-booking app and a practical QA portfolio by Imadeddine Dayeh. Customers book, review, reschedule and cancel appointments; staff inspect a filtered schedule. PostgreSQL prevents two active bookings of the same slot, including concurrent requests.

## Choose the version to review

The default `main` branch contains the original booking demo. The expanded customer/provider/staff application is published on [`codex/real-life-booking`](https://github.com/imaddaya/appointment-booking-qa-lab/tree/codex/real-life-booking), currently [draft PR #3](https://github.com/imaddaya/appointment-booking-qa-lab/pull/3). Its README has the six-account walkthrough, provider availability, variable appointment durations and verified Jira records. The expanded branch's [hosted verification](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/49013503443) passed; actual Appium Android-device execution remains pending.

To review the expanded version in a **new folder**:

```powershell
git clone --branch codex/real-life-booking --single-branch https://github.com/imaddaya/appointment-booking-qa-lab.git
cd appointment-booking-qa-lab
```

Then follow [that version's start instructions](https://github.com/imaddaya/appointment-booking-qa-lab/blob/codex/real-life-booking/README.md#start-locally). There is no hosted public website: each reviewer starts their own local copy. No access to the author's laptop or private Jira is needed.

The instructions and feature description below apply to **main**, the original demo.

React · TypeScript · Vite · FastAPI · Pydantic · SQLAlchemy · Alembic · PostgreSQL · pytest · Postman CLI · Playwright · k6 · Docker Compose · GitHub Actions. Android Chrome automation is implemented with Appium/UiAutomator2/WebdriverIO; its device run requires an Android SDK/device. Jira is deferred until the owner is ready.

![Running desktop booking screen](docs/screenshots/desktop-booking.png)

The refreshed interface includes a clear three-step booking flow, readable appointment cards, date navigation and a responsive summary. [Sign-in](docs/screenshots/desktop-login.png) · [Appointments](docs/screenshots/desktop-appointments.png) · [Staff](docs/screenshots/desktop-staff.png) · [Phone](docs/screenshots/phone-booking.png).

## Start on Windows

For a fresh copy of the original main release, install Git and Docker Desktop, start Docker Desktop with Linux containers, then open PowerShell:

```powershell
git clone https://github.com/imaddaya/appointment-booking-qa-lab.git
cd appointment-booking-qa-lab
```

From that repository folder:

```powershell
./scripts/setup.ps1
docker compose --env-file .env -f infra/compose.yaml up -d --build
```

Open **[SlotDesk](http://127.0.0.1:5187)**. Open the local `.env` file and copy only the value after `DEMO_PASSWORD=` into the password box. Pick Customer A, Customer B or Staff. All three use this local generated password. Never upload `.env`.

Linux/WSL: run `bash scripts/setup.sh`, then the same Docker command. Docker supplies Python, PostgreSQL and the built frontend; no host Python is required. First start downloads the pinned images/dependencies. Rerunning setup preserves an existing `.env`.

## Five-minute hands-on demo

1. Sign in as **Customer A**. Expect available times for **Device setup / Maya Hassan**, with dates explicitly in **Africa/Cairo**.
2. Click a time, then **Review appointment**. Check the service, provider and time in the summary. Nothing is reserved yet.
3. Click **Confirm booking**. Expect a success message with a reference number and your confirmed appointment in **My appointments**. Newest bookings appear first; five records are shown per page.
4. Click **Appointment details** to see its reference and UTC instant. Reload, open **My appointments** and select **Confirmed** if necessary: the booking is stored in PostgreSQL.
5. Click **Reschedule**, choose another time, review, then **Confirm reschedule**. Expect the same reference with the new time. The old time becomes available. An unavailable target leaves the original reservation intact.
6. Click **Cancel appointment**, then **Keep appointment** to dismiss the confirmation. Open it again and click **Confirm cancellation**. Expect a cancellation message. Select **Cancelled** to inspect the record. The time can be booked again.
7. Sign out and sign in as **Customer B**. Customer A's bookings are absent. Sign in as **Staff** to inspect all customers' schedules and filter by provider, date and status. Staff cannot book on a customer's behalf.

See the [detailed click guide](docs/CLICK-GUIDE.md), [test cases](qa/manual/test-cases.md), and [verification record](docs/VERIFICATION.md).

## Run the checks

Install Node.js 24 and npm for the QA tools. They are not needed on the host just to run the Dockerized demo. After starting Docker, install project-local QA tools and browser binaries:

```powershell
$env:APPIUM_SKIP_CHROMEDRIVER_INSTALL='1'
npm ci --ignore-scripts
npm --prefix frontend ci
npx playwright install chromium firefox
npm run verify
```

Linux: use `APPIUM_SKIP_CHROMEDRIVER_INSTALL=1 npm ci --ignore-scripts`; CI also installs browser system dependencies with `npx playwright install --with-deps chromium firefox`.

`npm run verify` builds/checks TypeScript and formatting, starts isolated QA services, runs backend lint/pytest, the real Postman CLI collection, all three Playwright projects, SQL invariants, and small k6 smoke/load/contention experiments. It exits nonzero on failure and explicitly lists Appium/Jira as not run. The PowerShell/bash wrappers are `scripts/verify-local.ps1` and `scripts/verify-local.sh`.

Automated checks use **slotdesk_test**, **http://127.0.0.1:5188** and **http://127.0.0.1:8188**. Your interactive demo uses **slotdesk**, **5187** and **8187**. PostgreSQL has no host port. Never point performance checks at another service. QA users and data are fictional; cancelled run records can accumulate in the QA database, which is separate from your demo.

Individual commands and Android prerequisites: [testing guide](docs/TESTING.md). Importable files: [Postman collection](qa/api/postman/slotdesk.postman_collection.json) and [credential-free environment](qa/api/postman/local.postman_environment.json).

## How it works

The browser calls relative `/api` URLs through nginx. FastAPI authenticates opaque two-hour tokens (only their SHA-256 digests are stored) and verifies Argon2 password hashes. SQLAlchemy transactions write appointments into PostgreSQL. A partial unique index on confirmed `slot_id` reservations enforces availability; integrity conflicts return HTTP 409 after rollback. Alembic manages schema changes. No real email, payments, AI or external calendars are involved.

Maya Hassan and Omar Nabil offer **Device setup**. Lina Adel offers **Design consultation**. All appointments last 30 minutes. Seed adds 21 days of fictional slots in Cairo at 09:00, 10:00, 11:00, 13:00, 14:00 and 15:00. Only future confirmed appointments can change. Repeating cancellation returns the existing cancelled record without changing anything. Staff schedules sort by appointment time; customer lists sort by most recently booked first.

API documentation: [local OpenAPI](http://127.0.0.1:8187/docs) and [API guide](docs/API.md). [Requirements matrix](docs/REQUIREMENTS-MATRIX.md) · [interview notes](docs/INTERVIEW-NOTES.md) · [actual defect records](qa/defects/README.md).

## Useful commands and troubleshooting

```powershell
# Status and project logs
docker compose --env-file .env -f infra/compose.yaml ps
docker compose --env-file .env -f infra/compose.yaml logs --tail 40 api migrate
# Add future slots again without deleting existing appointments
docker compose --env-file .env -f infra/compose.yaml run --rm migrate
# Stop only this project, preserving its volume
docker compose --env-file .env -f infra/compose.yaml --profile qa down
```

If the app cannot connect, start Docker Desktop and wait for the engine, then rerun start. If the password fails, use the value from this repository's `.env`, not a test-tool token. If dates have no times, choose another provider/date or rerun seed for fresh dates. If you change `.env` after initial seeding, existing account hashes are preserved: restore the original password; setup does not reset accounts. After two hours, sign in again. For an occupied port, inspect the owner before changing this project's loopback mappings and matching documentation. The project never requires deleting other Docker volumes.

This is independent portfolio work informed by the [Nilerobot Junior QA Engineer advert](https://nilerobot.com/careers/junior-qa-engineer), with no employer affiliation. Actual verification and external prerequisites are recorded separately; no native Android/iOS testing or ISTQB certification is claimed.
