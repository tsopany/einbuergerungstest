# Phase 2: All 16 Bundesländer

**Goal:** a new user picks a Bundesland right after the first sign-in. Practice, statistics and the mock exam use the 300 general questions plus the 10 questions of that state. The state can be changed in Einstellungen at any time, and earlier answers are kept.

**Ship when:**

- `shared/questions.json` holds 460 questions (300 general + 16 × 10 state), every key verified against the BAMF site.
- A fresh account is sent to the state picker before it reaches `/`.
- Switching from NW to BY in Einstellungen changes the questions offered, the "x / 310" counts and the 3 state questions in a new exam. Switching back to NW shows the NW history unchanged.
- The existing account opens on NW with no prompt.

## Where things stand

NW is built in at these places:

| Place | What |
|---|---|
| `shared/ids.ts` | `ID` regex `NW-(\d{1,2})`, `QUESTION_IDS` (300 + `NW-1..10`), `QUESTION_COUNT = 310` |
| `shared/question.ts` | `images` regex `(?:NW-)?…`, `questionsSchema.length(QUESTION_COUNT)` |
| `data/build/build.mjs` | keeps only `stateCode === "NW"`, `PICTURE_IDS`, position mapping Aufgabe 301–310 → NW-1..10, text of `verification.md` |
| `data/build/scrape-bamf.mjs`, `bamf_raw/` | scraped with Nordrhein-Westfalen selected |
| `client/src/stores/progress.ts` | `QUESTION_IDS` for summary, weakest, readiness, picker, `buildExam` |
| `client/src/views/Home.vue`, `Question.vue` | `QUESTION_COUNT` as the total |
| `api/src/services/exams.ts` | `checkShape` counts `part === "state"` but doesn't check the three are from one state |

Building blocks already there: `user_meta (user_id, key, value jsonb)` holds per-user settings, the api already validates ids with `isQuestionId`, and `shared/` is the one place both api and client learn the catalogue from.

## Decisions (recommended)

| Topic | Recommendation |
|---|---|
| Ids | Keep `<CODE>-<n>` with the official two-letter codes: BW BY BE BB HB HH HE MV NI NW RP SL SN ST SH TH. `NW-1` stays valid, so stored answers and exams need no migration. |
| Where the choice lives | Server, `user_meta` key `state`, so it follows her across devices. Cached in the offline snapshot from phase 1. |
| Existing users | Migration sets `state = "NW"` for every user that exists today, which is how they have been practising all along. |
| Answers of another state | Kept. The stats and the picker read only the current state's ids, so switching back restores the old picture. "Fortschritt zurücksetzen" still deletes everything. |
| Changing state offline | Needs the network in this phase: the select is disabled offline. Queue it later only if it's ever needed. |
| Exam validation | The three state questions must all come from one state. It doesn't have to be the current state, so switching state during a running exam can't break the hand-in. |

## Steps

### 2.1 Dataset: 460 questions (done)

- `scrape-bamf.mjs`: take the state as an argument. For each of the 15 other states, select it on the start page and save Aufgabe 301–310 to `bamf_raw/<CODE>/301.html…310.html`. That is 150 page loads, with polite delays as before. The general pages 1–300 don't depend on the state and are not scraped again.
- `build.mjs`:
  - keep `part == "general"` plus all 16 `stateCode`s;
  - hard check 300 + 16 × 10;
  - map Aufgabe 301–310 → `<CODE>-1..10`, confirmed by the option texts as now;
  - find the picture questions from the extracted images instead of the hard-coded `PICTURE_IDS`, and check that every picture question has its files.
- `verification.md` gets one section per state (verified count, repo key ≠ BAMF key, text mismatches).
- `client/public/images/` gains the state pictures; coats of arms are common.
- **Tests:** `shared/test/questions.spec.ts` covers 460 questions, 10 per state, one key each, and every image file present.

### 2.2 `shared/`: state-aware ids (done)

