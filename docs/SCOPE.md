# Scope and decisions

SlotDesk is one fictional support/design business's appointment workspace and QA portfolio, independent of the support-ticket project. The owner authorized the real-life expansion after the original QA-lab implementation.

Current requirements are saved in [PRODUCT-SPEC.md](PRODUCT-SPEC.md), with 24 feature groups, role permissions and explicit policy limits. [Feature test coverage](SCENARIO-COVERAGE.md) maps the implemented behavior to automated checks. [CLICK-GUIDE.md](CLICK-GUIDE.md) is the owner walkthrough; [VERIFICATION.md](VERIFICATION.md) records actual execution.

- Customer registration, profile/time zone/password; own booking descriptions, allowed session lengths, review, persistence, rescheduling, cancellation and soft removal.
- Individual providers: assigned bookings, contact details, joining instructions, weekly local hours, split windows, buffers, closed/custom date exceptions and post-session outcomes.
- Staff: all business appointments, search/filters, assisted booking, moves/cancellations with reasons, service/catalog lifecycle and provider account/service assignment lifecycle.
- UTC instants, selectable worldwide IANA zones and daylight saving checks; 60-minute lead/change deadlines and 90-day horizon.
- PostgreSQL interval exclusions and transaction locks protect variable-duration reservations; schedule versions and reservation validation protect hours edits.
- In-app updates, actor history and preserved service/provider snapshots; customer removal does not destroy the business record.
- Separate demo and QA databases, local generated secrets, additive migrations and loopback web/API ports. No database truncation/reset to make tests pass.
- Real PostgreSQL pytest, SQL, Postman CLI, browser/phone-emulation and modest local k6 checks; source-controlled scenarios and genuine defect evidence.
- Appium Android Chrome implementation/preflight remains available. Actual Android verification depends on SDK/device access; phone viewport emulation is distinct.
- Real Jira use is verified in QA Testing (KAN): three retrospective defect records have regression evidence and Done transitions; KAN-7 tracks owner acceptance. See JIRA.md. No owner profile/CV edits are part of this expansion.

External delivery integrations (email/SMS, payments, video hosting, third-party calendars), a multi-business marketplace and native mobile apps are separate future scope. Jira is QA/issue tracking, not the appointment engine.

Topology: React/nginx 5187 → FastAPI internal8000/direct8187 → PostgreSQL slotdesk. QA is 5188/8188 and slotdesk_test on the same project-only network. PostgreSQL has no host port.
