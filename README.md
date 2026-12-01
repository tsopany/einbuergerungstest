# Einbürgerungstest

Trainer for the official naturalisation test catalogue (300 general + 10 questions of the chosen Bundesland; all 16 are in the catalogue) at **https://einbuergerung.schule**. German UI, Google sign-in, progress per user in Postgres.

The build plan is in `PLAN.md`. Stack: `api/` (Fastify + TypeScript + MikroORM + Postgres 17), `client/` (Vue 3 + Vite + Pinia + vue-router + vue-i18n), `shared/` (zod, pure TypeScript used by both).

```bash
pnpm i && pnpm -C shared i && pnpm -C api i && pnpm -C client i
pnpm secrets           # renders api/.env from Infisical `dev`, see .deployment/localhost/README.md
pnpm -C api serve      # http://localhost:8115/api/health
pnpm -C client serve   # http://localhost:3051 (runs Vite through `infisical run`, needs `infisical login`)
pnpm check             # format, lint, typecheck, build, test for shared, api and client
```

## Offline

After one online visit, a production build (`client/public/sw.js`, written with the precache list by `client/precache.ts`) opens and practises with no network. The last signed-in user, progress and a queue of unsent answers are kept in localStorage (`offline:<userId>`, `outbox:<userId>`). The queue is sent in order when the device is back online, each answer once (`client_id`), with its original time. An exam can be finished offline but only started online. Resetting progress and deleting the account need the network.
