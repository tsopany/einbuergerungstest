# Phase 3: Highlight search hits and show hits in answers

**Goal:** on `/p/fragen` she can see why a question matched. The search words are highlighted in the question text, and a row whose match is only in the answers says so.

**Ship when:**

- Typing "Bürger" highlights "Bürger", "Bürgerinnen" and "Bürgerin" in the question texts, whether she typed `buerger` or `Bürger` (`Burger` without the umlaut is out of scope, see below).
- A row where every search word is found, but at least one only in the answer options, shows a small "Treffer in Antworten" note.
- Opening such a row shows the same words highlighted inside the answers.
- A search by number highlights the number in the Nr. column and does not count as a hit in the answers.

## Where things stand

- `client/src/views/Questions.vue` holds the whole feature: two tables (the 300 general questions, 20 per page, and the 10 of the chosen state, any of the 16 can be browsed), one search box for both, a "Dein Stand" column, and a row that expands to show the four options (or pictures) and a "Beantworten" button. The correct answer is never shown there, on purpose.
- The search folds text with `fold()`: normalize NFC, lower case, `ä→ae`, `ö→oe`, `ü→ue`, `ß→ss`, then NFD with accents removed. A match is every word found in `fold(id + text + options)`.
- The folded string is **not the same length** as the original ("Bürger" becomes "buerger", one character longer), so a hit position in the folded text is not a position in the shown text.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Highlighting | Render the pieces as Vue elements, `text` / `<mark>` / `text`. Never `v-html`. | The texts come from our own JSON, but escaping stays automatic and the search text never reaches the DOM as markup or a regex. |
| Mapping hits back | `fold` returns the folded text and, for every original character, where its folded form starts. Hits in the folded text map to ranges in the original. Overlapping or touching ranges merge into one `<mark>`. | The only way to highlight in the original text when `ü` becomes `ue`. |
| Decomposed umlauts | Normalize to NFC before folding, as now, so `u` plus a combining mark is one unit and maps as one. | macOS-made text stores umlauts decomposed. |
| Hit only in the answers | A small note on the row, "Treffer in Antworten", when at least one search word matches an option and does not match the question text. Per word, not per row. | Cheap, no layout jump, and it says why the row is in the list. |
| Auto-expanding matching rows | **No.** | It fights the one-open-at-a-time behaviour and makes the list jump while typing. |
| Snippet of the matching option under the question | **No.** | Taller rows, a busier list. Opening the row already shows the answers. |
| The number | A match in the id highlights the id cell. It never counts as a hit in the answers. | Three places to match, each with its own meaning: id, question text, options. |
| Search words | Unchanged: every word must match, case and umlaut spellings (`ae/oe/ue/ss`) ignored. | Not part of this phase. |

## Steps

### 3.1 A `lib/search.ts` helper (done)

- `fold(text)` returns `{folded, starts}`: the folded text and, for each original character index, the index in the folded text where it begins. `fold` for the query only needs the folded string.
- `highlight(text, words)` returns `{text, mark}[]` pieces: finds every word in the folded text, maps each hit back through `starts` to a range in the original, merges overlapping and touching ranges, and cuts the original text at the ranges.
- `where(question, words)` returns which parts match: `{id: boolean, text: boolean, options: boolean[]}`, per word where needed so the view can tell "this word is only in the answers".
- Keep it pure, no Vue. It moves the folding out of the view and into a spec of its own (`test/lib/search.spec.ts`).
- **Tests:**
  - `ü→ue`: "Bürger" highlights the whole word when the query is `buerger`, `Bürger` or `bürger`;
  - `ß→ss`: `strasse` marks "Straße" completely;
  - two words that overlap or touch give one range;
  - a decomposed umlaut (`u` plus a combining mark) maps like a normal one;
  - no hits gives one unmarked piece, and an empty query gives the text unchanged;
  - a query made of marks or regex characters (`.*`, `(`) finds nothing and breaks nothing.

### 3.2 Show it in the list (done)

- `Questions.vue`:
  - the question text, the id cell and (when a row is open) every option render through `highlight`, with the pieces as `<mark>` or plain text;
  - a note `.hidden-hit` ("Treffer in Antworten") next to the question when a search word is found in an option and not in the text.
- `i18n.ts`: `questions.answerHit: 'Treffer in Antworten'`.
- `app.css`: `mark` in the existing tokens (a background from the theme, `color: inherit`), readable in light and dark. The note uses `muted` and the mono font like the count.
- **Tests (`Questions.spec.ts`):**
  - searching `buerger` marks "Bürger" in the question text and leaves the rest;
  - a word that is only in the options gives the note, and a word that is in the text does not;
  - mixed query: one word in the text and one only in the options gives the note;
  - opening a row with a hit in an answer marks it there;
  - the id search (`NW-8`) marks the id cell and gives no note;
  - the highlight never produces markup from a search like `<b>`;
  - an empty search shows no `<mark>` and no note.

### 3.3 Docs (done)

- `PLAN.md` §5, screen 3 ("Alle Fragen"): one line on highlighting and the note.
- `.development/README.md`: add the row.

## Built

- `client/src/lib/search.ts`: `fold` (with a start position for every original character, cached), `queryWords`, `highlight`, `matches`, `hiddenHit`. `client/src/components/Highlight.vue` renders the pieces as `<mark>` or plain text. `Questions.vue` uses it for the number, the question text and the options of an open row, and shows `.hidden-hit` ("Treffer in Antworten"). `mark` colour is the `--mark` token (light and dark).
- A hit in a picture question's "Bild n" options never gives the note, because those options are not shown as text.
- Deviations from the plan: the plan's `where()` helper became `hiddenHit()`, since the view only needed that one answer. The spelling cases moved into `test/lib/search.spec.ts`.
- `pnpm check` green (api 177, client 364). Checked by hand in the browser (demo mode), light and dark.

## Built later: keep the list when coming back from "Beantworten"

- `/p/fragen` keeps `?q=` (search), `?s=` (state, only when it differs from her own), `?o=` (open question) and `?p=` (page of the general table, only above 1) in the address with `router.replace`, so no history entries are added. The view reads them when it opens and when the address changes, and ignores a state or question that does not exist or a repeated `q`. An `?o=` without `?p=` opens the page that holds that question. Choosing another state closes an open question of the old state only; a new search goes back to page 1 and keeps the open question in view or closes it if it no longer matches.
- `scrollBehavior` returns the saved position on back, so the list comes back at the same place.

## Risks

- **Offsets are easy to get wrong.** `ü→ue` and `ß→ss` change the length, and a combining mark counts as its own character. The helper must be tested with those cases before the view uses it.
- **Performance:** the list has 310 rows and the search runs on every keystroke. Highlighting only the rows that are shown, and only the open row's options, keeps it cheap. If it ever shows, debounce the input.

## Out of scope

- **"Burger" does not find "Bürger".** Only the `ue` spelling works today, because `ü` folds to `ue`. Supporting both would mean matching two folded forms. Add it later if she asks.
- Showing the correct answer, auto-expanding rows, and snippets of matching answers (see Decisions).
