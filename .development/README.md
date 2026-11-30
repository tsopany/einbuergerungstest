# Development plans

Work after the first build (`PLAN.md`). Each phase ships on its own: `pnpm check` green, then a push to `main` deploys.

| # | Plan | Status |
|---|---|---|
| 1 | [Offline support](01-offline.md) | built, manual checks and Caddy headers open |
| 2 | [All Bundesländer](02-states.md) | built, 460 questions verified, manual checks open |
| 3 | [Search highlighting](03-search.md) | planned |

Phase 1 comes first because phase 2 makes the catalogue bigger (460 questions, more pictures), and the offline cache must cover all of it. Phase 2 then only adds files to an offline cache that already works.

Both phases overturn rows in `PLAN.md` §0 ("Offline: Not supported", "Question set: 300 + 10 NW") and the out-of-scope list in §9. Update those rows in the same change that ships each phase.
