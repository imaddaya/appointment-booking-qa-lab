# Exploratory charters and observed sessions

| Charter | Scope | Useful probes | Status |
|---|---|---|---|
| X01 | Conflicts and stale availability | Two customers reserve the same slot; retry; verify database count. | Script-assisted exploration and regression B06/W04; no independent manual two-browser session claimed. |
| X02 | Timezone boundaries | Compare UTC/Cairo/Los Angeles; freeze equality with now; try a past slot. | B01/B02/W02/Q03 executed; manual DST transition exploration not run. |
| X03 | Accounts and staff | Customer B requests A's record; staff filters all schedules; customer requests staff=true. | B03/B07/P08/P10/P16/W02 executed. |
| X04 | Phone usability | Stack, readable time list, keyboard/focus, no horizontal overflow. | E01 visual inspection and W01/W03 phone emulation; actual device blocked. |
| X05 | Failed/slow requests | Outage then retry; older availability arrives after provider change; expired session. | W03/W07/W08 executed; only explicit outage/latency requests stubbed. |

## E01 — actual visual inspection of the running app

Date: 2026-12-11. Environment: Windows host, Docker/nginx/FastAPI/PostgreSQL QA stack; Chromium desktop 1440×1050 and Pixel 7 emulation (412×839 CSS pixels, confirmed from the installed Playwright device definition). Method: `node scripts/capture-preview.mjs`, followed by actual image inspection of the resulting desktop and full-page phone PNGs. Synthetic Customer A; no booking mutations in this capture script.

Observed: desktop selection and summary are readable side by side; phone fields and summary stack; time buttons use two columns; no cramped week calendar. The timezone, duration and account are visible. Review is disabled before selecting a time. Phone page is long but has no horizontal clipping. W03 separately checks document width against viewport width. Evidence: [desktop](../../docs/screenshots/desktop-booking.png), [phone](../../docs/screenshots/phone-booking.png), [login](../../docs/screenshots/desktop-login.png).

Limitations: screenshots do not prove touch-device behavior, a screen-reader audit, every contrast ratio or a manual booking session. The Android Appium run remains blocked; phone viewport coverage is emulation.

## E02 — script-assisted functional investigation

Date: 2026-12-11. Scope: PostgreSQL seed repeatability, filters after booking, stale availability, expired tokens and slow responses. Environment: dedicated `slotdesk_test` database with real browser/API requests; zero Playwright retries.

Observed genuine defects: explicit seed IDs left service/provider sequences behind (D01); the Past filter concealed a newly confirmed appointment (D02). Investigated failures also included test assumptions about the first list card and another free time remaining on the same date, a session revoked before page bootstrap completed, and an outdated QA container during a partial rebuild. Those harness/build issues were corrected and are not represented as extra application defect discoveries.

The final regression uses exact created references, waits for initial availability before revocation, chooses another date after a full-day conflict, shares pinned images consistently between QA/demo services, and runs all browser projects without retries. Explicit 503/latency stubs are limited to W03/W08; booking and persistence remain real. See [verification](../../docs/VERIFICATION.md) for current results and [D02](../defects/D02-hidden-booking.md) for saved red-to-green evidence.

## E03 — frontend redesign inspection

Date: 2026-12-12 Africa/Cairo. Inspected the redesigned sign-in, selected-time booking summary, review, customer list and staff screenshots. The read-only capture helper also checked all four main views for horizontal overflow at five widths (320–1440px), and confirmed that mobile time selection brings the Review action into view. All 20 width/view checks passed after correcting a single-column grid's intrinsic minimum width. W09 verifies the new password/date/filter controls. All 27 browser checks passed on the final frontend source; see the latest verification section. These are script-assisted browser/layout checks, not an actual Android hardware run or a full accessibility audit.
