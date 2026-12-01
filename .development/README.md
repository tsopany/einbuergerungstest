# Development plans

Work after the first build (`PLAN.md`). Each phase ships on its own: `pnpm check` green, then a push to `main` deploys.

| # | Plan | Status |
|---|---|---|
| 1 | [Offline support](01-offline.md) | built, Cloudflare rule done; phone install test open, cache purge and `curl` checks after the deploy |
| 2 | [All Bundesländer](02-states.md) | built, 460 questions verified, manual checks done |
| 3 | [Search highlighting](03-search.md) | built |
| 4 | [Mobile and tablet layout](04-layout.md) | built, checked at 375, 390 and 768 px |
| 5 | [Question list paging](05-paging.md) | built (20 per page, state questions in a second table) |
| 6 | [Impressum instead of Rechtliches](06-impressum.md) | built; street address and phone still missing |
| 7 | [SEO: public, prerendered catalogue pages](07-seo.md) | built; Caddy 404 and `/p/*` shell rules and the post-deploy checks open |
| 8 | [One ad slot](08-ad.md) | planned, after 6 and 7 |
| 9 | [Update button instead of forced reload](09-update-button.md) | planned |

Phase 1 comes first because phase 2 makes the catalogue bigger (460 questions, more pictures), and the offline cache must cover all of it. Phase 2 then only adds files to an offline cache that already works.

Both phases overturn rows in `PLAN.md` §0 ("Offline: Not supported", "Question set: 300 + 10 NW") and the out-of-scope list in §9. Update those rows in the same change that ships each phase.
