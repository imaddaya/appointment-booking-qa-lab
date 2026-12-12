# Observed defects and Jira records

These reports document observed application defects, their fixes and regression coverage.

| ID | Finding | Severity / priority | Jira state | Regression |
|---|---|---|---|---|
| [D01](D01-seed-sequences.md) | Explicit seed IDs leave database sequences behind. | Major / P1 | [KAN-4 — Done](https://imadeddindaya.atlassian.net/browse/KAN-4) | PostgreSQL backend fixtures/tests; migration002 and seed. |
| [D02](D02-hidden-booking.md) | Past filter hides a newly confirmed appointment. | Moderate / P1 | [KAN-5 — Done](https://imadeddindaya.atlassian.net/browse/KAN-5) | W05 in Chromium, Firefox and phone emulation. |
| [D03](D03-time-picker-formatting.md) | Repeated time formatting blocks the booking UI. | Major / P1 | [KAN-6 — Done](https://imadeddindaya.atlassian.net/browse/KAN-6) | W01/W08; date-limited memoized rendering. |

Each report includes reproduction steps, expected and actual behaviour, severity, the fix and retest evidence. [Jira records](../../docs/JIRA.md) link the three retrospective reports and verified Done transitions.

The [CSV](jira-import.csv) is an exportable fixture. The recorded Jira issues were created through the connector rather than the CSV importer.
