# Reproduce the checks

Use Node 24 and Docker Desktop. Dependencies are project-local; Python and PostgreSQL run in pinned containers. Start from the repository root. `npm ci --ignore-scripts`, `npm --prefix frontend ci` and `npx playwright install chromium firefox` prepare local QA. Linux runners also need `--with-deps` for browser installation.

## One command

`npm run verify` runs every available non-device check. The PowerShell/bash wrappers are `./scripts/verify-local.ps1` and `bash scripts/verify-local.sh`. Readable output and a nonzero exit code signal failures; `.local/verification.json` records check status and pending device work and separately recorded external Jira evidence. A failed check stops the run. QA and demo identities/ports are fixed separately in Compose; pytest and SQL reject the demo database.

## Individual commands

```powershell
# Start both independent app entry points and migrate/seed their databases
docker compose --env-file .env -f infra/compose.yaml --profile qa up -d --build
# Backend behavior on PostgreSQL, with only run-specific fixtures
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps -v "${PWD}/backend:/app" qa-api pytest -q
# Lint and format
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps -v "${PWD}/backend:/app" qa-api sh -c "ruff check src tests migrations && ruff format --check src tests migrations"
npm --prefix frontend run build
npm --prefix frontend run format:check
# Actual Postman CLI, not Newman; runtime environment remains local
npm run postman
# All web projects, or just Chromium smoke
npm run test:web
npm run test:web -- --project=chromium
# Readable SQL; failures are nonzero
Get-Content qa/sql/invariants.sql | docker compose --env-file .env -f infra/compose.yaml exec -T db psql -U slotdesk -d slotdesk_test -v ON_ERROR_STOP=1
# Modest local k6 experiments
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps k6 run -e VUS=1 -e DURATION=3s -e SUMMARY_NAME=k6-smoke /scripts/read.js
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps k6
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps k6 run /scripts/contention.js
```

Linux uses the same commands, replacing `${PWD}` with `$(pwd)` in bind mounts, and SQL with `docker compose ... exec -T db psql -U slotdesk -d slotdesk_test -v ON_ERROR_STOP=1 < qa/sql/invariants.sql` (replace `...` with `--env-file .env -f infra/compose.yaml`). Linux setup records the host UID/GID for the k6 bind mount; the verification runner also selects the current host UID/GID and requires fresh metrics-only report files. No database deletion/reset is needed.

Postman documentation consulted: [local collection runner](https://learning.postman.com/docs/postman-cli/postman-cli-collections/postman-collection-run), [authentication/configuration](https://learning.postman.com/docs/postman-cli/postman-cli-authenticate-and-configure). The wrapper runs the installed Postman CLI's JS entry point with `collection run`, local paths and `--reporters cli`; no login is requested and no cloud workspace is used. Do not add a cloud API key. `.local/postman.env.json` contains the local password and is ignored by Git. In the desktop Postman app, if installed, import the committed collection/environment, select the environment and set `demoPassword` locally, then run P01 and P02. The desktop-app import is **not yet executed**; actual CLI assertions are the API-testing evidence.

Playwright uses one worker and zero retries because the account-based scenarios intentionally share the dedicated QA seed accounts. W06 provisions six bookings and cancels only its own IDs in `finally`; W04 cleans its competitor's exact ID. Successful UI scenarios cancel their own bookings. Historical cancelled QA records remain for inspection. A failed UI run may leave its own reservation; do not clear unrelated demo data. Keep performance and browser suites sequential. W03 and W08 explicitly stub only outage/latency boundaries; normal booking endpoints use the real API/database. Browser timezone is America/Los_Angeles while the initial demo profile displays Cairo; W11 changes to Tokyo and verifies the instant stays fixed. V12 covers New York daylight saving gaps/folds. Phone coverage is viewport emulation.

Failed traces/screenshots live in `.local/playwright-results`; use `npx playwright show-trace PATH_TO_TRACE`. Traces may include local credentials from login traffic: keep them local. Hosted CI uploads only sanitized check/k6 summaries, never `.env`, Postman runtime environments or traces.

## Android Chrome / Appium

Actual device execution is **blocked** on this laptop: Java exists, but no Android SDK/adb or ready device was found. Appium/UiAutomator2/WebdriverIO are project-local and the TypeScript suite was checked; this does not count as a device session. iOS is outside scope.

Before any large installation, choose either an existing Android phone with Chrome and USB debugging, or an Android emulator. SDK/platform tools and an emulator image need several GB; virtualization is required for an emulator. Nothing needs to be exposed publicly. When the owner is ready:

1. Install/configure Android SDK platform tools and set `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) and PATH to its `platform-tools`. Confirm `adb devices` lists the chosen device as `device`, not unauthorized/offline. Set `ANDROID_UDID` if more than one is connected.
2. Ensure Java, Android Chrome and a ChromeDriver executable with a matching major version are available. Set `CHROMEDRIVER_PATH` to that file. No automatic unreviewed ChromeDriver download is enabled.
3. Start the QA services above. Emulator: use `http://10.0.2.2:5188`. Connected phone: run `adb -s DEVICE_ID reverse tcp:5188 tcp:5188`, set `ANDROID_WEB_URL=http://127.0.0.1:5188`; undo with `adb -s DEVICE_ID reverse --remove tcp:5188`. All device API traffic stays relative `/api` on that same QA origin.
4. In PowerShell:

```powershell
$env:APPIUM_HOME=Join-Path $PWD '.appium'
npx appium driver install --source=local "${PWD}/node_modules/appium-uiautomator2-driver"
npm run mobile:preflight
# In this terminal, start the server only after preflight passes:
npx appium --address 127.0.0.1 --port 4723
# In a second terminal with ANDROID_UDID/ANDROID_WEB_URL/CHROMEDRIVER_PATH set:
npm run mobile
```

Linux: `export APPIUM_HOME="$PWD/.appium"`; register with `npx appium driver install --source=local "$PWD/node_modules/appium-uiautomator2-driver"`. The runner reads `.env` locally. Record Android/Chrome/device versions, the actual command/result and `.local/mobile/android-booking.png` after a real run. Do not describe preflight or phone viewport tests as Appium verification.

## Performance interpretation

k6 only accepts this project's QA API addresses. The read load uses 5 virtual users for 30 seconds over services, availability and the customer's list. The smoke version is 1 VU/3 seconds. The separate two-request contention experiment must record exactly one 201 and one expected 409; the pytest barrier test provides the stronger independent-connection race guarantee. Only the booking request's response callback treats 409 as expected, so nominal errors remain failures. The learning budgets (p95 <1 second, nominal failures <1%) catch obvious regressions on this local stack and do not imply production capacity. Setup uses the 21-day seed; teardown cancels the exact contended reservation.

## Jira

Real Jira issue creation, evidence updates and Done transitions are verified in QA Testing (KAN). [JIRA.md](JIRA.md) and [the defect records](../qa/defects/README.md) link KAN-4–KAN-6 and the fresh33 backend/9 browser regression results. KAN-7 is the separate owner walkthrough. The ordinary verify command does not call Jira; access to the owner’s workspace is not required to run local/CI checks. The CSV was retained as a portable fixture and was not imported during connector-based onboarding.
