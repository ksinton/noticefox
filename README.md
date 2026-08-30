# NoticeFox

Court-ready legal notices as a service — the action layer for legal & administrative tasks in the AI era. See `docs/ARCHITECTURE.md` (v1.2) for the full spec.

## Layout

pnpm monorepo: `apps/web` (customer SPA, Next static export) · `apps/admin` (admin console) · `apps/api` (Fastify: REST + MCP) · `packages/shared` (types/schemas) · `packages/db` (migrations + query helper).

## Local development

```bash
corepack enable                 # pnpm via corepack
pnpm install
docker compose up -d            # MariaDB :3306 + phpMyAdmin :8080 (root/root)
cp .env.example .env            # then edit secrets
node packages/db/migrate.mjs    # apply migrations + lookup seeds
npx playwright install chromium # one-time: browser for letter-preview rendering
pnpm dev                        # web :3000 · admin :3100 · api :4000
```

Smoke test: `curl localhost:4000/v1/health` → `{"ok":true,"lookupVersion":1}` and
`curl -X POST localhost:4000/v1/quotes -H 'content-type: application/json' -d '{"stateCode":"TX","noticeTypeSlug":"demand_letter_invoice","firstParty":true}'`.

**After pulling updates:** always run `pnpm install` first — new features may add dependencies.

## Tests

`pnpm test` (Vitest). CI runs typecheck → migrate against a MariaDB service container → tests → builds on every push/PR to `main`/`develop`.

## Branches & deployment (Railway)

- `develop` → Railway **dev** environment (Stripe/Lob test keys, synthetic data).
- `main` → Railway **production**. PRs only; CI must be green ("wait for CI" enabled).

One-time Railway setup: create a project with two environments (`dev`, `production`); in each, add services **web / admin / api** pointing at this repo (each `apps/*` directory carries its own `railway.json` + Dockerfile; set the service root accordingly and, for web/admin, the `NEXT_PUBLIC_API_ORIGIN` build arg), plus a **MariaDB** service (volume-backed) and optional **phpMyAdmin** (private networking, no public domain). Set the env vars from `.env.example` per environment; api's `railway.json` runs migrations pre-deploy.

## Conventions (enforced by review)

Money is INT cents. No ORM. No GraphQL. No ENUMs — categorical values are FKs to `lu_*` lookup tables, loaded into the in-memory registry at boot (`apps/api/src/lookups/registry.ts`); edit lookups via the admin API (bumps `lu_meta.version`; instances re-load within 60s). Ledger and evidence tables are append-only. Every admin mutation requires a reason and writes `admin_audit`.
