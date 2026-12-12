# Jira workflow · SlotDesk QA

Jira onboarding was completed on **2026-12-12** in the owner's **QA Testing** project (`KAN`) at [imadeddindaya.atlassian.net](https://imadeddindaya.atlassian.net). The existing team-managed project/board was reused. The owner enabled the Bug work type; the Atlassian connector then created real issue records, saved evidence and performed actual workflow transitions.

## Recorded work

| Record | Type | Verified state | What it records |
|---|---|---|---|
| [KAN-4](https://imadeddindaya.atlassian.net/browse/KAN-4) / D01 | Bug | Done | Explicit seed IDs left PostgreSQL sequences behind; fixed by sequence advancement and migration002. |
| [KAN-5](https://imadeddindaya.atlassian.net/browse/KAN-5) / D02 | Bug | Done | A retained Past filter hid a newly confirmed appointment. |
| [KAN-6](https://imadeddindaya.atlassian.net/browse/KAN-6) / D03 | Bug | Done | Nested time-label formatting blocked the availability picker. |
| [KAN-7](https://imadeddindaya.atlassian.net/browse/KAN-7) | Task | To Do | Owner's own booking/provider/staff walkthrough and acceptance checklist. |

The three bugs were observed and fixed before Jira onboarding. Their descriptions identify them as retrospective records, include reproduction/expected/actual results, distinguish severity from priority, and link the existing fixes, regressions and successful GitHub run. They were created in To Do, then moved directly to Done using an available transition after fresh tests passed. No development history or earlier Jira dates were simulated.

Fresh retest source: `f264f12251f1e844f34b2937b6015882972b0524`. Backend: **33 passed** against PostgreSQL. Browser: **9 passed**, W01/W05/W08 across Chromium, Firefox and Pixel7 emulation, zero retries. Completion: **2026-12-12 20:53:28 Africa/Cairo** (18:53:28 UTC). Tests used `slotdesk_test`; the interactive demo was not changed. [Sanitized evidence](evidence/jira-verification.json) records the commands' source/results and verified issue states. Raw logs remain ignored in `.local/jira-*-retest.log`.

Previously observed full hosted verification: [GitHub run18](https://github.com/imaddaya/appointment-booking-qa-lab/actions/runs/49002674853), with33 backend cases,35 Postman assertions,42 browser checks, SQL and k6 budgets. The Jira-onboarding rerun deliberately targets the related regressions.

Reproduce the onboarding regression checks from the repository root with the QA services running:

```powershell
docker compose --env-file .env -f infra/compose.yaml run --rm --no-deps -e PYTHONPATH=/app/src -v "${PWD}/backend:/app" qa-api pytest -q
node node_modules/@playwright/test/cli.js test -c qa/web/playwright.config.ts --grep 'W01|W05|W08'
```

## Use the board yourself

1. Open [QA Testing](https://imadeddindaya.atlassian.net/jira/software/projects/KAN/boards/2). The original sample cards remain unchanged. The label `slotdesk-portfolio` identifies this project's records.
2. Open KAN-5 to read a concrete bug: reproduction steps, expected/actual behavior, fix, evidence and status.
3. Open KAN-7. Move **To Do → In Progress** when you start your own walkthrough.
4. Follow its checklist and the [click guide](CLICK-GUIDE.md). Record the result you actually observed. Automated test success does not complete this owner task.
5. For a new failure, create a Bug with a short summary, exact steps, expected result, actual result, browser/environment and a credential-free screenshot. Add `slotdesk-portfolio`; reference the related appointment/test when useful.
6. Move your walkthrough task to Done only after you finish and record its outcome. If work remains, keep it open and link the new bug.

Jira tracks project/QA work. Booking still runs locally without a Jira login. Anyone cloning the repository can run automated checks without access to this private Jira site. No Jira token, account email, password or browser trace is committed.

## Portable CSV and evidence boundaries

The existing [CSV](../qa/defects/jira-import.csv) remains a portable exchange fixture. **These records were created through the connector, not through the CSV importer.** Importing that CSV into KAN as new issues would create duplicates; use the recorded keys to locate the existing records. A deliberate CSV import can be demonstrated separately in an agreed disposable project if needed. [Atlassian's CSV instructions](https://support.atlassian.com/jira-software-cloud/docs/import-issues-into-an-existing-space-in-jira-using-csv/) describe field mapping.

Appium's actual Android-device session remains a separate prerequisite. Jira use is verified; manual owner acceptance remains open. Earlier verification artifacts retain their original pending-Jira state as dated historical evidence.
