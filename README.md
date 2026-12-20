# NoticeFox

Court-ready legal notices as a service — the action layer for legal & administrative tasks in the AI era. Start with [`CLAUDE.md`](CLAUDE.md) for current status and working rules; `docs/ARCHITECTURE.md` is the full spec.

## Layout

pnpm monorepo: `apps/web` (customer SPA, Next static export) · `apps/admin` (admin console) · `apps/api` (Fastify: REST + MCP) · `packages/shared` (types/schemas) · `packages/db` (migrations + query helper).

Docs: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) is the living technical spec; superseded versions are in `docs/archive/`. Business plan, market research, the 51-state landlord notice research, brand and investor material live outside this repo in the sibling folder `../noticefox-research/`.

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

**Browser tests (Cypress):** with the local stack running (`pnpm dev`), `pnpm --filter @noticefox/web test:e2e` (headless) or `test:e2e:open`. The specs set the `nf_test_mode=1` cookie, so every API call they trigger runs on the mock rails (see below) — no Stripe, no Lob, nothing mailed. First run downloads the Cypress binary.

## Real vs mock providers (payments, mail, email)

Three `.env` switches pick the adapter: `PAYMENTS_PROVIDER=stripe|mock`, `MAIL_PROVIDER=lob|mock`, `EMAIL_PROVIDER=resend|mock`. With mocks (the default, and what dev/CI use):

- **payments/mock** — `POST /v1/checkout` returns a URL to *our* `/v1/mock/checkout/:ref` page instead of Stripe. Its "Pay (simulated)" button records the payment in `checkout_sessions`, runs the real fulfilment pipeline and redirects to `/checkout/success` exactly like Stripe would.
- **mail/mock** — the finished, unwatermarked PDF is **emailed to the sender** with a "[TEST MODE] this letter would have been mailed" note, instead of going to Lob.
- **email/mock** — emails are written to the `mock_outbox` table (read them in phpMyAdmin, or `GET /v1/mock/outbox?to=…` / `GET /v1/mock/outbox/:id`).

Per-request override for tests: when `ALLOW_TEST_MODE_COOKIE=true`, any request carrying the cookie `nf_test_mode=1` uses the mocks even if the env says stripe/lob/resend. `GET /v1/test-mode` sets the cookie for you. The API refuses to boot with that flag on in production. Test-mode orders are flagged `test_mode=1` on `checkout_sessions` and `letters`.

Real keys: `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` (webhook → `POST /v1/webhooks/stripe`, event `checkout.session.completed`), `LOB_API_KEY`, `RESEND_API_KEY` + `EMAIL_FROM` (verified sending domain).

## Transaction log (second source of truth)

Every external side effect — checkout creation, payment webhook, mail dispatch, email, and the fulfilment run as a whole — is bracketed in `TXLOG_DIR/txlog-YYYY-MM-DD.jsonl`: a `start` line is fsync'd *before* the call and an `end` line (ok/error) *after*. A `start` with no `end` means the process died mid-call — that's the replay list for later. In production mount a Railway volume at `TXLOG_DIR`. Replay tooling is deliberately not built yet.

## Branches & deployment (Railway)

- `develop` → Railway **dev** environment (Stripe/Lob test keys, synthetic data).
- `main` → Railway **production**. PRs only; CI must be green ("wait for CI" enabled).

One-time Railway setup: create a project with two environments (`dev`, `production`); in each, add services **web / admin / api** pointing at this repo (each `apps/*` directory carries its own `railway.json` + Dockerfile; set the service root accordingly and, for web/admin, the `NEXT_PUBLIC_API_ORIGIN` build arg), plus a **MariaDB** service (volume-backed) and optional **phpMyAdmin** (private networking, no public domain). Set the env vars from `.env.example` per environment; api's `railway.json` runs migrations pre-deploy.

## Conventions (enforced by review)

Money is INT cents. No ORM. No GraphQL. No ENUMs — categorical values are FKs to `lu_*` lookup tables, loaded into the in-memory registry at boot (`apps/api/src/lookups/registry.ts`); edit lookups via the admin API (bumps `lu_meta.version`; instances re-load within 60s). Ledger and evidence tables are append-only. Every admin mutation requires a reason and writes `admin_audit`.

## Copyright

Copyright (c) 2026 Notice Fox. All rights reserved. This is proprietary work, not open source; see [LICENSE](LICENSE).
