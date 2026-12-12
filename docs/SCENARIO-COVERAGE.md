# Scenario coverage

These scenarios were saved before implementation. The automated checks below exercise real PostgreSQL transactions unless an explicit browser outage/latency boundary or injected backend clock is named. Exact execution/source/results are in VERIFICATION.md. This is not a claim that every scenario was separately performed by hand.

| Scenarios | Evidence |
|---|---|
| S01 descriptions/durations/persistence | V01; B01; Postman P05/P06/P11a; W01/W10 |
| S02–S04 provider overlap, racing customers and a customer's conflicting sessions | V02/V03/V04; database range constraint and direct-SQL rejection; B06; W04; k6 contention |
| S05 moving a booking and keeping the original on failure | V15/V23; B05; W01/W13; transfer clears previous provider's joining details |
| S06 cancellation/release/retry | B04; V20; Postman P12/P13; W01 |
| S07–S08 soft removal and retained business history | V13; Postman P17a/P17b/P17c; W10 |
| S09 staff assistance and recorded reasons | V15; W13 |
| S10 weekly hours and session fitting | V06/V07; W10 |
| S11–S12 closed/custom dates and safe removal | V08/V09; W10 |
| S13–S14 buffers, overlapping windows and session-end limits | V06/V10 |
| S15 viewer zones preserve the instant and local date grouping | V11; W11 |
| S16 daylight saving gaps/folds | V12 with injected 2027 New York clock; real PostgreSQL candidate instants; repeated browser labels carry offsets |
| S17–S19 catalog creation, archive, snapshots and retirement safeguards | V05/V16/V17; W10 |
| S20 provider privacy and role limits | V05/V14/V15; B03/B07; W02/W10 |
| S21 one-hour change boundary and operator reasons | V20; W13 reason validation; UI eligibility/explanation |
| S22 instructions, HTTPS link and relevant updates | V14/V15; Postman P11d/P11f/P11g; W10 |
| S23 completed/no-show after the end | V19 with injected clock; premature and unauthorized attempts rejected |
| S24 version conflicts and booking/hours races | V21/V22; independently synchronized requests, one compatible committed result |
| S25 registration without privilege escalation | V18; W14 |
| S26 password/session revocation and recovery | V18; B08; Postman P18/P19; W07/W14 |
| S27 outages, busy state and stale results | W03 explicit503, W04 competing real customer, W08 held availability, W12 held search |
| S28 scoped filters, search and paging | B07; W05/W06/W12/W13; SQL interval/owner/history invariants |

W01–W14 run in Chromium, Firefox and Pixel 7 viewport emulation. V01–V23 includes two parametrized DST cases; with B01–B09, this is 33 backend cases. Actual Android/Appium execution remains a separate prerequisite. Jira issue creation/evidence/transitions were subsequently verified; see JIRA.md.
