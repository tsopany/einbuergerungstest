# Phase 9: Update button instead of forced reload

**Goal:** a new build never reloads a page on its own. The user gets it by tapping "Neue Version – neu laden" or by reloading the page, whichever comes first. What is on screen (the verdict on the question page, a half-read list) is never thrown away.

## Today (since 2026-12-01, see [01-offline.md](01-offline.md) "Updates")

- `client/public/sw.js`: the new worker calls `skipWaiting()` once its precache is complete, then `activate` deletes the caches of older builds and `clients.claim()` takes over every open page.
- `client/src/lib/worker.ts`: `controllerchange` on a page that already had a controller sets `outdated`.
- `client/src/App.vue`: a watcher on `outdated`, the route name and `progress.syncing` calls `location.reload()` as soon as the page is outdated, not on the exam page, and no reset or outbox send is running.

## Change

Keep the worker side as it is; only the page side changes.

- **Worker (`sw.js`): unchanged.** The new worker still takes over at once. A takeover only means the next document load comes from the new build. The open page keeps running its old JS, which is safe:
  - The client has no lazy chunks (no dynamic `import()` in `client/src`), so the old page never fetches an old hashed asset.
  - Pictures keep their names across builds and are in the new cache.
  - Waiting workers (the pre-2026-12-01 model) are not brought back. With a waiting worker a plain reload does **not** bring the new version (the old worker keeps the only tab), which is the reason "on reload" works only with the takeover.
- **New version on reload:** follows from the takeover. Once the new worker controls the page, any reload, a new tab or a reopened PWA gets `shell.html` from the new cache. Nothing to build.
- **Button:** `App.vue` drops the auto-reload watcher and shows `<button class="primary update">` with "Neue Version – neu laden" while `outdated` is true:
  - Hidden on the exam page (route `exam`), as before 2026-12-01. It shows again once the exam page is left.
  - Disabled while `progress.syncing` is true, so a reload cannot cut a reset or an outbox send in half. Keep the `syncing` flag and its store specs.
  - A tap calls `location.reload()`. No `postMessage`, no `skipWaiting` message handler.
- **Layout:** bring back `.update` (fixed, bottom centre) and `.app-footer.lifted` (bottom padding while the button shows, so it never covers the footer links), and the i18n key `app.update: 'Neue Version – neu laden'`.
- **`worker.ts`:** unchanged (`outdated`, the hourly `registration.update()`).

## Timing to know

A deploy reaches an open page only when the browser checks `/sw.js`: at every page load and every hour (`CHECK_EVERY_MS`). The first reload after a deploy can still show the old build while the new worker precaches the pictures; the button appears when it has taken over, and the next reload is the new build.

## Specs

- `test/App.spec.ts`:
  - No reload when `outdated` turns true; the button appears.
  - The button is hidden on the exam page and shows once the route changes away from it.
  - The button is disabled while `syncing` is true and enabled after it.
  - A tap calls `location.reload()` once.
  - The footer has `lifted` exactly while the button shows.
- `test/lib/worker.spec.ts`: unchanged (first install does not set `outdated`, a takeover does).
- `test/_build/sw.spec.ts`: unchanged (`skipWaiting` after the precache, no `message` handler).

## Docs in the same change

- `01-offline.md`, "Updates": the new worker takes over at once, the page shows "Neue Version – neu laden", a reload brings the new build, no automatic reload.
- `07-seo.md`, "Known, not fixed": the note on installed workers points here.
- `README.md` table: phase 9 row.

## Left as it is

- No reload on the next in-app navigation (route change). It would be invisible to the user but still drops page state such as the question list's open row, and the button plus a manual reload cover it.
- Pages still running a build from before 2026-12-01 (old `worker.ts` without `outdated`) show nothing; they get the new build on their next reload.
