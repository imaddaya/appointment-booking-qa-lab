# Observed verification

This record distinguishes executed checks from external prerequisites. The available non-device suites pass locally, and real Jira issue creation/evidence/status transitions are now verified. Actual Appium Android-device execution remains a separate prerequisite. Earlier pending-Jira entries below are dated historical records.

## Jira onboarding · 2026-12-12

Real Jira use is now verified in the owner's **QA Testing (KAN)** project. [KAN-4](https://imadeddindaya.atlassian.net/browse/KAN-4), [KAN-5](https://imadeddindaya.atlassian.net/browse/KAN-5) and [KAN-6](https://imadeddindaya.atlassian.net/browse/KAN-6) record the three observed historical defects, their fixes and evidence. After fresh regression checks, each was actually transitioned to **Done** and read back successfully. Records were created with the Atlassian connector; no CSV-import execution is claimed.

The onboarding retest passed **33 backend/PostgreSQL cases** and **9 browser regressions** (W01/W05/W08 × Chromium/Firefox/Pixel7 emulation, zero retries), on source f264f12251f1e844f34b2937b6015882972b0524. It completed at **20:53:28 Africa/Cairo** (18:53:28 UTC), using slotdesk_test without changing demo appointments. [Sanitized Jira evidence](evidence/jira-verification.json) records the issue keys, real transitions and test results.

The owner's own walkthrough is tracked separately in [KAN-7](https://imadeddindaya.atlassian.net/browse/KAN-7), initially To Do. It is not counted as manually passed. [Jira instructions](JIRA.md) explain the board and status changes. Appium's actual Android session remains pending; previous snapshots retain their original results.

## Real-life expansion · 2026-12-12

