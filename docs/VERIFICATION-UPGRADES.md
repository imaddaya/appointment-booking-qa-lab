# Waitlist verification — 23 December 2026

- Python 3.13.18 in the existing local application image; PostgreSQL 18.6 in an isolated local cluster, with separate `slotdesk` and `slotdesk_test` databases on port 55461.
- `PYTHONPATH=src DATABASE_URL=<dedicated slotdesk_test> pytest -q`: **35 passed**. New checks cover FIFO offer progression, duplicate join protection, owner isolation, held slots disappearing from normal availability, expiry, concurrent acceptance/retry and one confirmed booking. Existing booking/account/scheduling tests passed too.
- Ruff checks passed for application source, new test and frozen Alembic revision 005.
- Frontend `npm run build` and `npm run format:check`: passed with Node 24.21.0.
- `cd frontend; node scripts/verify-waitlist.mjs`: passed against the real API/UI on ports 5112/3112. A synthetic Customer A reservation was joined by Customer B in the browser, cancelled by A, offered to B, accepted and verified after reload. This created actual database records; no external email or provider calls were made.
- Desktop screenshot reviewed and the actual short recording retained. Existing broader web/mobile/Firefox suites were not rerun for this upgrade; their historical results are not new evidence.

The browser script uses the dedicated seeded synthetic accounts (`a@example.test` / `b@example.test`) and `DEMO_PASSWORD`; never point it at valued booking data. API/UI URLs are configurable. Offer expiry is enforced at acceptance; queue advancement happens on the documented application interactions, not an external delivery job. Offers can become ineligible after provider hours/service edits; acceptance revalidates current availability and does not overbook.

Service-change regressions: 4 waitlist tests passed, including archived-service and removed-duration offers being rejected at acceptance and cancelled on queue refresh. The complete PostgreSQL regression suite passed: **37 tests**.
