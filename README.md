# SlotDesk · Appointment Booking QA Lab

An appointment workspace and QA portfolio by Imadeddine Dayeh. Customers describe a problem and book a suitable session. Providers publish their working hours, manage time off and prepare for assigned appointments. Staff maintain services and providers, assist customers and coordinate the business schedule.

React · TypeScript · Vite · FastAPI · Pydantic · SQLAlchemy · Alembic · PostgreSQL · pytest · Postman CLI · Playwright · k6 · Docker Compose · GitHub Actions · Jira. Android Chrome automation uses Appium/UiAutomator2/WebdriverIO; actual device execution requires an Android SDK/device. **[Real Jira records and workflow](docs/JIRA.md)** track three verified historical defects and the owner walkthrough.

![Running booking screen](docs/screenshots/desktop-booking.png)

[Feature inventory and role permissions](docs/PRODUCT-SPEC.md) · [28 real-life scenarios](docs/REAL-LIFE-SCENARIOS.md) · [Step-by-step click guide](docs/CLICK-GUIDE.md) · [Observed verification](docs/VERIFICATION.md)

## Start locally

### 1. Download this version

Install **Git** and **Docker Desktop**, and start Docker Desktop with Linux containers. The application itself runs inside Docker; host **Node.js 24 and npm** are needed only for the QA commands below.

