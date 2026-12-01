# Phase 5: Question list paging

**Goal:** `/p/fragen` stays short enough to scroll on a phone. The 300 general questions come 20 at a time, and the questions of a Bundesland sit in a table of their own below them.

Written after the fact: the phase was built without a plan file (commits `8b3d436`, `6ccf04f`). The address handling it extends is in [03-search.md](03-search.md), "Built later".

## Built

- **Two tables** in `client/src/views/Questions.vue`, each with its own heading:
  - "Allgemeine Fragen": the 300 general questions, `PAGE_SIZE = 20`, so 15 pages.
  - The 10 questions of one state, headed with the state's name. Her own state by default; the state select sits between the two tables and chooses any of the 16 for browsing. Not paged.
- **One search box** filters both tables. A new search goes back to page 1.
- **Pager** under the general table only, shown when there is more than one page: "Zurück", "Seite {page} von {pages}", "Weiter". The buttons are disabled on the first and last page. The count above the list adds " · Seite x von y".
- **Changing the page** closes an open general question (an open state question stays open) and moves the focus to the "Allgemeine Fragen" heading, so keyboard and screen reader users land at the top of the new page.
- **Address:** `?p=` holds the page, only above 1, written with `router.replace` (no history entries). A page that does not exist is clamped to the last one. An `?o=` (open question) without `?p=` opens the page that holds that question; an explicit `?p=` is never moved. Choosing another state keeps the page.
- **i18n** (`questions.*`): `general`, `pager` ("Seitenwahl", the nav's `aria-label`), `page`, `prev`, `next`.
- **Specs** in `client/test/views/Questions.spec.ts`: 20 rows and the page count, moving between pages, last page, back to page 1 on a new search, no pager for one page, clamping, page kept on a state change, page from an `?o=`, focus on the heading, open state question kept, page from a changed address.
- `PLAN.md` §5, screen 3, describes the two tables and `?p=`.

## Left as it is

- No page numbers to jump to, only Zurück / Weiter. 15 pages are few enough, and the search finds any question faster.
- The state table is not paged: it never has more than 10 rows.
- Phase 7 ([07-seo.md](07-seo.md)) adds a public `/fragen` with prerendered pages (`/fragen/seite/2`), since a query parameter is a weak page for crawlers. `/p/fragen` keeps `?p=`.