- `ids.ts`:
  - `STATES = [{code: "BW", name: "Baden-Württemberg"}, …]` (16, in alphabetical order of the German names);
  - `type StateCode`;
  - `idNumber(id)` returns `{part, number, state?}`, with the regex `^(?:(\d{1,3})|([A-Z]{2})-(\d{1,2}))$` and the code checked against `STATES`;
  - `questionIds(state): string[]` (300 general + that state's 10);
  - `QUESTION_COUNT_PER_STATE = 310`, and `CATALOGUE_COUNT = 460` for the schema;
  - drop `QUESTION_IDS`, so every caller has to choose a state and the compiler finds each one.
- `compareIds`: general first, then by state code, then by number.
- `question.ts`: the images regex becomes `^(?:[A-Z]{2}-)?\d{1,3}-[1-4]\.png$`, the schema length becomes `CATALOGUE_COUNT`, and a refine checks that a state id names a known state.
- `buildExam(ids, rng)` stays the same, because the caller passes `questionIds(state)`. `stats.ts` and `picker.ts` stay the same too, since they already take `ids`.
- **Tests:**
  - `idNumber` accepts `BY-10` and rejects `XX-1`, `BY-11` and `BY-0`;
  - `questionIds("BY")` has 310 ids, none from NW;
  - `buildExam(questionIds("HH"))` gives 3 state questions, all `HH-*`.

### 2.3 api (done)

- **Migration `007_state.sql`:**

  ```sql
  insert into user_meta (user_id, key, value) select id, 'state', '"NW"' from users on conflict do nothing;
  ```

- **`GET /api/me`** returns `state: StateCode | null`.
- **`PUT /api/me/state`** takes `{state}`, validated by zod against `STATES`, and upserts into `user_meta`.
- **`checkShape`:** the 3 state ids must share one state code. Error code `invalid_exam` as before.
- `deleteAccount` already cascades through `user_meta`, so nothing to add there.
- **Tests (`pnpm real` too):**
  - `PUT` with an unknown code gives 400;
  - `GET /api/me` after a `PUT` shows the new code;
  - an exam with `NW-1, BY-2, BY-3` gives `invalid_exam`;
  - the migration gives NW to an existing user and leaves a later `PUT` alone.

### 2.4 Client: picking and changing the state (done)

- `auth.user.state` comes from `/api/me`. Add `setState(code)` to the auth store (PUT, then update `user`). `demo.ts` answers the same two routes in memory.
- **New view `client/src/views/State.vue` at `/p/bundesland`:**
  - "In welchem Bundesland legen Sie den Test ab?", the 16 states as a list of buttons, and a short note that it can be changed later in Einstellungen;
  - after choosing, go on to `next` or `/`.
- **`requireAuth`:** a signed-in user with `state === null` going to any `auth` route other than `/p/bundesland` is redirected there with `next`.
- **`progress.ts`:**
  - `const ids = computed(() => questionIds(auth.user.state))`, used in summary, weakest, readiness, `next` and `startExam`;
  - answers are not filtered, because `deriveStates` keys by question id and the stats only look at `ids`.
- **`Settings.vue`:** a `<select>` labelled "Bundesland" above the shuffle toggle. On change it calls `setState`, and on failure it shows the existing `settings.failed` message.
- **`Home.vue` / `Question.vue`:** use `ids.length` instead of `QUESTION_COUNT`. Show the state's name next to the progress ("Nordrhein-Westfalen · 120 / 310").
- **The question page `/p/frage/:id`** still opens another state's question (for example from an old exam report), with no state check.
- **i18n:** add `state.*` keys, and `settings.state` / `settings.stateHint`.
- **Tests:**
  - **router:** `state null` → `/p/bundesland`; a set state goes on to the page asked for;
  - **State view:** choosing BY calls the PUT and navigates to `next`;
  - **Settings:** changing the select calls `setState` and shows an error on failure;
  - **progress:** with state BY, `next()` never returns an `NW-*` id and `startExam()` gives 3 `BY-*` ids;
  - **Home:** the counts follow the state.

### 2.5 Docs (done)

- `PLAN.md` §0: "Question set" becomes 300 + 10 of the chosen state; remove "other Bundesländer" from §9.
- Legal page: if it lists the stored data, add the Bundesland.

## Risks

- **BAMF site:** the state is chosen through an APEX page submit. If the session doesn't keep it, scrape each state in its own browser context. The raw pages are stored, so this happens once.
- **Image names:** the extractor may name state pictures differently (for example by catalogue number instead of `<CODE>-n`). Rename them in `build.mjs` to the `<CODE>-<n>-<k>.png` scheme before the schema check.
- **Exam in progress while the state changes:** the stored run in `examRun.ts` keeps its own `questionIds`, and `checkShape` accepts any single state. Test it once by hand.

## Built, and what is left

- `007_state.sql`, `GET /api/me` with `state`, `PUT /api/me/state`, the one-state exam check, `resetProgress` keeping the state (it used to delete all of `user_meta`).
- `shared/ids.ts` (`STATES`, `questionIds(state)`, `QUESTION_IDS` gone), the picker view `/p/bundesland`, the select in Einstellungen, state name and count on Home, the demo.
- `scrape-bamf.mjs` stores Aufgabe 301–310 of every state in `bamf_raw/<CODE>/` (NW moved there too); `build.mjs` maps them and no longer hard-codes the picture questions.
- **Dataset (done):** the BAMF pages of all 16 states are stored; `build.mjs` ran on a clone of leben-in-deutschland-app (same PDF sha256) and wrote `shared/questions.json` with 460 questions, every key verified against BAMF (460/460, per-state table in `data/verification.md`). `pnpm check` (api 175, client 310) and `pnpm real` (181) are green.
- **Open:** the manual ship-when script (new account → picker, NW → BY → NW keeps the history, a running exam while the state changes).
