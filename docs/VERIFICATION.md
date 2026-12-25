# Verification

Current waitlist release checks and dependency limitations are in [upgrade verification](VERIFICATION-UPGRADES.md#release-verification--25-december-2026). Source-specific historical results follow.

## Earlier verified revision

[Hosted run 49016074079](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/49016074079) passed on source `d2ad6a9aa9eb83cd460fa166339984411a2bbf8f`. [Current checks](https://github.com/imaddaya/appointment-booking-qa-lab/actions) show subsequent revisions.

| Check                                                | Observed result                                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Frontend TypeScript/build, Prettier and backend Ruff | Passed                                                                                              |
| pytest with PostgreSQL                               | 33 passed                                                                                           |
| Postman CLI                                          | 32 requests, 35 assertions, zero failures                                                           |
| Playwright                                           | 42 passed: 14 scenarios across Chromium, Firefox and Pixel 7 emulation                              |
| SQL invariants                                       | Passed: appointment intervals, provider/customer overlap, roles, offering compatibility and history |
| k6 smoke, read and booking contention                | Passed the configured budgets; contention expects one successful reservation and one conflict       |

The backend tests include concurrent booking, interval overlap, atomic rescheduling, role permissions, availability versions, buffers, time off and daylight saving boundaries. Browser scenarios use the application API and PostgreSQL; explicit latency/outage tests control those particular boundaries.

## Interface and data checks

The expanded interface completed 40 responsive checks across eight views at 320, 393, 768, 1024 and 1440 pixels. [Local evidence](evidence/real-life-verification.json) records those checks and follow-up phone/catalog scenarios. The existing two demo appointments retained their references, times and status through additive migrations.

[Desktop booking](screenshots/desktop-booking.png) · [Provider availability](screenshots/desktop-availability.png) · [Staff catalog](screenshots/desktop-catalog.png) · [Phone booking](screenshots/phone-booking.png)

## Defects and regression evidence

- [D01](../qa/defects/D01-seed-sequences.md): seeded IDs did not advance database sequences.
- [D02](../qa/defects/D02-hidden-booking.md): a retained Past filter concealed a new booking.
- [D03](../qa/defects/D03-time-picker-formatting.md): repeated time-label formatting stalled the availability picker.

[Three Jira records](JIRA.md) preserve a defect-reporting exercise with verified issue transitions. The complete reports and tests are available in this repository.

## Reproduce the checks

Follow [README setup](../README.md#start-locally), install the QA dependencies and browser binaries, then run:

```powershell
npm run verify
```

The command builds and starts the services, runs formatting/type checks, backend and API tests, browser workflows, SQL assertions and k6 scenarios. It exits nonzero on failures and saves sanitized summaries. [Individual commands](TESTING.md).

The interactive application uses `slotdesk` on web/API ports 5187/8187. Automated checks use the separate `slotdesk_test` database on 5188/8188. Runtime secrets, traces and backups remain ignored.

## Scope

Phone checks use browser emulation. No physical Android/iOS test session is included in these results. k6 measurements are small controlled portfolio experiments, not production-capacity certification. Automated checks do not certify accessibility or every possible manual interaction.

Earlier source-specific results remain in [frontend evidence](evidence/frontend-verification.json), [initial local evidence](evidence/local-verification.json), [expanded local evidence](evidence/real-life-verification.json) and Git history. Run counts and measurements refer to their recorded revisions.
