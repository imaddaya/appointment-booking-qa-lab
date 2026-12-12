# Jira defect records

Three SlotDesk defects were recorded in Jira with reproduction steps, expected and actual behaviour, severity, fixes and regression evidence.

| Report | Jira record | Verified result |
| --- | --- | --- |
| [D01 - Database sequences](../qa/defects/D01-seed-sequences.md) | [KAN-4](https://imadeddindaya.atlassian.net/browse/KAN-4) | Done |
| [D02 - Hidden booking](../qa/defects/D02-hidden-booking.md) | [KAN-5](https://imadeddindaya.atlassian.net/browse/KAN-5) | Done |
| [D03 - Time picker](../qa/defects/D03-time-picker-formatting.md) | [KAN-6](https://imadeddindaya.atlassian.net/browse/KAN-6) | Done |

The records were created retrospectively on 12 December 2026 after the defects were observed and fixed. Retesting passed 33 backend/PostgreSQL cases and 9 targeted browser checks across Chromium, Firefox and phone emulation. [Sanitized evidence](evidence/jira-verification.json) records the verified transitions and results.

The repository's Markdown reports contain the reproducible evidence. Jira access is not required to run the application or its tests. The [CSV fixture](../qa/defects/jira-import.csv) contains exportable report fields; the recorded Jira issues were created through the connector rather than a CSV import.
