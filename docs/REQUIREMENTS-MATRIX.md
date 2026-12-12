# Original QA-lab requirements and evidence

This table records the original release. Current behavior and expanded coverage are defined by [PRODUCT-SPEC.md](PRODUCT-SPEC.md), [SCENARIO-COVERAGE.md](SCENARIO-COVERAGE.md) and the latest section of [VERIFICATION.md](VERIFICATION.md). Original Cairo/fixed-slot references below are historical.

Source: owner's project brief and [Nilerobot Junior QA Engineer advert](https://nilerobot.com/careers/junior-qa-engineer). This is independent portfolio practice. Results and hosted links are in [VERIFICATION.md](VERIFICATION.md); manual case designs are not all manually executed.

| ID | Behavior / skill | Implementation | Executed evidence / remaining boundary |
|---|---|---|---|
| R01 | Hashed passwords, expiring/revocable login, recovery | backend api/db; frontend login | B08; P01/P07/P15/P18/P19; W03/W07. |
| R02 | Select compatible service/provider, review, book, persist | frontend main; API book; predefined slots | B01; P02–P06; W01; M02 design. |
| R03 | Cancel eligible own appointment, repeat harmlessly, release slot | API cancel; UI confirmation | B04; P12/P13; W01 including keyboard dialog; M04 design. |
| R04 | Atomic reschedule; original retained on conflict | API transaction/rollback | B05 verifies old slot in PostgreSQL; P11; W01 success. |
| R05 | One active booking per slot under concurrency | PostgreSQL partial unique index; IntegrityError→409 | B06 barrier across independent connections with SQL count; Q01; W04; k6 separate 201/409 experiment. |
| R06 | Customer ownership on list/detail/change | Auth and owned checks | B03/B07; P08; W02; Q02. |
| R07 | Staff schedule, filters and totals; role protection | staff=true API; staff UI | B03; P10/P16; W02; M07 design. |
| R08 | Past/equal-now/incompatible slots rejected | valid_slot; injected db.now | B02 frozen-clock boundary and mismatch; W01 normal future path. |
| R09 | UTC storage, explicit Cairo display across host timezones | timestamptz; Intl Africa/Cairo | B01; Q03; W02 with browser America/Los_Angeles. Manual DST transition exploration pending. |
| R10 | Five-per-page UI, filters, visible successful changes | API pagination; UI state | B07; W05/W06; actual defect D02; M10 design. |
| R11 | Loading/empty/errors, stale response cancellation, conflict recovery | AbortController; busy controls; error UI | W03 controlled 503/retry/keyboard; W04 real conflict; W08 controlled latency; W07 revoked session. |
| R12 | Calm responsive interface, keyboard controls | React/TS/CSS; native dialog | Real PNG inspection E01; W01 keyboard Escape/focus; W03 overflow. Phone coverage is emulation, not hardware. |
| R13 | Appium Android Chrome mobile-web workflow | qa/mobile; UiAutomator2; WebdriverIO | TypeScript compile and driver registration completed. Actual Android run BLOCKED: SDK/adb/device/ChromeDriver required. |
| R14 | Repeatable setup, migrations, separate test DB | compose; Alembic; seed; test_database guard | Fresh initial start, repeated migrations/seed, B01–B09; real D01 fixed. Demo data not truncated. |
| R15 | Real PostgreSQL behavior and SQL verification | backend/tests; qa/sql/invariants.sql | B01–B09; Q01/Q02 hard fail on violations; Q03/Q04 inspect times/released slots. Atomic preservation checked inside B05. |
| R16 | Postman requests/assertions, reusable fixtures | qa/api/postman; scripts/postman.mjs | Actual CLI 19 requests/22 assertions, local-only environment. Desktop Postman import not run: app unavailable. |
| R17 | Playwright TypeScript web automation | qa/web | 9 scenarios × Chromium/Firefox/phone emulation (27 checks); W09 covers password visibility, date arrows and filter reset. Zero retries; normal requests real; outage/latency stubs explicit. |
| R18 | Manual/exploratory QA artifacts | qa/manual CSV/Markdown/charters | M13 visual inspection and script-assisted E01/E02 observed; other manual designs visibly not manually run. |
| R19 | Small local performance experiments | qa/performance | k6 smoke/read/contention, actual metrics in verification; local learning budgets, no capacity claims. |
| R20 | Genuine defect reporting and Jira | qa/defects reports + CSV | D01/D02 observed, fixed and retested. Real Jira import/transitions pending by owner decision. |
| R21 | Git, GitHub, CI, documentation | feature branch/history/PR; .github/workflows/qa.yml | Local meaningful milestones and full checks; actual publication/hosted results linked in VERIFICATION.md. No simulated colleague review. |
| R22 | Health/readiness and typed API schemas | FastAPI response models; health/ready | B09 real ready query plus explicitly controlled failure boundary; OpenAPI and API.md. |

Current Jira follow-up: [KAN-4–KAN-6 and workflow evidence](JIRA.md) verify real issue creation/status transitions; KAN-7 tracks the owner walkthrough. The original R20 row above describes the earlier release.

Technology pointers: React/TypeScript/Vite → frontend; FastAPI/Pydantic/SQLAlchemy → backend/src; Alembic → backend/migrations; PostgreSQL → infra/compose.yaml and qa/sql; Docker Compose → infra; pytest → backend/tests; Postman → qa/api; Playwright → qa/web; Appium/UiAutomator2/WebdriverIO → qa/mobile; k6 → qa/performance; GitHub Actions → .github/workflows. iOS/native testing and ISTQB are outside scope and not claimed.
