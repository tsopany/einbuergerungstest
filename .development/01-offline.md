# Phase 1: Offline support

**Goal:** after one online visit, the app opens and practice works with no network. Answers given offline reach the server once the device is back online. Nothing she does offline is lost.

**Ship when:** in a browser with the network off (DevTools → Offline), a signed-in user can reload `/`, practise 20 questions, see the stats update, close the tab, come back online, and find those 20 answers in `GET /api/answers` exactly once each, with their original times.

## Where things stand

- **The catalogue is already in the client.** `shared/questions.json`, with the `correct` keys, is bundled through `client/src/lib/questions.ts`, so practice can be graded locally. The api still grades every answer it stores (`api/src/services/answers.ts`), and stays the source of truth.
- **Every read and write goes through `auth.request`** (`client/src/stores/auth.ts`). The access token lives in memory only, and the refresh cookie is httpOnly. With no network, `refresh()` fails, `requireAuth` (`client/src/router.ts`) sends her to `/p/login`, and the app is unusable.
- **The progress store** (`client/src/stores/progress.ts`) loads `answers`, `seed` and `exams` from the api on every start and caches nothing.
- **The server sets `answered_at`** (`default now()`). It cannot take the time an answer was given offline.
- **No service worker and no manifest.** Pictures are 25 files in `client/public/images/`.
- **An exam run already survives a reload** through localStorage (`client/src/lib/examRun.ts`). The exam clock and the time limit are enforced on the server (`api/src/services/exams.ts`, `GRACE_MS`).

## Decisions (recommended, confirm before step 1.3)

| Topic | Recommendation | Why |
|---|---|---|
| Service worker | Hand-written `client/public/sw.js` plus a small Vite plugin that writes the precache list (same pattern as `versionJsonPlugin` in `vite.config`) | One file, no new dependency. Switch to `vite-plugin-pwa` only if update handling turns out to be fiddly. |
| Offline store | localStorage, one JSON value per user (`offline:<userId>`) | The data is small (answers are about 30 bytes each), and the app already uses localStorage everywhere. Move to IndexedDB only if it grows past about 2 MB. |
| Sign-in offline | Trust the last signed-in user stored on the device until the network is back | The data is her own practice history. Nothing is sent while offline, and the server checks the token on every sync. |
| Mock exam offline | **Starting** an exam needs the network. An exam that was already started can be **finished** offline, and its submission is queued. | The server owns the clock, so a start can't happen offline. A queued finish carries a client `finishedAt`, which the server checks against `started_at + limit + GRACE_MS`. |
| Seed reset / account delete | Need the network: buttons disabled with a short note | Rare, destructive, and needs the server. |

## Steps

### 1.1 App shell and pictures work offline (done)

- `client/public/manifest.webmanifest` (name, `start_url: "/"`, `display: "standalone"`, icons) and a `<link rel="manifest">` in `index.html`.
- `sw.js`:
  - **Precache:** `shell.html` (the built `index.html`, kept apart since phase 7 prerenders `index.html` as the landing page), the hashed assets from the build manifest, fonts, `/images/*`, `theme-init.js`, in a cache named after `__BUILD_COMMIT__`.
  - **Fetch:** a navigation request falls back to the cached `shell.html`. A static request is served from the cache first. **`/api/*` is never cached** (network only).
  - **Activate:** delete caches from older commits.
- Register the worker in `main.ts` in production only (not in dev, demo or tests).
- **Updates:** one version only. A new worker takes over as soon as its precache is complete (`skipWaiting` in `install`), deletes the caches of older builds, and every open page reloads itself into the new build. During an exam the reload waits until the exam page is left (the run is in `localStorage`, but a reload mid-question would still be jarring), and while a progress reset or a queue send is running (`progress.syncing`), so a reset cannot meet unsent answers that are sent again after the restart. No update button. (Changed 2026-12-01; before, a new worker waited for a "Neue Version – neu laden" click, and pages could stay on an old build for days.)
- **Check before deploying:** the live CSP (checked on einbuergerung.schule) has `default-src 'self'` and no `worker-src` or `manifest-src`, so both fall back to `'self'` and nothing needs to change. Still open, in the `tsopany-vm-setup` repo: Caddy serves static files with `max-age=14400`, so `sw.js` should get `Cache-Control: no-cache` (browsers revalidate the worker script anyway, so this is belt and braces). Verify after the first deploy with `curl -sI https://einbuergerung.schule/sw.js`. The api's CSP in `api/src/plugins/security-headers.ts` covers only `/api` and is not affected.
- **Tests:** the precache-list plugin (lists every built asset and every picture), and the fetch routing as pure functions (`api` → network, navigation → shell).

### 1.2 Reading progress offline (done)

- `client/src/lib/offline.ts`:
  - `loadSnapshot(user)` / `saveSnapshot(user, {me, answers, seed, exams, savedAt})`, with a shape check like `loadRun`.
