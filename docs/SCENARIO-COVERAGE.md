# Feature test coverage

The table maps product features to automated checks. Backend checks exercise real PostgreSQL transactions unless an injected clock is named; browser outage and latency cases control those boundaries explicitly. See the [test commands](TESTING.md) and [recorded results](VERIFICATION.md).

Evidence IDs refer to the [backend booking tests](../backend/tests/test_booking.py), [backend scheduling tests](../backend/tests/test_real_life.py), [browser booking tests](../qa/web/booking.spec.ts), [browser workflow tests](../qa/web/real-life.spec.ts) and [Postman collection](../qa/api/postman/slotdesk.postman_collection.json).

| Feature | Evidence |
|---|---|
| descriptions/durations/persistence | V01; B01; Postman P05/P06/P11a; W01/W10 |
| provider overlap, racing customers and a customer's conflicting sessions | V02/V03/V04; database range constraint and direct-SQL rejection; B06; W04; k6 contention |
| moving a booking and keeping the original on failure | V15/V23; B05; W01/W13; transfer clears previous provider's joining details |
| cancellation/release/retry | B04; V20; Postman P12/P13; W01 |
| soft removal and retained business history | V13; Postman P17a/P17b/P17c; W10 |
| staff assistance and recorded reasons | V15; W13 |
| weekly hours and session fitting | V06/V07; W10 |
| closed/custom dates and safe removal | V08/V09; W10 |
| buffers, overlapping windows and session-end limits | V06/V10 |
| viewer zones preserve the instant and local date grouping | V11; W11 |
| daylight saving gaps/folds | V12 with injected 2027 New York clock; real PostgreSQL candidate instants; repeated browser labels carry offsets |
| catalog creation, archive, snapshots and retirement safeguards | V05/V16/V17; W10 |
| provider privacy and role limits | V05/V14/V15; B03/B07; W02/W10 |
| one-hour change boundary and operator reasons | V20; W13 reason validation; UI eligibility/explanation |
| instructions, HTTPS link and relevant updates | V14/V15; Postman P11d/P11f/P11g; W10 |
| completed/no-show after the end | V19 with injected clock; premature and unauthorized attempts rejected |
| version conflicts and booking/hours races | V21/V22; independently synchronized requests, one compatible committed result |
| registration without privilege escalation | V18; W14 |
| password/session revocation and recovery | V18; B08; Postman P18/P19; W07/W14 |
| outages, busy state and stale results | W03 explicit503, W04 competing real customer, W08 held availability, W12 held search |
| scoped filters, search and paging | B07; W05/W06/W12/W13; SQL interval/owner/history invariants |

W01–W14 run in Chromium, Firefox and Pixel 7 viewport emulation. V01–V23 includes two parametrized DST cases; with B01–B09, this is 33 backend cases. Actual Android/Appium execution remains a separate prerequisite. Jira issue creation/evidence/transitions were subsequently verified; see JIRA.md.
