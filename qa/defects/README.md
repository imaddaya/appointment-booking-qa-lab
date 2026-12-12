# Observed defects and Jira records

These are defects actually observed during this independent portfolio build. The owner authorized Jira onboarding after the application walkthrough phase.

| ID | Finding | Severity / priority | Jira state | Regression |
|---|---|---|---|---|
| [D01](D01-seed-sequences.md) | Explicit seed IDs leave database sequences behind. | Major / P1 | [KAN-4 — Done](https://imadeddindaya.atlassian.net/browse/KAN-4) | PostgreSQL backend fixtures/tests; migration002 and seed. |
| [D02](D02-hidden-booking.md) | Past filter hides a newly confirmed appointment. | Moderate / P1 | [KAN-5 — Done](https://imadeddindaya.atlassian.net/browse/KAN-5) | W05 in Chromium, Firefox and phone emulation. |
| [D03](D03-time-picker-formatting.md) | Repeated time formatting blocks the booking UI. | Major / P1 | [KAN-6 — Done](https://imadeddindaya.atlassian.net/browse/KAN-6) | W01/W08; date-limited memoized rendering. |

**Jira use is verified.** These historical fixed defects were entered through the Atlassian connector, given fresh regression evidence and transitioned to Done. The onboarding retest passed33 PostgreSQL/backend cases and9 browser cases. [Jira workflow and commands/evidence](../../docs/JIRA.md) explains the records and their provenance.

The owner walkthrough remains open as [KAN-7](https://imadeddindaya.atlassian.net/browse/KAN-7). Other user/sample records were preserved. No independent colleague review, manual owner acceptance or earlier Jira activity is claimed.

The [CSV](jira-import.csv) is retained as a portable fixture; it was not imported during this connector-based onboarding. Do not import it as new records into KAN and duplicate the existing issues. An authorized CSV import can map Summary/Description/Issue Type/Priority/Labels in Jira; for an update workflow, use the real issue keys and validate the import preview first.

Read and practise explaining D02 using your own words and the recorded evidence. The factual Jira workflow can be demonstrated on the board without inventing employer experience.
