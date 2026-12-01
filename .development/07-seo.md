# Phase 7: SEO

Ships before phase 8 (one ad slot): AdSense reviews a site by crawling it, and today every route except `/p/login` and `/impressum` is behind sign-in (`meta.auth`) while the SPA ships an empty `<div id="app">`. A site whose content is all behind a Google login is rejected as "low value / no content". The public pages below are what gets the site approved.

## Open question

Public question pages show the correct answer? (Recommended: yes. The catalogue is public BAMF material and every competing site shows the answers; without them the pages are thin.)

**Goal:** someone googling "Einbürgerungstest Frage 21", "Einbürgerungstest NRW Fragen", "Wie viele Bundesländer hat Deutschland Einbürgerungstest" lands on a real HTML page on einbuergerung.schule with the question, the answer, and a button into the trainer.

## 7.1 Public content (the part that matters most)

The 460 questions are the asset. Each becomes an indexable page. All public routes live outside `/p/` (app routes stay under `/p/`, which keeps the robots rule one line).

| Route | Content | Target searches |
|---|---|---|
| `/` (signed out) | Landing: what the test is (33 Fragen, 60 Min., bestanden ab 17, 300 + 10 Landesfragen), how the trainer works, CTA "Kostenlos üben" → `/p/login`. Links to all 16 states and to `/fragen`. Signed in: the current Overview, unchanged. | einbürgerungstest, einbürgerungstest üben, einbürgerungstest online |
| `/fragen` | All 300 general questions, paged as on `/p/fragen` (20 per page, see [05-paging.md](05-paging.md)), but as prerendered paths `/fragen/seite/2` instead of `?p=2`, since query pages are weak for crawlers. | einbürgerungstest fragen, alle 300 fragen |
| `/fragen/:nr-:slug` | One question: text, picture(s) with alt text, the 4 options, the right one marked, prev/next, "Diese Frage üben" → `/p/frage/:id`. Slug from the German text (`21-wie-viele-bundeslaender-hat-die-bundesrepublik-deutschland`). | the question text itself (long tail, hundreds of queries) |
| `/bundesland/:slug` | The 10 state questions of one Bundesland (`/bundesland/nordrhein-westfalen`), each linking to its question page. 16 pages. | einbürgerungstest nrw / bayern / berlin fragen |
| `/impressum` | From phase 6. | – |

`/p/fragen` (the signed-in list with status per question) stays; the public `/fragen` is the same table without the status column. Reuse the component with a `public` prop instead of a second list.

Signed-in vs. public question: `/p/frage/:id` is the practice flow (hidden answer, records the answer). `/fragen/:nr-:slug` is read-only with the answer shown. Different purpose, both stay.

## 7.2 Prerender (HTML in the response, not after JS)

- After `vite build`, a script renders every public route with Vue's own `renderToString` (`vue/server-renderer`, already part of `vue`, no new dependency) and the real router in memory history, and writes `dist/<route>/index.html` from the built `index.html` template. ~480 files.
- `main.ts` keeps `createApp(...).mount('#app')`: mount replaces the prerendered markup with the same markup. No hydration in this phase; it costs nothing visible because the markup is identical. Switch to `createSSRApp` hydration later only if Lighthouse shows a problem.
- Caddy already does `try_files {path} {path}/ /index.html`, so `/fragen/21-…/` serves its own file. No VM change for this.
- **Service worker:** today every navigation gets the cached `/index.html` (`routeOf` → `shell`). That is fine because the SPA has the same routes, and the prerendered pages are only for crawlers and first visits. Do not precache the ~480 HTML files (`precache.ts` should skip `*/index.html` except the root one), or the install doubles in size.
- **Real 404s:** unknown public paths must return HTTP 404, not the SPA with 200 (soft 404s hurt the whole site). Caddy: `/p/*` falls back to `/index.html`; everything else that is not a file returns `dist/404.html` with status 404 (prerendered NotFound). This is a Caddy change in `tsopany-vm-setup`.

## 7.3 Per page head

One `useHead`-style helper (~20 lines, `lib/seo.ts`, no `@unhead` dependency) sets, per route, both during prerender and in the SPA:

- `<title>`: unique, keyword first, ≤ 60 chars. Pattern: `Frage 21: Wie viele Bundesländer … | Einbürgerungstest`.
- `<meta name="description">`: unique, ≤ 155 chars, includes the answer for question pages ("Richtige Antwort: 16.").
- `<link rel="canonical">` with the absolute `https://einbuergerung.schule/...` URL, trailing slash policy fixed (pick no trailing slash, redirect the other in Caddy).
- Open Graph + Twitter card (`og:title`, `og:description`, `og:url`, `og:image`, `og:locale=de_DE`). One static share image 1200×630 in `public/og.png`; per question images are not worth it.
- `<meta name="robots" content="noindex">` on every `/p/*` route and on `/p/login`.
- `<html lang="de">` already set.

## 7.4 Structured data (JSON-LD)

- Site wide: `WebSite` (name, url) and `Organization` / `Person` (from the Impressum).
- Every public page: `BreadcrumbList` (Start › Fragen › Frage 21; Start › Bundesland › NRW).
- Question pages: `Quiz` / `Question` with `acceptedAnswer`. Google's support for education rich results changes often: add it for correctness, do not count on a rich result. **Not** `FAQPage` (Google restricted FAQ rich results to government and health sites in 2023).

## 7.5 Crawl files (static, in `client/public/`, generated by the same prerender script)

- `robots.txt`: `Disallow: /p/` and `/api/`, `Sitemap: https://einbuergerung.schule/sitemap.xml`.
- `sitemap.xml`: every prerendered public URL with `lastmod` = build time of the catalogue (not of the deploy, or every push looks like a change to all 480 pages).
- Keep `/.well-known/*` going to the api as today.

## 7.6 Speed (Core Web Vitals are a ranking signal)

- Prerendered HTML gives LCP without waiting for JS.
- Question PNGs: `width`/`height` attributes on every `<img>` (no layout shift), `loading="lazy"` below the fold, convert to WebP at build if Lighthouse flags them.
- Phase 8 reserves the ad's height up front, so the ad never moves content (CLS).
- Cloudflare: cache the prerendered HTML at the edge (it changes only on deploy; purge on deploy is already in the deploy notes).

## 7.7 Off-site (manual, not code)

- Google Search Console and Bing Webmaster Tools: verify the domain via a DNS TXT record at Cloudflare, submit the sitemap, watch "Pages" for soft 404s and duplicate canonicals.
- Backlinks are what ranks against the big competitors: a GitHub README link, integration-course forums, Reddit r/germany answers. Out of scope for the repo, listed so it is not forgotten.

## 7.8 Specs and checks

- Spec for the slug function (umlauts → ae/oe/ue/ss, stable across catalogue updates) and for the prerender route list (460 questions + 16 states + 15 list pages + landing + Impressum + 404).
- After deploy: `curl -s https://einbuergerung.schule/fragen/21-… | grep '<h1'` shows the question without JS; Rich Results Test on one question page; Lighthouse SEO 100 on `/`, `/fragen/21-…`, `/bundesland/nordrhein-westfalen`.
- `PLAN.md` §0 "Login: open to any Google account" stays; add a row "Public, read-only catalogue pages, prerendered".