This expanded version is currently on `codex/real-life-booking` ([draft PR #3](https://github.com/imaddaya/appointment-booking-qa-lab/pull/3)), rather than the default main branch. In a new parent folder, run:

```powershell
git clone --branch codex/real-life-booking --single-branch https://github.com/imaddaya/appointment-booking-qa-lab.git
cd appointment-booking-qa-lab
```

If you already have the author's working copy, use it as it is; do not replace its files, reset its branch or overwrite its `.env`.

### 2. Start the application

From the repository root in PowerShell:

```powershell
./scripts/setup.ps1
docker compose --env-file .env -f infra/compose.yaml up -d --build
```

### 3. Sign in and try the roles

Open **[SlotDesk](http://127.0.0.1:5187)**. The sign-in screen has six demo accounts. Copy the value after `DEMO_PASSWORD=` from your local `.env` file into Password. Never upload that file. You can also create a customer account with your own password.

| Sign-in | What the role does |
|---|---|
| Customer A / `a@example.test` | Books and manages only their own appointments. |
| Customer B / `b@example.test` | A separate customer, useful for checking privacy and occupied times. |
| Maya / `maya@example.test` | Provider for Device setup; sets her hours and handles her assigned bookings. |
| Omar / `omar@example.test` | Another Device setup provider with his own hours and bookings. |
| Lina / `lina@example.test` | Design consultation provider. |
| Staff / `staff@example.test` | Business-wide schedule, customer assistance, catalog and provider administration. |

Linux/WSL: use the same clone commands, then run `bash scripts/setup.sh` (requires OpenSSL), followed by the same Docker command. Docker supplies Python, PostgreSQL and the built frontend. Setup preserves existing secrets and accounts. Migrations preserve existing appointments; the seed does not overwrite edited services or working hours.

The first build may take several minutes while Docker downloads dependencies. Open the web address only after the services start. To inspect startup, run `docker compose --env-file .env -f infra/compose.yaml ps` and check the API's [readiness endpoint](http://127.0.0.1:8187/api/ready). A successful response is `{"status":"ready"}`. Start with Customer A, then try Maya and Staff using the table above.

This is a local website on **your** computer. No public URL, private Jira access, Android SDK or access to the author's laptop is required to use it. Appium's device prerequisites apply only to its separate mobile test suite.

## A real-life walkthrough

1. Sign in as **Customer A**. Choose Device setup, Maya and **60 minutes**. Write: “My laptop loses Wi-Fi every ten minutes. Please check the adapter and explain repair options.” Choose an available date/time.
2. Click **Review appointment**. Check the full start/end, duration, provider, description and time zone. Click **Confirm booking** to reserve it. Expect a reference and the appointment in My appointments.
3. Open **Appointment details**. The description is prominent; joining instructions and history are here. UTC timestamps are available under a separate technical disclosure.
4. Sign out and sign in as **Maya**. My schedule contains her assigned booking. In its details, add joining instructions. **Availability** manages her weekly windows, lunch breaks, buffers and date exceptions.
5. As **Customer B**, inspect the same provider/date. A's reserved interval is unavailable, including overlapping start times. B cannot see A's details. Omar may have a free time instead.
6. As **Staff**, inspect all business appointments, book for an existing customer, or move/cancel with a reason. Services & providers creates and edits offerings and provider accounts. New providers need working hours before anyone can book.
7. As A, read **Updates**, reschedule, cancel or **Delete appointment**. Deletion hides it from A and cancels an eligible future reservation; staff retain the history. Change the display time zone in **Account** without moving the actual appointment.

The [detailed guide](docs/CLICK-GUIDE.md) explains every click, expected result and reason, including the provider's first-time setup.

## Booking rules

- Service-approved durations: **15–120 minutes**, in 15-minute steps. Initial services offer 30/60 or 30/45/60 minutes.
- Book **1 hour to 90 days ahead**. Customer rescheduling/cancellation closes one hour before the start. Staff/providers can cancel nearer a future start with a reason.
- Provider-local weekly hours, up to four windows/day; empty days are closed. Dated closed/custom exceptions override weekly hours. Buffers are 0–60 minutes.
- Provider, customer and buffer overlap checks run inside transactions. PostgreSQL's GiST exclusion constraint protects confirmed provider intervals even when their start times differ.
- Availability edits cannot strand confirmed appointments. Schedule versions prevent one editor silently overwriting another.
- Users select an IANA display time zone. Provider working zones are separate. UTC instants stay fixed across viewing-zone and daylight saving changes.
- Providers/staff add joining instructions and record completed/no-show outcomes after a session ends. Customer-authored descriptions, booking snapshots and history remain distinct.
- Lists show five appointments, or ten notifications/exceptions/catalog records per page. Search and filters have cancellation guards against stale responses.

This version serves one business. In-app updates are implemented; email/SMS, payments, video hosting and multi-business tenancy are separate future integrations. Jira tracks QA work in the owner’s QA Testing project; [KAN-4–KAN-6](docs/JIRA.md) record the verified defects and KAN-7 tracks owner acceptance.

## Run verification

```powershell
$env:APPIUM_SKIP_CHROMEDRIVER_INSTALL='1'
npm ci --ignore-scripts
npm --prefix frontend ci
npx playwright install chromium firefox
npm run verify
```

Linux: use `APPIUM_SKIP_CHROMEDRIVER_INSTALL=1 npm ci --ignore-scripts`; CI installs browser system dependencies with `npx playwright install --with-deps chromium firefox`.

Verification builds/checks TypeScript and formatting, starts demo and isolated QA services, runs Ruff/pytest against PostgreSQL, the Postman CLI collection, Chromium/Firefox/Pixel 7 browser checks, SQL invariants and modest k6 smoke/read/contention tests. Failures exit nonzero. Device execution and the separately verified Jira workflow are explicitly recorded outside the automated command.

Interactive demo: database **slotdesk**, web **5187**, API **8187**. Automated tests: **slotdesk_test**, web **5188**, API **8188**. PostgreSQL has no host port. QA records never appear in the interactive demo. Raw traces, credentials, backups and runtime environments stay ignored under `.local/`.

[Testing commands](docs/TESTING.md) · [API guide](docs/API.md) · [Local OpenAPI](http://127.0.0.1:8187/docs) · [Postman collection](qa/api/postman/slotdesk.postman_collection.json) · [Defect evidence](qa/defects/README.md)

## Troubleshooting and stopping

```powershell
docker compose --env-file .env -f infra/compose.yaml ps
docker compose --env-file .env -f infra/compose.yaml logs --tail 40 api migrate
# Stop this project and preserve its data volume:
docker compose --env-file .env -f infra/compose.yaml --profile qa down
```

If the app cannot connect, wait for Docker Desktop's engine and rerun start. If a date has no available times, try another duration/provider/date and check the provider's working hours and exceptions. Seed extends the candidate cache on startup without resetting your catalog or schedule. If you changed an account's password, use its new password; changing `.env` does not reset account hashes. Expired sessions require signing in again.

Independent portfolio work informed by the [Nilerobot Junior QA Engineer advert](https://nilerobot.com/careers/junior-qa-engineer), with no employer affiliation. No native Android/iOS testing or ISTQB certification is claimed.
