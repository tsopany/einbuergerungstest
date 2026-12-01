# Einbürgerungstest Deployment

One origin on **https://einbuergerung.schule**, production only (no stage): the reverse proxy forwards `/api/*` and `/.well-known/*` unchanged to the api, which serves all its
routes under `/api`; everything else is the SPA. No path rewriting.

- `localhost/` - local development on the shared podman postgres, see `localhost/README.md`
- `INFISICAL.md` - how templates are rendered with Infisical
- The VM stack (Postgres 17 + api, no redis, no vector) lives in `tsopany-vm-setup/einbuergerungstest/`, with its `SECRETS.md`; the shared `caddy` stack serves `einbuergerung.schule`.

## How a change ships

A push to `main` is a deploy:

- `check-main-client.yml` builds the SPA and copies it to `/var/deploy/einbuergerungstest/client`.
- `check-main-server.yml` runs the API specs on Postgres, builds and pushes `ghcr.io/tsopany/einbuergerungstest-api:latest`, then pulls it on the VM and restarts `einbuergerungstest-api`.
- `check-main-analyze.yml` runs the tests with coverage and, when the repository variable `SONAR_ENABLED` is `true`, the SonarQube scan.
- Branches other than `main` only run `check-dev-client.yml` / `check-dev-server.yml` (`pnpm check`, and the specs on a real Postgres).

GitHub environment `production` needs the secrets `SSH_PRIVATE_KEY`, `GHCR_PAT`, `SONAR_TOKEN`, `SONAR_HOST_URL` and the variables `SSH_HOST`, `SSH_USERNAME`,
`VITE_API_BASE_URL` (`https://einbuergerung.schule`).

Compose changes and secrets are deployed from `tsopany-vm-setup`, not from here.

## Public pages

`pnpm build` also prerenders the public pages into `client/dist` (see `.development/07-seo.md`): `index.html` (the start page), `fragen/…/index.html`, `bundesland/…/index.html`, `impressum/index.html`, `404.html`, `robots.txt` and `sitemap.xml`. `shell.html` is the plain SPA page. In Caddy (`tsopany-vm-setup/caddy/Caddyfile`, already edited; deploy it with the push):

- `/p/*` falls back to `/shell.html`, not to `/index.html` (that is the prerendered start page).
- A missing path returns `/404.html` with status 404 (404 only; an api 502 stays a 502).
- Trailing-slash requests under `/fragen`, `/bundesland` and `/impressum` redirect to the address without it, keeping the query string (the canonical address has none); other slash paths are a 404.
- Everything except `/assets/*` and `/images/*` sends `Cache-Control: no-cache`.
- Cloudflare: also cache the prerendered HTML at the edge (not `/api/*`, `/p/*`, `/sw.js`, `/shell.html`); purge on deploy.
- After the deploy: `curl -sI https://einbuergerung.schule/does-not-exist` is a 404; `curl -s https://einbuergerung.schule/fragen/21-welches-ist-das-wappen-der-bundesrepublik-deutschland | grep '<h1'` shows the question without JS.

## Before the first deploy with the service worker

The site sits behind Cloudflare. Do these before pushing, or the worker may not register for up to 4 hours and can precache a stale `shell.html`:

- Cloudflare: a Cache Rule that bypasses the cache for `/sw.js`, `/index.html` and `/shell.html`. Purge the cache once right after the deploy.
- Caddy (`tsopany-vm-setup`): `Cache-Control: no-cache` for `/sw.js`.
- After the deploy: `curl -sI https://einbuergerung.schule/sw.js` shows `text/javascript` and `cf-cache-status` DYNAMIC or BYPASS; `curl -sI https://einbuergerung.schule/shell.html` is a 200, not a redirect.