Review and hosted checks: [draft PR #3](https://github.com/imaddaya/appointment-booking-qa-lab/pull/3) · [current GitHub Checks](https://github.com/imaddaya/appointment-booking-qa-lab/pull/3/checks). The local evidence below is separate from the live hosted result.

The expanded application is running at **http://127.0.0.1:5187**. [24 feature groups and roles](PRODUCT-SPEC.md), [28 real-life scenarios](REAL-LIFE-SCENARIOS.md), [scenario-to-check mapping](SCENARIO-COVERAGE.md), and [the detailed click guide](CLICK-GUIDE.md) describe the current release. Earlier release results below are historical.

Full local verification completed **2026-12-12 at17:03:53 Africa/Cairo** (15:03:53UTC), on application/QA source [`eadb7d4`](https://github.com/imaddaya/appointment-booking-qa-lab/commit/eadb7d42f14c149309ac40cd5e18b4306620bb1e). Metadata records dirty:true because documentation was being written. A subsequent narrow-navigation CSS fix (`0c19591`) passed all14 phone workflows and all40 completed-layout checks. The catalog status-filter follow-up is additionally covered by W10 on all3 browser projects. [Sanitized evidence](evidence/real-life-verification.json) distinguishes these runs.

| Check | Observed result |
|---|---|
| TypeScript/build, Prettier and Ruff | Passed. |
| pytest with PostgreSQL | **33 passed**; includes different-start overlap/races, customer conflicts, schedule versions/time off/buffers, roles, snapshots, descriptions, removal, password revocation, outcomes and frozen-clock daylight saving cases. One dependency deprecation warning remains. |
| Postman CLI | **32 requests,35 assertions,0 failed**; customer/provider/staff handoff, instructions, history, privacy, removal and token revocation. |
| Playwright | **42 passed,0 retries**,14 scenarios × Chromium/Firefox/Pixel7 emulation,2.6minutes. Normal flows use real web/API/PostgreSQL; controlled outage/latency boundaries are explicit. |
| SQL | Interval consistency, provider/customer overlap, valid customer role, future offering compatibility and event-history invariants passed; failure raises with a test-database guard. |
| k6 smoke | 1VU/3s,26requests, read p95 **235.43ms**,0% unexpected failures. |
| k6 reads | 5VUs/30s,569requests, read p95 **483.13ms**,0% unexpected failures; unchanged p95<1000ms/failure<1% budgets. |
| k6 contention | Exactly **one201 and one409**,100% checks. Separate synchronized pytest races also verify the committed rows. |
| Responsive/visual | **40 checks**:8 completed views ×320/393/768/1024/1440px. Actual screenshots inspected; staff tabs were changed to readable rows on narrow screens. |
| Existing demo migration | **2 of2 appointments preserved**, with original reference/customer/service/provider/slot/start/status and30-minute durations. Backup dump remains local/ignored; no reset. |
| Running demo | All6 accounts sign in with correct roles; provider schedules and both API readiness checks pass. No demo appointments changed by these checks. |
| Appium client | TypeScript compilation passed. Actual Android session still requires SDK/adb/device/ChromeDriver; viewport emulation is separate. |
| Jira | Deferred by owner;3 genuine defect records/CSV entries prepared, with no invented issue keys/import claims. |

Performance data comes from the dedicated QA database with the initial catalog plus retained synthetic histories/archived setup fixtures. It is a modest local experiment, not a capacity certification. The interactive demo is separate and retains only the owner's existing records. Raw sign-in traces, backups and runtime tokens are not published.

Current screenshots: [booking](screenshots/desktop-booking.png), [provider hours](screenshots/desktop-availability.png), [staff catalog](screenshots/desktop-catalog.png), [phone](screenshots/phone-booking.png). D03 records the time-picker formatting slowdown found and corrected during this expansion. Jira remains the next separate phase after the owner is happy with the app.


## Earlier frontend revision — before the real-life expansion

The redesigned [screens and click guide](FRONTEND-REFRESH.md) are now in the running app. Full verification on clean source [`4e2e849`](https://github.com/imaddaya/appointment-booking-qa-lab/commit/4e2e84923864a6d5f3f71f726af517006b862e47) completed at 2026-12-11 21:53:11 UTC: **9 backend tests, 22 Postman assertions, 27 browser checks**, SQL invariants and all three k6 scenarios passed. This adds W09 for password visibility, date navigation and filter reset.

A follow-up fix [`26500a6`](https://github.com/imaddaya/appointment-booking-qa-lab/commit/26500a66cfb3faaf8d3b57a66b1d0d9fa8872173) constrains the single-column phone grids. It was rechecked with **27 passing browser checks** (41.4 seconds, zero retries) and **20 passing responsive checks** across login/booking/customer/staff at **320, 393, 768, 1024 and 1440px**. The responsive run completed at 2026-12-11 22:04:46 UTC (2026-12-12 00:04:46 Africa/Cairo). The existing Pixel 7 emulation project uses its installed device definition: **412×839 CSS pixels**. Real Android device testing remains separately blocked.

[Sanitized frontend evidence](evidence/frontend-verification.json) records the actual source IDs and results. Screenshots were inspected at desktop, phone and 320px widths, including selected-time contrast, summary labels, list actions, sign-in and staff filters. Capture makes no bookings. See [desktop](screenshots/desktop-booking.png), [phone](screenshots/phone-booking.png), and [all screens](FRONTEND-REFRESH.md). The final revision's push/PR checks run the complete suite through the committed workflow. The original publication evidence below is retained as historical evidence.

## Local source and environment

- Final local run completed: **2026-12-11 22:31:40 Africa/Cairo** (20:31:40 UTC).
- Tested application/QA source: [`e613e01b4f12acd04da3466f2d2a2d10aa79ff76`](https://github.com/imaddaya/appointment-booking-qa-lab/commit/e613e01b4f12acd04da3466f2d2a2d10aa79ff76). Its local metadata reports `dirty:true` because this verification document was still a draft; the application/QA sources were committed. [Sanitized local result](evidence/local-verification.json). An earlier full run on `0e372e3` also passed with `dirty:false`; hosted CI then tested the final source in a fresh checkout.
- Host: Windows, Intel Core i5-13420H, 12 logical CPUs, 16 GB RAM; Docker Desktop Linux containers. No production capacity or security-audit claim.
- Observed tools: Node **24.21.0**, npm **11.19.0**, Python **3.13.18**, PostgreSQL **17.10**, pytest **8.4.2**, Ruff **0.14.4**, Postman CLI **1.97.2**, Playwright **1.56.1**, k6 **2.4.0** (`dd9395906d`), Appium **4.1.0**, UiAutomator2 **10.8.1**, WebdriverIO **10.1.0**. Application dependencies and image digests are pinned in the committed manifests/lockfiles/Compose configuration.
- Application: http://127.0.0.1:5187; API/docs: http://127.0.0.1:8187/docs. QA: 5188/8188 and dedicated `slotdesk_test`. PostgreSQL remains internal.

## Executed checks

Command: `npm run verify` (PowerShell, repository root). This builds the app, applies migrations/seed and starts both demo/QA stacks before executing the suites. The command exited **0** on the source above. Individual commands are in [TESTING.md](TESTING.md).

| Check | Actual outcome | Evidence |
|---|---|---|
| TypeScript/build and Prettier | Passed | Frontend build and current code/config format checks. |
| Backend Ruff | Passed | Source/tests/migrations lint and format. |
| pytest / real PostgreSQL | **9 passed**, 1 dependency deprecation warning | B01–B09; race returns one 201/one 409 and verifies one active row; B05 checks old reservation after failed reschedule. B09 explicitly controls the database-failure boundary. |
| Postman CLI | **19 requests, 22 assertions, 0 failed** | Actual installed CLI collection run, runtime tokens/IDs, local environment; no Postman cloud login/upload. |
| Playwright | **24 passed, 0 failed, 0 retries** (32.0 seconds) | W01–W08 × Chromium, Firefox, Pixel 7 viewport emulation. Native dialog focus/Escape, persisted booking, filter/page regression, real competing customer, controlled outage/latency and revoked session. Browser timezone America/Los_Angeles; Cairo times checked explicitly. |
| SQL | Passed | Q01/Q02 return no violations and raise on failure; Q03 shows UTC/Cairo instants; Q04 inspects released slots. B04/B05 assert release/atomic preservation at the relevant transaction boundaries. |
| k6 smoke/read/contention | Passed | Measured results below; thresholds enforced by k6, not by weakening expected statuses globally. |
| Visual inspection | Executed | Real desktop/phone PNGs inspected; [E01](../qa/manual/exploratory-charters.md). Capture script makes no bookings. |
| Appium preparation | Driver registered; client TypeScript check passed | Local UiAutomator2 driver installation and `tsc --noEmit` on qa/mobile/booking.ts. No device session claimed. |
| Manual case files / Jira CSV | CSV parses: 14 cases and 2 observed defects | Most manual cases designed, not manually executed; see explicit per-case status. |

Raw local outputs are ignored under `.local/`: `verify-artifacts.log`, `verification.json`, `past-filter-red.log`, `mobile-preflight.log`, `k6-*.json` and browser failure traces/screenshots. Do not publish traces or runtime Postman environments: login traffic can contain local credentials. Performance reports whitelist **metrics only** and omit k6 setup tokens. Tracked files were checked against the generated local password before publication.

## Local performance experiment

The fixture contains **2 services, 3 providers and 378 predefined slots**. After the local development/verification sequence, QA held 267 appointment records (257 cancelled, 10 confirmed historical investigation records). These are separate from the clean interactive demo, which was queried and has **0 appointments**; retained QA history means this is a small local experiment, not a controlled capacity benchmark. Backend pytest fixtures clean only their own records.

| Scenario | Load | Actual result |
|---|---|---|
| Smoke reads | 1 VU, 3 seconds | 44 HTTP requests including login/logout; p95 **18.48 ms**; **13.44 requests/s**; unexpected failure rate **0%**. |
| Nominal reads | 5 VUs, 30 seconds | 1,733 HTTP requests including login/logout; average **19.97 ms**, p95 **53.50 ms**; **57.34 requests/s**; unexpected failure rate **0%**. |
| Separate contention | 2 VUs, 2 booking attempts | Exactly **1 success (201)** and **1 expected conflict (409)**; checks 100%; 7 total HTTP requests including setup/cleanup. |

Budgets: read p95 <1,000 ms, unexpected failures <1%, successful checks >99%. These deliberately modest learning budgets catch obvious local regressions. Nominal requests do not accept 409; only the separate booking call classifies its expected conflict. The pytest barrier race is the stronger synchronized concurrency test. No external site was load tested.

## Publication and hosted checks

Repository: [imaddaya/appointment-booking-qa-lab](https://github.com/imaddaya/appointment-booking-qa-lab). Feature branch: `codex/slotdesk-qa-lab`. Genuine [PR #1](https://github.com/imaddaya/appointment-booking-qa-lab/pull/1) was opened as a draft; no independent colleague review is claimed.

The [first hosted run](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/48866685837) failed before application checks because `ubuntu-latest` selected Ubuntu 26.04, unsupported by the pinned Playwright. [Fix a7bc61d](https://github.com/imaddaya/appointment-booking-qa-lab/commit/a7bc61d9dbb9016f7857644e51867a1b5db780d1) pins Ubuntu 24.04 and explicitly allows upload of only the selected sanitized summaries from the hidden `.local` directory. This does not change application behavior. [Pinned Playwright dependency definitions](https://github.com/microsoft/playwright/blob/v1.56.1/packages/playwright-core/src/server/registry/nativeDeps.ts) document its Linux support.

The [replacement run](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/48867799641) reached the application checks and caught an ambiguous browser assertion: both a success message and a loading message had role=status. [f1731ee](https://github.com/imaddaya/appointment-booking-qa-lab/commit/f1731eec227162093dec127ef0bd70eba670e731) labels the appointment update distinctly and scopes that assertion. No retry was added. The [following hosted run](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/48868548423) passed all check processes, but log inspection found k6 report writes failed with Linux bind-mount permissions. Its green process status alone was not accepted as complete artifact evidence.

[e613e01](https://github.com/imaddaya/appointment-booking-qa-lab/commit/e613e01b4f12acd04da3466f2d2a2d10aa79ff76) runs k6 with the Linux host UID/GID and makes verification fail on a missing, stale or non-sanitized report. The corrected [hosted run PASSED](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/48869444686), including fresh Linux setup/migrations, backend tests, frontend build, actual Postman CLI, all browser projects, SQL and k6. Observed: **9 backend tests**, **22 Postman assertions**, **24 browser checks** (30.2 seconds), smoke/load/contention successful. Hosted read-load p95 was **40.89 ms**, failure rate **0%**, 1,832 requests at **60.56 requests/s**. These are separate measurements from the local experiment.

Runner: Ubuntu 24.04, Node 24.22.3. Logs were inspected for summary-write errors: none remained. **Four files** were uploaded in [verification-summaries](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/48869444686/artifacts/16566972012): the check metadata plus three metrics-only reports (3,475-byte ZIP; SHA-256 `a10f28df7179550a18a387725244d9d55edf22f96a4878b740ab5cbce7cb63f5`). Credentials and traces are excluded.

## Pending prerequisites and limits

- **Actual Appium Android Chrome run: blocked.** Preflight exited 2: adb missing, ANDROID_HOME/ANDROID_SDK_ROOT unset, matching ChromeDriver path missing; no ready Android device/emulator was found. Java is available. Follow the Android section of TESTING.md after choosing a device/SDK; no large SDK/image was installed. Phone emulation does not replace this check.
- **Real Jira import/retest transitions: deferred by owner.** Actual D01/D02 reports and importable CSV are ready. Use an authorized project later and record real issue keys/links.
- **Postman desktop import/manual request: not run.** Desktop app was not found in the checked installation paths. The required actual CLI run is evidenced separately.
- Most manual functional cases are designs with passing automated equivalents; actual visual inspection is labelled. No screen-reader audit, native Android/iOS verification, ISTQB certification or employer experience is claimed.
- Dependency observations: frontend npm audit reported **0** findings; project-local QA-tool dependencies reported **11 moderate**, **0 high/critical** findings. These are recorded rather than hidden or represented as a full security audit. The compatible fixed WebdriverIO 10.1.0 was used with this host's Node version; no global Node upgrade was made.

## Actual defects and fixes

- [D01](../qa/defects/D01-seed-sequences.md): reference sequences after explicit seed IDs; initial observed pytest result 3 passed/5 setup errors. Seed and migration 002 fixed in [9fb9101](https://github.com/imaddaya/appointment-booking-qa-lab/commit/9fb9101). Regression fixture inserts now pass.
- [D02](../qa/defects/D02-hidden-booking.md): Past filter hid newly confirmed appointment; saved W05 red excerpt, then green on all browser projects. Filter/reset and list ordering fixed in [9fb9101](https://github.com/imaddaya/appointment-booking-qa-lab/commit/9fb9101).

Next owner action: open the demo on **5187**, sign in with the generated `.env` password, and follow [CLICK-GUIDE.md](CLICK-GUIDE.md). No CSV download or Jira setup is needed to test the application.
