# Phase 6: Impressum instead of Rechtliches

Ships before phase 8 (one ad slot): with an ad the site is commercial, and the Datenschutz text currently says "Es gibt keine Werbung, keine Analyse und keine Drittanbieter-Skripte" (`client/src/lib/i18n.ts`).

## Company data

Impressum known: **Tsopany DOO**, Beograd, Srbija; MB 22166999; PIB 115501536; Direktor Predrag Stojadinović; `contact@tsopany.com`. **Missing: street address and phone** (none yet). Phase 6 can ship with city + country only; add both when they exist.

**Goal:** the nav says "Impressum", one public page carries Impressum and Datenschutz, the old URL still works.

- **Route:** `/impressum` (public, outside `/p/`, so phase 7 can prerender and index it). `/p/legal` becomes `{path: '/p/legal', redirect: '/impressum'}` so old links and the Login consent link keep working. Datenschutz stays on the same page under `#datenschutz` (anchor scrolling already works in `scrollBehavior`).
- **Rename, not rewrite:** `Legal.vue` → `Impressum.vue`, i18n `nav.legal` / `legal.title` → `Impressum`. Login's "stimmst du der {privacy} zu" links to `/impressum#datenschutz`.
- **Impressum section:** operator is **Tsopany DOO** (Serbia), so §5 DDG does not apply directly; Serbian law (Zakon o elektronskoj trgovini, čl. 6) asks for about the same, and German readers expect the German form. Content: "Tsopany DOO", street, PLZ Beograd, Srbija; "Registriert bei der Agentur für Wirtschaftsregister (APR), Matični broj 22166999, PIB 115501536"; "Vertreten durch: Predrag Stojadinović (Direktor)"; e-mail `contact@tsopany.com`; phone. Street and phone do not exist yet: ship with "Beograd, Srbija" and the e-mail, add street and phone later (an Impressum without a street address is incomplete under both laws, so this is a known gap). "Verantwortlich für den Inhalt" is not required (not journalistic). One line on the source: "Fragen: Gesamtfragenkatalog des BAMF, Stand 07.05.2025". `lib/legal.ts` holds `CONTACT_EMAIL = 'contact@tsopany.com'` (replaces the made-up `privacy@tsopany.com`, see `SETUP.md` §9) and the address, one place.
- **Datenschutz:** the `who` section changes from "Betrieben von Predrag Stojadinovic" to "Verantwortlich: Tsopany DOO" and points to the Impressum. **GDPR Art. 27:** a controller outside the EU that offers a service to people in the EU must name a representative in the EU, unless processing is only occasional; stored learning progress per account is not occasional. Decided 2026-12-01: no representative, risk accepted. Hetzner hosting in the EU stays. The ad paragraph lands with phase 8, not before (it must not describe something that is not live).
- **Footer:** a one-line footer (Impressum · Datenschutz) on every page. German users and AdSense reviewers look for the link at the bottom, not only in the menu. Also needed by the public pages in [phase 7](07-seo.md).
- **Specs:** `test/views/Impressum.spec.ts` (renamed), `router.spec.ts` covers the redirect.

