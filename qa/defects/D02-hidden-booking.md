# D02 — Past filter conceals a successful new booking

- Requirement: successful changes reflect server state; filters/pagination remain usable (R10).
- Environment: running nginx/React/FastAPI/PostgreSQL QA stack; Chromium; Customer A.
- Severity: Moderate (booking saves, but the customer cannot see it in the resulting list). Priority: P1 (core workflow is confusing).
- State: fixed and retested; Jira KAN-5 is Done.

Steps observed:

1. Sign in as Customer A and open My appointments.
2. Change Period to Past.
3. Open Book an appointment, choose a future available slot, review and confirm.
4. Read the success message and inspect the resulting list.

Expected: the new reference appears in an appropriate upcoming/confirmed view. Actual: the success message said confirmed, but the retained Past filter excluded the new record. A regression run against the existing app failed with:

```text
W05 new booking stays visible after a Past filter
Locator: getByTestId('appointment-50')
Expected: visible
Error: element(s) not found
1 failed
```

Original local diagnostic: `.local/past-filter-red.log` (ignored); this sanitized excerpt preserves the observed result. The numeric reference belongs only to that historical run.

Fix: booking/rescheduling success selects My appointments, Upcoming, Confirmed and page 1. Customer results sort by newest creation/id so older cancelled records do not bury the confirmation. Staff schedules retain chronological order. See the `feat: implement SlotDesk booking and staff workflows` commit, [frontend](../../frontend/src/main.tsx) and [API list ordering](../../backend/src/slotdesk/api.py).

Regression: [W05](../web/booking.spec.ts), with exact created reference, plus W01 and W06 for persisted reload, cancelled records and filter/page behavior. Final results are recorded in [verification](../../docs/VERIFICATION.md). Earlier harness failures from selecting an arbitrary first card, or revoking a token before page bootstrap completed, were investigated separately and not counted as new application bugs.


## Jira onboarding follow-up · 2026-12-12

[KAN-5](https://imadeddindaya.atlassian.net/browse/KAN-5) was created as a retrospective Bug in QA Testing (KAN). Fresh retests passed33 PostgreSQL/backend cases and9 browser cases (W01/W05/W08 across three projects); evidence was saved and the real To Do → Done transition was verified. [Workflow and provenance](../../docs/JIRA.md) · [Sanitized evidence](../../docs/evidence/jira-verification.json). No earlier Jira history or newly discovered failure is implied.
