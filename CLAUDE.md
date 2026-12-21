# NoticeFox — code repo (tech side)

Read this first in any session that touches code. It is the tech half of a two-part
project memory. The business, legal-research and brand half lives in the sibling folder
`../noticefox-research/` and has its own `CLAUDE.md`. Rule of thumb: **what the product
should do and why → research side; how it is built and what state it is in → here.**

NoticeFox (noticefox.com, owner Kim Sinton) sends court-ready legal notices: unpaid-invoice
demand letters and landlord pay-or-quit notices, generated per state, mailed certified
through a print partner, with proof. One engine, three doors: web wizard (built), MCP
server (not built), SMS bot (not built), plus an admin console (login and Settings only).

## Status — last updated 2026-12-20

**Full plan-vs-built checklist: [`STATUS.md`](STATUS.md).** Read it before picking up work,
and tick items there (with the date) whenever something moves. The summary below is short;
STATUS.md is the detailed to-do list.

**Built and verified end to end on mock rails** (develop @ `7cf1542` + this file's commit):
invoice wizard and landlord wizard · rules engine for all 51 jurisdictions · PDF previews ·
checkout → payment → fulfilment (user, encrypted parties, letter, ledger, final PDF, mail
dispatch, receipt) · free prep kits for prepare-only states · multi-step sequences with a
confirmation gate (Iowa) · provider adapters with mock mode · transaction log · 7 Vitest
files in `apps/api/test` · 2 Cypress specs.

**Planned next (Dec 20 2026): cease and desist letter types**, one combined launch: debt-collector
stop letter, harassment and threats letter (with free contact log and protective-order kit),
CA/MA/TX pre-suit notices, attorney referral page, and a required "not legal advice"
checkbox on every order. Spec and build order: `docs/ARCHITECTURE.md` §18; checklist:
`STATUS.md` §8. Done so far: the required checkbox on every order (migration 009,
`LegalAcknowledgment.tsx`) the debt-collector stop letter (migration 010, `/stop-contact`) and the CA/MA/TX pre-suit
notices (migration 011, `/wizard/presuit/`), and admin login + the Settings screen for the
harassment-letter return address (migration 012), the harassment stop-contact letter
(migration 013, `/wizard/stop-harassment/`), and the free protective-order kit (migration 014,
`/protective-order-kit/`, stateless: nothing saved), the attorney waitlist page
(`/attorney-letters/`), and attorney sign-off on the new letter templates (migration 015). Unwatermarked previews were committed in `2677245`.

**Not built:** magic-link auth + customer dashboard · admin console beyond login and Settings · MCP endpoint · SMS bot · evidence packs + R2 storage · Lob/Stripe webhook
handling beyond `checkout.session.completed` · credit packs at checkout · txlog replay
(deliberately deferred) · SEO state pages · Railway deploy · GitHub remote (none configured
as of this date; check `git remote -v`).

**Next up, in order:** C&D foundations (STATUS.md §8) → real Stripe/Lob/Resend test keys and a Railway dev environment →
auth + dashboard → admin core (refund, redispatch, audit) → Lob tracking webhooks +
evidence packs → MCP.

## Commands

```bash
pnpm install                 # always after pulling; features add deps
docker compose up -d         # MariaDB :3306 + phpMyAdmin :8080 (ports via MARIADB_HOST_PORT / PHPMYADMIN_HOST_PORT)
pnpm migrate                 # node --env-file-if-exists=.env packages/db/migrate.mjs
npx playwright install chromium   # once; PDF rendering
pnpm dev                     # web :3000 · admin :3100 · api :4000
pnpm typecheck && pnpm test  # tsc everywhere, Vitest in apps/api
pnpm --filter @noticefox/web test:e2e   # Cypress; needs pnpm dev running
pnpm --filter @noticefox/api admin:create you@example.com "Name"   # add an admin (then sign in at :3100)
pnpm build                   # tsup (api) + next export (web, admin)
```

No lint is configured (`pnpm lint` is a no-op). Node 22, pnpm 10 via corepack. Kim is on
a Mac; when giving shell steps, give the complete command and say what it does.

## Map

```
apps/api/src/
  server.ts            boot: load .env, zod-validate env, wire providers/txlog/PII, register routes, start job worker
  lookups/registry.ts  every lu_* table in memory; polls lu_meta.version every 60s
  routes/              public (health, stats, quotes) · previews · checkout (+ mock pay page, Stripe webhook,
                       test-mode + mock outbox helpers) · confirmations · feedback
  services/
    notice.ts          buildQuote: state × notice type → method, deadline, products (pure, registry only)
    rules.ts           resolveRule: registry row → template config + sequence
    template.ts        demand letter HTML; escalationClause() is the ONLY place threat language is generated
    landlordTemplate.ts  pay-or-quit HTML for 51 jurisdictions (custom bodies TX FL CA NY IL, generic otherwise)
    serviceKit.ts      how-to-serve + proof-of-service pages for prepare-only states
    preview.ts         HTML → PDF via Playwright Chromium (lazy import, CHROMIUM_PATH override)
    fulfillment.ts     createCheckout → markPaid → fulfill → compensate
    jobs.ts            scheduled_jobs engine, sequence planner, confirmation gate
    sequenceProcessors.ts  job handlers: mail a step, email the "has the tenant paid?" check
    emails.ts · pii.ts (AES-256-GCM) · txlog.ts (JSONL) · stats.ts
  providers/           payments (stripe|mock) · mail (lob|mock) · email (resend|mock) · index (selection)
apps/web/              Next 15 static export. app/ pages, components/{Invoice,Landlord}Wizard.tsx,
                       lib/{store,landlordStore}.ts (zustand, sessionStorage), lib/api.ts (only fetch layer)
apps/admin/            login (magic link + authenticator code) and Settings; routes in apps/api/src/routes/admin.ts
packages/shared/src/   zod schemas + types shared by web and api (env, quotes, previews, landlord, checkout, deadlines, money, states)
packages/db/           migrations 001–008, migrate.mjs, mysql2 helpers (query, queryOne, exec, withTransaction, asJson)
docs/ARCHITECTURE.md   living spec (v1.3). docs/archive/ holds superseded docs.
```

## Rules that are not up for debate

These came from Kim or from a bug. Change them only if Kim says so.

- **No ENUMs.** Every categorical is an FK to a `lu_*` table. Hot paths read IDs and resolve
  names from the in-memory registry; JOINs only in admin/reporting queries.
- **No ORM, no GraphQL, no Next API routes.** Fastify + `mysql2` prepared statements through
  `@noticefox/db`. Never import `mysql2` from `apps/api` directly.
- **Money is INT cents.** Ledger and `letter_events` are append-only; corrections are new rows.
- **Migrations are forward-only and numbered.** Never edit one that has been applied; add
  `009_…`. Any `lu_*` change ends with `UPDATE lu_meta SET version = version + 1`.
- **Web is a true static SPA** (`output: 'export'`). Data comes only from `lib/api.ts`.
- **Schemas live once** in `packages/shared` and are used by forms, routes and (later) MCP tools.
- **Prices are never trusted from the client.** `fulfillment.allowedProducts()` re-derives
  the product from the state rule.
- **State transitions are conditional UPDATEs** (`WHERE status_id = X`); a duplicate webhook
  or double click must be a no-op.
- **Every external call is bracketed in the txlog** (`withTx` or `txStart`/`txEnd`). New
  providers must do the same.
- **PII is encrypted app-side** (`pii.encrypt`, `encryptJson`) for party names, addresses
  and `letters.facts_json`.

## Legal guardrails encoded in code

The reasoning is in `../noticefox-research/CLAUDE.md`. Do not loosen any of these as a
"small UX fix"; they are the product's legal position.

- First-party only: `firstParty: z.literal(true)` on every request schema (FDCPA). Third-party
  collection is refused permanently.
- Escalation wording appears only when the sender attests intent, uses "intend / may", and
  never promises credit reporting.
- `lu_notice_rules.we_send = 0` (prepare-only states such as CA, NY) → never mailed by us;
  the customer gets the free kit. `reviewed = 0` → DRAFT banner on the notice. Only the five
  launch states (TX FL CA NY IL) were verified; **all 51 still need attorney review before launch.**
- The final letter of a sequence is created `blocked` and runs only after the landlord
  confirms rent is still unpaid. A follow-up step with no reviewed template is never mailed;
  it alerts the owner instead (Iowa's second notice is in this state).
- "Not a law firm / not legal advice" on every surface. Every order requires the
  acknowledgment checkbox (`uplAcknowledged: z.literal(true)`); the time and wording version
  are stored on `checkout_sessions` and `letters`. New wording = new `lu_disclaimer_versions`
  row + bump `UPL_ACK_VERSION` in `packages/shared/src/disclaimer.ts`; never edit row 1.
- Harassment letters: Notice Fox return address only (from `app_settings`), never the
  sender's; no money demand; no free text in the letter; one letter per sender per recipient
  (`letters.sender_key`/`recipient_key`); the user always picks the letter type (§18).
- `ALLOW_TEST_MODE_COOKIE` must be false in production; the API refuses to boot otherwise.

## Products (lu_products)

| slug | price | when |
|---|---|---|
| `letter_evidence` | $19.99 | demand letters; mail-valid landlord states |
| `letter_certified` | $14.99 | same, without evidence pack |
| `letter_first_class` | $2.49 | follow-up |
| `notice_full_service` | $34.99 | landlord states with a multi-step sequence (Iowa) |
| `notice_prepare_kit` | $0 + optional donation | prepare-only landlord states |
| `pack_50_earlybird` | $50 → $65 credit | seeded, not purchasable yet |
| `stop_collector_certified` | $14.99 | debt-collector stop letter (certified + evidence pack) |
| `presuit_notice` | $29.99 | CA CLRA / MA 93A / TX DTPA pre-suit notice + deadline reminder |
| `stop_personal_certified` | $19.99 | harassment stop-contact letter, mailed from Notice Fox's address |


The free protective-order kit has no product row: nothing is sold or stored (ARCHITECTURE.md §18.5).

## Mock rails and testing

`PAYMENTS_PROVIDER`, `MAIL_PROVIDER`, `EMAIL_PROVIDER` each take the real name or `mock`.
Mock payment = our own page at `/v1/mock/checkout/:ref`; mock mail = the final PDF emailed
to the sender; mock email = a row in `mock_outbox` (`GET /v1/mock/outbox?to=`). With
`ALLOW_TEST_MODE_COOKIE=true`, cookie `nf_test_mode=1` forces mocks per request; Cypress
sets it. Test orders carry `test_mode = 1`.

Finish a change by running `pnpm typecheck`, `pnpm test`, and a browser walk-through of the
flow you touched. Hand-test steps for every built feature live in [`docs/TESTING.md`](docs/TESTING.md);
add a section there when a feature lands. Wait for `main[data-hydrated]` before driving a wizard: under `next dev`
React attaches handlers after load.

## Gotchas already paid for

- MariaDB returns JSON columns **already parsed**. Read them with `asJson()`, never `JSON.parse`.
- `sensitive` is a reserved word in MariaDB (column is `is_sensitive`). A half-applied
  migration means drop and recreate the dev DB.
- The API is bundled by tsup with workspace packages inlined and `mysql2` external. A new
  native or CJS dependency may need the same treatment.
- `packages/shared` uses `.js` import specifiers over TS sources; web needs
  `transpilePackages` + `extensionAlias` (already in `next.config.mjs`).
- Browser Back can hard-reload a Next static page; wizard state survives because the stores
  persist to sessionStorage and the step index rides in `history.state`.
- The API loads the repo-root `.env` itself (`process.loadEnvFile`). Booleans in env must go
  through the preprocess in `env.ts`; `z.coerce.boolean()` treats `"false"` as true.
- Playwright is imported lazily so the API boots without Chromium.
- Docker Desktop can hold port 3306; change `MARIADB_HOST_PORT` rather than fighting it.

## UX decisions Kim has made

Plain language everywhere (never "verdict"; the plan screen is "Here's what we'll send").
Each flow has its own wizard reached from its landing page, with a small switch link.
Step chips are clickable in both directions, gated by validity, faded when unreachable.
Product and escalation choices are radio buttons. Pricing cards are light grey, not dark.
Field validation is native HTML5 (`validatePanel()` calls `reportValidity()`). Address steps
come after the plan. Prepare-only states are warned on the first step, with what they get
and what they must do. Multi-step states get a full itemised sell of the $34.99 service.

## Git and deploy

`develop` is the working branch and maps to the Railway dev environment; `main` is
production and only takes promoted PRs. CI (`.github/workflows/ci.yml`) runs typecheck →
migrate → test → build with a MariaDB service. Commit only when asked. Never commit `.env`
or `txlog/`. Railway is configured in files (`apps/*/railway.json`, Dockerfiles) but no
environment exists yet.

When a session reaches this folder through a device bridge rather than a local shell, git
needs delete permission on the folder to clear its lock files; without it, commits leave
`.git/index.lock` behind.

## Keeping this file useful

At the end of any session that changes the code: update `STATUS.md` and **Status** (date, what moved between
built / in flight / not built, next up), add a line under **Decision log** for anything a
future session would otherwise re-argue, and add a **Gotcha** for any bug that cost more
than a few minutes. Bump the version line in `docs/ARCHITECTURE.md` when the design changes.
If a change alters what the product promises (pricing, what is mailed, legal wording), say
so in `../noticefox-research/CLAUDE.md` too. Keep this file under about 200 lines; move
history to `docs/archive/`. This file is mirrored in the Claude project as
`claude/CLAUDE-tech.md`; write the same content there when it changes.

## Decision log

- 2026-08-27 Stack fixed: MariaDB + phpMyAdmin (break-glass only), Next static export, Fastify, no ORM, lookup tables, Vitest, Railway, develop/main.
- 2026-08-29 Per-flow wizards with pushState navigation; stores persisted to sessionStorage.
- 2026-08-30 Rules engine is data (`lu_notice_rules`), templates read it; 51 rows seeded, 46 unreviewed.
- 2026-08-30 Multi-step states are done for the customer by scheduled jobs and priced higher; prepare-only states are free with a donation ask.
- 2026-08-30 No final sequence letter without landlord confirmation.
- 2026-08-31 Provider adapters with mock mode and a test-mode cookie; JSONL txlog as second source of truth; replay deferred.
- 2026-08-31 Cypress for browser tests (Kim's choice) alongside Vitest.
- 2026-12-09 Research docs moved out of this repo to `../noticefox-research/`; superseded tech docs to `docs/archive/`.
- 2026-12-20 C&D types launch together (Kim). UPL = warnings + required checkbox on every order; user picks the letter type, never the AI. Plan in ARCHITECTURE.md §18.
