# SlotDesk

A full-stack appointment workspace for customers, providers and staff. Customers book and manage sessions, providers publish working hours, and staff coordinate the schedule and service catalogue.

**React · TypeScript · Vite · FastAPI · PostgreSQL · SQLAlchemy · Alembic · Docker Compose**

## Start locally

Install Git and Docker Desktop, then start Docker Desktop with Linux containers. In PowerShell:

```powershell
git clone https://github.com/imaddaya/appointment-booking-qa-lab.git
cd appointment-booking-qa-lab
./scripts/setup.ps1
docker compose --env-file .env -f infra/compose.yaml up -d --build
```

Open **http://127.0.0.1:5187**. Copy the `DEMO_PASSWORD` value from your local `.env` into the sign-in form. Setup preserves existing secrets and accounts. On Linux/WSL, replace the setup command with `bash scripts/setup.sh` (requires OpenSSL).

| Role     | Demo account                                                  | Main workflow                                   |
| -------- | ------------------------------------------------------------- | ----------------------------------------------- |
| Customer | `a@example.test`, `b@example.test`                            | Book and manage their own appointments          |
| Provider | `maya@example.test`, `omar@example.test`, `lina@example.test` | Set availability and manage assigned sessions   |
| Staff    | `staff@example.test`                                          | Coordinate appointments, services and providers |

## Try it step by step

This animated screen tour uses captured screens from the running demo. The full-size images below show the controls in detail.

![SlotDesk booking and availability screen tour](docs/screenshots/walkthrough.gif)

### 1. Choose a service and time

Sign in as **Customer A**. Choose a service, provider, duration and date. Enter a short description and select an available time. The confirmation panel shows the provider, duration and display time zone.

![Customer choosing a service, provider and available time](docs/screenshots/desktop-booking.png)

### 2. Review and confirm

Click **Review appointment**, check the session details, then **Confirm booking**. Open **My appointments** to view the reference, joining instructions and history. Use the appointment controls to reschedule or cancel an eligible future booking.

### 3. Set working hours

Sign in as a provider to manage their availability, or as **Staff** to choose a provider. Open **Availability** to set weekly windows, breaks, buffers and dated exceptions, then save the working hours.

![Weekly working hours and date exceptions](docs/screenshots/desktop-availability.png)

### 4. Coordinate the business

As **Staff**, open **Services & providers** to maintain offerings and provider accounts. New providers need working hours before customers can reserve their time. Use the staff schedule to inspect or manage appointments.

[Full click guide](docs/CLICK-GUIDE.md) · [Role permissions](docs/PRODUCT-SPEC.md)

## Scheduling and data

- Service-approved durations from 15 to 120 minutes in 15-minute steps.
- Bookings from one hour to 90 days ahead, with transactional overlap checks and a PostgreSQL exclusion constraint.
- Provider-local working hours with IANA time zones; appointment instants are stored in UTC.
- Atomic rescheduling, joining instructions, completed/no-show outcomes, in-app updates and appointment history.
- Customer, provider and staff permissions enforced by the API.

The demo serves one business. Interactive data uses database `slotdesk`, web port `5187` and API port `8187`; automated QA uses a separate `slotdesk_test` database and ports `5188`/`8188`.

## Verify the application

Host Node.js 24.22.1 or newer within 24.x and npm are needed for these commands:

```powershell
$env:APPIUM_SKIP_CHROMEDRIVER_INSTALL='1'
npm ci --ignore-scripts
npm --prefix frontend ci
npx playwright install chromium firefox
npm run verify
```

Linux: prefix the root install with `APPIUM_SKIP_CHROMEDRIVER_INSTALL=1`. The verification command checks formatting, TypeScript, Python/API tests, PostgreSQL invariants, Postman requests, Playwright browser flows and k6 scenarios.

[Testing commands](docs/TESTING.md) · [Verification record](docs/VERIFICATION.md) · [Defect reports and regression evidence](qa/defects/README.md) · [API guide](docs/API.md)

## Stop or inspect

```powershell
docker compose --env-file .env -f infra/compose.yaml ps
docker compose --env-file .env -f infra/compose.yaml logs --tail 40 api migrate
docker compose --env-file .env -f infra/compose.yaml --profile qa down
```

Stopping this way preserves the data volume. API readiness: http://127.0.0.1:8187/api/ready. Interactive API documentation: http://127.0.0.1:8187/docs.

## Waitlist and cancellation offers

Customers can open **Waitlist & offers**, choose a service/provider and join a reserved time. The queue keeps the order of entry. Cancellation or rescheduling releases the original time and gives the earliest eligible customer a 30-minute in-app offer (ending no later than 60 minutes before the session). Accept books the session; Decline or expiry passes the time to the next eligible entry. Refresh offers to check updates. No email or external notification is sent.

Active offers reserve the provider interval, including its buffer, from normal booking/rescheduling. The same customer cannot join the same active queue twice. Provider/customer row locks and the existing unique confirmed-slot constraint serialize competing accepts and bookings. Retrying an accepted offer returns the same appointment. Staff/provider permissions and existing appointment history are retained.

Offers advance during cancellation/rescheduling, waitlist refresh, normal booking attempts, or leaving a queue. This local demo has no always-on notification worker. An expired offer cannot be accepted; a client should refresh before trying again. Customers whose own bookings conflict are skipped when offers are allocated.

![An actual cancellation offer in the customer workspace](docs/screenshots/waitlist/offered-slot.png)

[Watch join, offer and acceptance](docs/screenshots/waitlist/waitlist-offer.webm)

Apply the additive Alembic migration with the existing setup/migrate workflow. Native UI development may set `API_URL` to a dedicated backend address; the existing default remains available. See [upgrade verification](docs/VERIFICATION-UPGRADES.md) for the actual test commands and boundaries.

Review follow-up: acceptance rechecks that the service is active and the offered duration is still allowed. Queue advancement cancels invalid waiting/offered entries and releases their holds.

The Android QA tooling currently has known development-dependency advisories; see [dependency scope and release checks](docs/VERIFICATION-UPGRADES.md#release-verification--25-december-2026). These tools are separate from the served application. Real-device verification remains separate from browser emulation.
