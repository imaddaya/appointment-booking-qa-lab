# Observed defects and Jira handoff

These reports describe defects actually observed during this build. They are portfolio records, not employer/team experience.

| ID | Finding | Severity / priority | State | Regression |
|---|---|---|---|---|
| [D01](D01-seed-sequences.md) | Explicit seed IDs leave database sequences behind. | Major / P1 | Fixed and retested locally. | B01–B09 fixture inserts; migration 002 and seed. |
| [D02](D02-hidden-booking.md) | Past filter hides a newly confirmed future booking. | Moderate / P1 | Fixed and retested locally. | W05 in Chromium, Firefox and phone emulation. |

| [D03](D03-time-picker-formatting.md) | Repeated time formatting blocks the booking UI. | Major / P1 | Fixed and retested locally. | W01/W08; date-limited memoized rendering. |

**Jira execution: pending, deferred by owner.** No issue keys or transitions are claimed. The [CSV](jira-import.csv) is ready for later import into a Jira project the owner controls. In Jira's browser interface, a project administrator can import external CSV, map Summary/Description/Issue Type/Priority/Labels, select the agreed project and review the preview before importing. Leave any unsupported optional fields unmapped. Record the actual issue keys/links and retest status in these Markdown files afterward. No Jira application download is required for a hosted Jira workspace.

The owner should reproduce D02, read its evidence and practise explaining the diagnosis in their own words before using it as a personal bug story.
