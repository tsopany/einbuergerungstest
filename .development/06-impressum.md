# Phase 6: Impressum instead of Rechtliches

Ships before phase 8 (one ad slot): with an ad the site is commercial, and the Datenschutz text currently says "Es gibt keine Werbung, keine Analyse und keine Drittanbieter-Skripte" (`client/src/lib/i18n.ts`).

## Company data

Impressum known: **Tsopany DOO**, Beograd, Srbija; MB 22166999; PIB 115501536; Direktor Predrag Stojadinović; `contact@tsopany.com`. **Missing: street address and phone** (none yet). Phase 6 can ship with city + country only; add both when they exist.

**Goal:** the nav says "Impressum", one public page carries Impressum and Datenschutz, the old URL still works.

- **Route:** `/impressum` (public, outside `/p/`, so phase 7 can prerender and index it). `/p/legal` becomes `{path: '/p/legal', redirect: '/impressum'}` so old links and the Login consent link keep working. Datenschutz stays on the same page under `#datenschutz` (anchor scrolling already works in `scrollBehavior`).
- **Rename, not rewrite:** `Legal.vue` → `Impressum.vue`, i18n `nav.legal` / `legal.title` → `Impressum`. Login's "stimmst du der {privacy} zu" links to `/impressum#datenschutz`.
- **Impressum section:** operator is **Tsopany DOO** (Serbia), so §5 DDG does not apply directly; Serbian law (Zakon o elektronskoj trgovini, čl. 6) asks for about the same, and German readers expect the German form. Content: "Tsopany DOO", street, PLZ Beograd, Srbija; "Eingetragen im serbischen Handelsregister (Agentur für Wirtschaftsregister, APR): Matični broj (Handelsregisternummer) 22166999, PIB (Steuernummer) 115501536" (official Serbian names with the German meaning as visible text, not tooltips: HRB and St.-Nr. would claim German register entries); "Vertreten durch: Predrag Stojadinović (Direktor)"; e-mail `contact@tsopany.com`; phone. Street and phone do not exist yet: ship with "Beograd, Srbija" and the e-mail, add street and phone later (an Impressum without a street address is incomplete under both laws, so this is a known gap). "Verantwortlich für den Inhalt" is not required (not journalistic). One line on the source: "Fragen: Gesamtfragenkatalog des BAMF, Stand 07.05.2025". `lib/legal.ts` holds `CONTACT_EMAIL = 'contact@tsopany.com'` (replaces the made-up `privacy@tsopany.com`, see `SETUP.md` §9) and the address, one place.
- **Datenschutz:** the `who` section changes from "Betrieben von Predrag Stojadinovic" to "Verantwortlich: Tsopany DOO" and points to the Impressum. **GDPR Art. 27:** a controller outside the EU that offers a service to people in the EU must name a representative in the EU, unless processing is only occasional; stored learning progress per account is not occasional. Decided 2026-12-01: no representative, risk accepted. Hetzner hosting in the EU stays. The ad paragraph lands with phase 8, not before (it must not describe something that is not live).
- **Footer:** a one-line footer (Impressum · Datenschutz) on every page. German users and AdSense reviewers look for the link at the bottom, not only in the menu. Also needed by the public pages in [phase 7](07-seo.md).
- **Specs:** `test/views/Impressum.spec.ts` (renamed), `router.spec.ts` covers the redirect.

## Built

- [x] `/impressum` route (public), `/p/legal` redirects there and keeps the hash.
- [x] `Legal.vue` renamed `Impressum.vue`; i18n `legal` → `impressum`, nav says "Impressum"; Impressum block (Tsopany DOO, Beograd, Srbija, APR, Matični broj, PIB, Direktor, e-mail, BAMF source) above Datenschutz at `#datenschutz`.
- [x] `lib/legal.ts`: `CONTACT_EMAIL = 'contact@tsopany.com'` and `COMPANY`, one place.
- [x] Datenschutz `who`: "Verantwortlich: Tsopany DOO, siehe Impressum". No EU representative (decided 2026-12-01). Ad paragraph waits for phase 8.
- [x] `AppFooter.vue` (Impressum · Datenschutz) in `App.vue`, every page.
- [x] Login consent link goes to `/impressum#datenschutz`.
- [x] Specs: `Impressum.spec.ts`, `AppFooter.spec.ts`, `legal.spec.ts`, `router.spec.ts` (redirect, public), `App.spec.ts` (footer), `Login.spec.ts` (link).
- [x] Review fixes: footer inside the full-height `#app` column (short pages no longer scroll), `/p/legal#privacy` maps to `#datenschutz`, footer links 44 px tall up to 1024 px, footer lifts above the update button, tapping Impressum from `#datenschutz` scrolls to the top.
- [x] Council fixes: Datenschutz subsections are `h3`, footer Impressum link goes to `#impressum`, `100dvh`, footer hidden until the first route resolves, `who` text no longer repeats "Verantwortlich", only `{name}` passed to the Datenschutz texts, specs tightened, `.main section > h3` keeps the 8px gap.
- [x] `pnpm check` green (api 177, client 411).
- [ ] Open: street address and phone, add to `lib/legal.ts` and the Impressum when they exist.