- `auth.signIn()`:
  - on a **network error** (not a 401), fall back to the stored `me` and set `offline = true`;
  - on a **401**, clear the snapshot owner and go to login as now.
- `progress.load()`:
  - online: load from the api, then save the snapshot;
  - offline: load from the snapshot.
- Show an "Offline" badge in `AppHeader.vue` from `navigator.onLine` plus the `online`/`offline` events.
- **Tests:**
  - `signIn` falls back to the stored user only on a network error, never on a 401;
  - `load` uses the snapshot only when the api cannot be reached;
  - a snapshot belonging to another user is ignored.

### 1.3 Writing offline: the outbox (done)

- **api, migration `006_offline.sql`:**
  - `answers.client_id uuid` with a unique index on `(user_id, client_id)`;
  - `answers` accepts an optional `answeredAt`, kept only if it falls within `[now - 30 days, now + 1 min]`; otherwise the server time is used.
- **`POST /api/answers`:**
  - body gains `clientId` and `answeredAt`;
  - a repeated `clientId` returns the stored result, not an error, so a retry is safe;
  - `recordAnswer` keeps computing `correct` itself.
- **Client:**
  - `record()` grades locally from `questionById` and pushes to `answers` straight away;
  - it adds `{clientId: crypto.randomUUID(), questionId, chosen, source, answeredAt}` to the outbox (own key `outbox:<userId>`, so two tabs never overwrite each other's queue), then tries to send it;
  - `flush()` sends the outbox in order, on `online`, on start, and after each `record`;
  - an item leaves the outbox only after a 2xx;
  - a 4xx other than 401, 408 and 429 drops the item and logs it, so a bad entry can't block the queue forever (a rate limit is retried).
- **Exam finish:**
  - `finishExam` queues `{examId, questionIds, answers, finishedAt}` the same way;
  - the server accepts `finishedAt` when it is ≤ now and ≤ `started_at + limit + GRACE_MS`;
  - the report screen shows the local score, computed with `scoreExam`, until the server confirms.
- **Tests:**
  - api: a duplicate `clientId` gives one row; an out-of-range `answeredAt` is replaced by the server time; a late `finishedAt` gives `exam_expired`;
  - client: an answer given offline shows in the stats at once, is sent once after `online`, survives a reload, and stays queued after a 500.

### 1.4 Polish and docs (done, manual checks open)

- In `Settings.vue`, disable reset and delete while offline. In `Exam.vue`, disable the start button with "Prüfung nur online".
- `PLAN.md` §0: replace "Offline: Not supported". `README.md`: one paragraph on how offline works.
- Manual check (open): the Ship-when script above, plus installing to the home screen on iOS Safari and Android Chrome.

## Review fixes (done)

- A failed storage write sends the answer straight away (answers) or fails the hand-in (exams); an item that cannot be taken off the queue is not resent in a loop.
- A 5xx or a network error counts as unreachable (device copy used); only a 401 signs her out.
- The client caps `finishedAt` at the exam deadline. The server still trusts the claimed time inside the limit, but refuses any finish more than 30 days after the start.
- Sign-out removes the stored snapshot (email, history) and keeps the unsent queue. The demo stores nothing.
- Reset waits for the queue lock, so a send in flight cannot outlive it. The worker precaches with `cache: 'reload'`, and a file that cannot be fetched fails the install.

- Signing out offline queues the logout (`offline:logout`) and sends it before the next sign-in and when the device is back online, so the refresh cookie cannot sign the previous user back in.
- One outbox item that always fails with a server error is skipped, not blocking: later answers still sync. `/sw.js` is looked for again every hour while the app stays open, and the first install never triggers a reload.
- The exam finish time is reported on the server's clock (server start plus time elapsed on the device), so a device clock that is off cannot make a hand-in look late.
- A session that ends for good (a 401 the refresh cannot recover) signs her out in the app and sends her to login; the queue stays and syncs after she signs in. The Google button drops a remembered sign-out. Exam answers are dated with the device clock, and a failed history reload after a hand-in no longer hides the score.
- Known, left: two tabs loading while a third syncs can show an answer twice or miss one until the next reload.

## Cloudflare

The site sits behind Cloudflare, which caches `/sw.js` (today the app's HTML fallback, `max-age=14400`). Before the first deploy add a cache rule that bypasses the cache for `/sw.js` (and `/index.html`), then purge the cache once after the deploy. Without it the worker fails to register until the stale copy expires, and every update waits up to 4 hours. Caddy should also send `Cache-Control: no-cache` for `/sw.js`.

## Risks

- **iOS Safari** may evict storage of a site that isn't installed after about 7 days without use. Encourage "Zum Home-Bildschirm" so the data stays. The outbox is sent at each start, so only answers that were never synced are at risk.
- **A stale service worker serving an old build** is the classic PWA failure. That is why the cache is named after the commit, `sw.js` is sent with no-cache, and a new build takes over by itself.
- **Two tabs flushing the same outbox:** the unique `clientId` keeps the server correct. Use `navigator.locks` (already used for refresh) around `flush()`.
