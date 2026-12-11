# Manual cases and execution status

The [CSV](test-cases.csv) includes prerequisites, data, detailed steps, expected results and execution status for each case. These are reproducible manual designs; automated equivalents are evidence for the application, not a claim that someone clicked through every case manually.

| ID | Requirement / group | Priority | Check and expected result | Actual manual result / related evidence |
|---|---|---|---|---|
| M01 | R01 / smoke | P1 | Wrong password shows an error; correct password/Enter signs in. | Not run manually; W03, P01 and B08 passed. |
| M02 | R02 / smoke | P1 | Review then confirm a free future slot; reload retains one appointment. | Not run manually; W01, P05/P06 and B01 passed. |
| M03 | R04 / regression | P1 | Free target reschedules; occupied target preserves original on 409. | Not run manually; W01, P11 and B05 passed. |
| M04 | R03 / regression | P1 | Keep leaves booking unchanged; cancellation releases it for rebooking. | Not run manually; W01, P12/P13 and B04 passed. |
| M05 | R05 / regression | P1 | Two customers compete; exactly one 201/one 409 and one active SQL row. | Not run manually; B06, W04, k6 contention and Q01 passed. |
| M06 | R06 / functional | P1 | B cannot see/change A's booking, including direct API requests. | Not run manually; B03/B07, P08, W02 and Q02 passed. |
| M07 | R07 / functional | P1 | Customer has no staff controls/access; staff filters and totals agree. | Not run manually; W02, P10/P16 and B03 passed. |
| M08 | R08 / regression | P1 | Past/equal-now slots and incompatible services rejected. | Not run manually; B02 uses an injected clock. |
| M09 | R09 / regression | P1 | UTC instant displays as Cairo time in a Los Angeles browser. | Not run manually; W02/B01/Q03 passed. |
| M10 | R10 / regression | P2 | Six records page 5+1; filter resets page; booking after Past remains visible. | Not run manually; W05/W06/B07; real defect D02. |
| M11 | R11 / regression | P1 | Outage/latency/conflict recover; current choices survive. | Not run manually; W03/W08 explicit network controls, W04 real conflict. |
| M12 | R01 / regression | P1 | Revoked/expired session returns to login and recovers. | Not run manually; W07/B08/P18-P19 passed. |
| M13 | R12 / visual | P2 | Desktop and phone form/list remain readable without overflow. | Actual screenshot inspection E01; automated overflow assertion W03. |
| M14 | R13 / Android Chrome | P2 | Actual Appium booking/reload/cancel on Android. | Blocked by missing SDK/adb/device; not substituted with viewport emulation. |

Use the [owner click guide](../../docs/CLICK-GUIDE.md) for the simplest hands-on route. Record your own date/result when you execute a designed case; do not replace “not run manually” merely because the automated equivalent passed.
