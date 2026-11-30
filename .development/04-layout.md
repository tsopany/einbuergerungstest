# Phase 4: Mobile and tablet layout

**Goal:** the app is usable with a thumb at 375 px and fits one row at 768 px, in the same black and white style.

**Done (checked in the browser, demo mode, at 375×812, 390×844 and 768×1024, light and dark, on `/`, `/p/frage/21`, `/p/pruefung`, `/p/fragen`, `/p/einstellungen`):** no horizontal scroll, header one row (56 px), every button, link, select and input at least 44 px, text 16 px.

## What changed

- **Header:** brand left, theme and menu buttons right; the links sit in a dropdown below 640 px and inline above. One demo note under the header; the demo user's name is no longer shown. Header and page content share the same left edge up to 1024 px.
- **Type:** base size 16 px up to 1024 px (13 px above), buttons, inputs, selects and options follow it.
- **Overview:** four action buttons in a 2×2 grid (one row from 640 px), stat tiles in a three-column grid with the hint and bar below, Trefferquote on the same grid with its heading above. Prüfungsreife shows "Noch zu wenig Daten" under 30 answers (`MIN_ANSWERS`) and the expected score is now the sum of per-question chances, not a simulation.
- **Question:** picture options share one aspect ratio so the labels line up, right and wrong answers get ✓ and ✗, "Nächste Frage" sits in a sticky full-width bar on phones.
- **Exam:** the result screen has "Neue Probeprüfung starten" (online only); a failed start returns to the start screen with the message.
- **List `/p/fragen`:** below 640 px each question is a card: Nr. and status on one line, text below.

## Left as it is

- The settings checkbox is 22 px, but its whole row is a 44 px tap target.
- Desktop (above 1024 px) keeps the 13 px type and the 720/880 px column widths.
