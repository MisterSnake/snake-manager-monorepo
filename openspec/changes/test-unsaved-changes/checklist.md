# Checklist

Only this repo's `snake-manager/`; no engine or API release is needed. Each line points to `tasks.md`.

`[user]` = done by the user.

**Resuming in a new session:** find the first unticked box and continue with `/opsx apply test-unsaved-changes`. Tick the box here and in `tasks.md` when each step is done and verified.

**Decided by the user (2026-12-30):** a test includes the unsaved changes of every section, not only of the tab it starts from; it is made from a copy in memory (design D1) and writes nothing to the database.

- [ ] 1. Making a draft (group 1)
- [ ] 2. Testing with it (group 2)
- [ ] 3. Full checks and browser check (3.1, 3.2)
- [ ] 4. [user] Walk-through (3.3)
- [ ] 5. Archive the change and sync its spec
- [ ] 6. [user] Merge to `main`; the site deploys on its own
