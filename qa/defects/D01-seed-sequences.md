# D01 — seeded reference IDs collide with later inserts

- Requirement: repeatable seed, real PostgreSQL fixtures and isolated tests (R14).
- Environment: Windows/Docker, PostgreSQL 17, initial Alembic schema, seed with services 1/2 and providers 1/2/3.
- Severity: Major (new database inserts fail). Priority: P1 (blocks repeatable QA setup).
- State: fixed and retested; Jira pending.

Reproduction observed: apply migrations and run seed, then run pytest fixtures that insert a service/provider without an explicit ID. Expected: PostgreSQL allocates the next unused ID. Actual: sequence still allocates an already seeded ID; PostgreSQL raises UniqueViolation, and the initial pytest run reported **3 passed, 5 setup errors**.

Diagnosis: manually supplied primary keys do not advance a PostgreSQL sequence. Seed now advances both reference sequences after the explicit inserts flush. Migration [002](../../backend/migrations/versions/002_seed_sequences.py) repairs existing databases; seed also handles fresh databases and subsequent runs.

Fix: see the `feat: implement SlotDesk booking and staff workflows` commit, [seed](../../backend/src/slotdesk/seed.py) and migration 002. Regression: all backend tests create default-ID services/providers in dedicated `slotdesk_test` fixtures; they pass after repeated seed/migration runs. The original failing diagnostic was observed in the build's command output; no original raw log file is committed. No deliberately broken commit was introduced to recreate the failure.

Evidence: [verification](../../docs/VERIFICATION.md). No claim of an independent reviewer or a Jira transition.
