# NoticeFox — System Architecture

*v1.4 · Dec 20, 2026 · Status: checkout + provider adapters implemented (§8–9, §13); cease and desist letter types planned, not built (§18)*
*v1.4 changes: §18 adds the build plan for the stop-contact, harassment and pre-suit letter types, the required "no legal advice" acknowledgment on every order, and the free contact log and protective-order kit.*
*Stack: MariaDB (InnoDB) + phpMyAdmin (last resort) · Next.js static-export SPA (TS + Tailwind + Zustand-when-needed) · Fastify API (TS, no ORM, no GraphQL) · Admin console · pnpm monorepo · magic-link auth · Vitest (Jest-compatible) · GitHub Actions → Railway CI/CD · dev + prod environments on separate branches.*
*v1.1 changes: all ENUMs replaced with lookup tables · admin console specified · full screen inventory · testing strategy · CI/CD + dev/prod environments from day one.*

---

## 1. Principles

1. **One engine, three doors (+ an admin door).** Every capability is a plain TypeScript function in the API's service layer. The web wizard, the MCP server, the (later) SMS bot, and the admin console are thin skins over the same functions. Nothing is implemented twice.
2. **The database is the truth; memory is a cache.** Reference data (lookups) loads into Node memory at boot; transactional data (money, letters, evidence) is always read/written through InnoDB transactions.
3. **Money and evidence are sacred paths.** Credit-ledger mutations and evidence-pack writes are append-only and transactional. Everything else can be sloppy; these two cannot.
4. **No ORM, no magic, no ENUMs.** `mysql2/promise` prepared statements behind a small query helper. Every categorical value is a numeric FK to a `lu_*` table — names can change without data migration, and hot paths resolve names in memory.
5. **Static by default.** Both front ends ship as pre-rendered static files that hydrate into SPAs. APIs are called only when data is actually needed.
6. **The business is run from the admin console, not from phpMyAdmin.** phpMyAdmin exists as a break-glass tool; every routine operation has an admin screen and an audited API endpoint.

## 2. System topology (Railway project, two environments)

One Railway project with two **environments** — `dev` and `production` — each containing the same five services with separate databases, buckets, and keys. `dev` deploys from the `develop` branch; `production` from `main` (§15).

```
┌──────────────── Railway env: production (branch: main) ─────────────────┐
│ [web]        Next static export → www.noticefox.com                    │
│ [admin]      Next static export → admin.noticefox.com  (hardened §14)   │
│ [api]        Fastify → api.noticefox.com  (REST + /mcp + /v1/admin)    │
│ [mariadb]    MariaDB 11 LTS, InnoDB, utf8mb4. PRIVATE. Volume+backup.   │
│ [phpmyadmin] PRIVATE; break-glass only (§14)                            │
└─────────────────────────────────────────────────────────────────────────┘
┌──────────────── Railway env: dev (branch: develop) ─────────────────────┐
│ same five services → dev.noticefox.com / admin-dev… / api-dev…         │
│ Stripe TEST keys · Lob TEST key · seeded synthetic data                 │
└─────────────────────────────────────────────────────────────────────────┘

External: Stripe · Lob · Resend (email) · Twilio (phase 3) ·
          Cloudflare R2 (evidence PDFs; one bucket per env)
```

Local dev mirrors this with `docker-compose` (mariadb + phpmyadmin) + pnpm dev servers.

## 3. Monorepo layout (pnpm workspaces)

```
noticefox/
├── apps/
│   ├── web/                 # customer front end (Next output:'export')
│   ├── admin/               # admin console (Next output:'export', separate deploy)
│   └── api/                 # Fastify: /v1, /v1/admin, /mcp
├── packages/
│   ├── shared/              # types, zod schemas, lookup constants, money utils
│   └── db/                  # numbered .sql migrations, seeds, query helper
├── .github/workflows/ci.yml # lint + typecheck + test on every push/PR (§15)
├── docker-compose.yml       # local mariadb + phpmyadmin
├── railway.json
└── docs/ARCHITECTURE.md
```

`packages/shared` is the contract layer: request/response types and zod schemas defined once, consumed by both front ends (form validation), Fastify routes (zod → JSON schema), and MCP tool definitions.

## 4. Customer front end (`apps/web`)

- **Next.js App Router, `output: 'export'`** — every route pre-rendered to static HTML at build (SEO for the 50 state pages via `generateStaticParams` over the compliance library), hydrating into a full SPA. No Next server in production.
- **Data fetching** only for: price quote, preview render, checkout session, auth/session, dashboard reads. Typed `fetch` wrappers; no react-query in v1.
- **Zustand** only for wizard-in-progress state and the session object. Everything else is component/URL state.
- **Tailwind** with shared design tokens (navy/indigo).

## 5. API (`apps/api`)

Fastify 5, TS, Node 22. Layout:

```
src/
├── plugins/        # db pool, auth (user/admin/api-key), stripe, lob, rate-limit, cors
├── lookups/        # boot loader + in-memory registry (§7)
├── services/       # THE engine: notice, pricing, ledger, send, evidence,
│                   # vault, auth, admin (thin wrappers adding audit)
├── routes/         # /v1 (customer), /v1/admin (admin), thin handlers → services
├── mcp/            # MCP server tools wrapping the same services (§10)
└── sql/            # named queries as tagged template constants
```

No ORM: `query<T>`, `queryOne<T>`, `withTransaction(fn)` over `mysql2/promise`. Versioned REST `/v1/*`, problem+json errors, no GraphQL.

### Customer endpoints (v1)
```
POST /v1/quotes                POST /v1/previews            POST /v1/checkout
POST /v1/letters               GET  /v1/letters/:id         GET  /v1/letters/:id/evidence
GET  /v1/balance               GET|POST /v1/vault/parties       GET /v1/stats (public counter)
POST /v1/auth/magic-link       POST /v1/auth/verify
POST /v1/webhooks/stripe       POST /v1/webhooks/lob
```

### Admin endpoints (v1) — all role-gated, all audited (§11)
```
GET  /v1/admin/metrics                     dashboard aggregates (funnel, GMV, margin)
GET  /v1/admin/users?q=                    search; GET /users/:id (profile+ledger+letters)
POST /v1/admin/users/:id/credit           bonus/adjustment ledger entry (reason required)
POST /v1/admin/users/:id/disable|enable   POST /v1/admin/users/:id/magic-link  (support login)
GET  /v1/admin/ledger?filters              POST /v1/admin/ledger/:id/refund   (Stripe+ledger)
GET  /v1/admin/letters?status=             GET  /v1/admin/letters/:id  (full event timeline)
POST /v1/admin/letters/:id/redispatch     re-send to Lob after failure (idempotent)
POST /v1/admin/letters/:id/cancel         only while queued
POST /v1/admin/letters/:id/rebuild-evidence
GET  /v1/admin/review-queue                FDCPA / content-screening flags; approve|reject
GET|PUT /v1/admin/lookups/:table           edit lu_* rows (bumps lu_meta version)
GET|PUT /v1/admin/rules                    compliance library editor (lu_notice_rules)
GET|PUT /v1/admin/templates                notice templates + test render
GET|POST /v1/admin/promo-codes             create/track codes (CAC attribution)
GET  /v1/admin/ops/webhook-failures        retry Stripe/Lob webhook deliveries
GET  /v1/admin/audit?filters               the audit log itself
```

## 6. Data model (MariaDB 11, InnoDB, utf8mb4_unicode_ci)

Conventions: `BIGINT UNSIGNED` PKs; money as `INT` **cents**; every categorical value is a `SMALLINT/TINYINT UNSIGNED` FK to a `lu_*` table — **no ENUM anywhere**; `DATETIME(3)` UTC; letters/evidence never deleted.

### Lookup tables (numeric IDs, in-memory at boot — §7)
| table | contents |
|---|---|
| `lu_states` | 50 states + DC: code, name, service-rule flags |
| `lu_notice_types` | demand_letter_invoice, notice_to_vacate, late_rent, security_deposit… |
| `lu_service_methods` | certified_mail, certified_err, first_class, posting_required, personal_service_required |
| `lu_letter_statuses` | draft, previewed, queued, printed, in_transit, delivered, returned, failed, refunded |
| `lu_ledger_entry_types` | pack_purchase, letter_charge, refund, bonus_credit, adjustment |
| `lu_products` | letter_certified_1499, letter_evidence_1999, letter_first_class_249, pack_50… (price cents) |
| `lu_notice_rules` | (state_id, notice_type_id) → allowed methods, min notice days, statute cite, template_id |
| `lu_party_kinds` | recipient, sender *(was ENUM — v1.1)* |
| `lu_evidence_kinds` | letter_pdf, tracking_pdf, affidavit, pack *(was ENUM — v1.1)* |
| `lu_event_sources` | lob, system, admin *(was ENUM — v1.1)* |
| `lu_admin_actions` | refund, credit, redispatch, cancel, disable_user, rule_edit… (audit vocabulary) |
| `lu_review_reasons` | fdcpa_flag, content_flag, volume_flag, user_report |
| `lu_meta` | single row: lookup version (bumped on any lu_* change) |

### Core tables
```sql
users            (id, email UNIQUE, name, phone, phone_consent_at, disabled_at, created_at)
sessions         (id, user_id, token_hash, expires_at)
magic_links      (id, user_id, token_hash, expires_at, used_at)
api_keys         (id, user_id, key_hash, label, created_at, revoked_at)

admin_users      (id, email UNIQUE, name, totp_secret, created_at, revoked_at)
admin_sessions   (id, admin_id, token_hash, expires_at)
admin_audit      (id, admin_id, action_id→lu_admin_actions, entity, entity_id,
                  reason TEXT, payload_json JSON, created_at)     -- append-only

ledger_entries   (id, user_id, entry_type_id, amount_cents, balance_after_cents,
                  product_id NULL, letter_id NULL, stripe_ref NULL UNIQUE,
                  admin_id NULL, created_at)                      -- append-only

parties          (id, user_id, kind_id→lu_party_kinds, name, addr…, state_id, email, created_at)
properties       (id, user_id, addr…, state_id)                   -- vault v1.1

letters          (id, user_id, notice_type_id, state_id, service_method_id, status_id,
                  product_id, recipient_party_id, sender_party_id,
                  facts_json JSON, body_sha256 CHAR(64),
                  lob_id NULL, tracking_number NULL,
                  fdcpa_attested_at, created_at, sent_at, delivered_at)
letter_events    (id, letter_id, status_id, source_id→lu_event_sources,
                  payload_json JSON, occurred_at)                 -- append-only
evidence_files   (id, letter_id, kind_id→lu_evidence_kinds, object_key,
                  sha256, created_at)                             -- immutable

review_queue     (id, letter_id, reason_id→lu_review_reasons, status_id,
                  resolved_by_admin_id NULL, resolved_at NULL, created_at)
promo_codes      (id, code UNIQUE, description, bonus_cents, max_uses, uses, expires_at)
webhook_failures (id, source_id→lu_event_sources, payload_json, error, retried_at, created_at)
```

**Join policy:** hot reads select numeric IDs; names resolve from the in-memory registry. JOINs allowed only in admin/reporting queries.

**ACID paths:** (1) pack purchase webhook: ledger insert + user upsert in one txn, idempotent on `stripe_ref`. (2) letter send: `SELECT balance FOR UPDATE` → `letter_charge` ledger row → `letters` row, one txn; Lob failure ⇒ compensating `refund` row, never an UPDATE. (3) admin refund: Stripe refund call → `refund` ledger row + `admin_audit` row in one txn (Stripe idempotency key = audit id).

## 7. In-memory lookup registry

Loads every `lu_*` table into typed O(1) maps at boot: `lookups.stateByCode('TX')`, `lookups.name('letter_status', 4)`, `lookups.rule(stateId, noticeTypeId)`. Polls `lu_meta.version` every 60s and atomically swaps on change; `POST /v1/admin/reload-lookups` forces it. Admin lookup edits go through the API (audited, version-bumped) — a phpMyAdmin edit is still caught by the poll. Injected into services; tests stub it with fixtures.

## 8. Payments (Stripe) & the checkout pipeline

Checkout Sessions for letters and credit packs; webhooks are the source of truth (idempotent on `stripe_ref`); account auto-created on `checkout.session.completed` with a magic-link welcome email. Refunds only via the admin console (§11). No card data on our servers.

**Implemented pipeline (`services/fulfillment.ts`):** `POST /v1/checkout` stores the complete wizard draft in `checkout_sessions.draft_json` (product re-derived from the state rule; client prices are never trusted) → provider checkout → `pending → paid` (webhook or mock pay page; conditional UPDATE so duplicates are no-ops) → `paid → fulfilling → fulfilled` in one claim: upsert user, encrypted parties, letter, ledger (`payment` in / `letter_charge` out), render final PDF, dispatch mail, receipt email. Multi-step states schedule the whole sequence (§9) and run day-0 steps immediately. Free prep kits skip payment (`payment_provider=free`) and email notice + service instructions + proof-of-service form. Any failure after payment → `failed`, compensating refund via the provider, ledger `refund` row, owner alert email.

**Provider adapters (`providers/`):** `PaymentsProvider` (Stripe | mock), `MailProvider` (Lob | mock = PDF emailed to sender), `EmailProvider` (Resend | mock = `mock_outbox` table). Selected by env; overridable per request by cookie `nf_test_mode=1` when `ALLOW_TEST_MODE_COOKIE=true` (dev/CI only — boot refuses it in production). Cypress specs use the cookie so the full browser flow runs without touching Stripe/Lob.

**Transaction log (`services/txlog.ts`):** append-only JSONL, one file per UTC day in `TXLOG_DIR`, fsync'd `start` before and `end` after every external call and every fulfilment run. Second source of truth independent of MariaDB; unmatched `start` lines are the replay candidates (replay tooling deferred).

## 9. Letter pipeline (Lob) & evidence packs

render (HTML template + facts → Chromium PDF) → dispatch to Lob (idempotency key = letter id) → Lob webhooks append `letter_events` → on delivered/returned, build evidence pack (letter PDF + tracking + generated affidavit of mailing) to R2, sha256 recorded. Failures land in the admin letters queue for one-click redispatch.

## 10. MCP server (door 3)

Inside `apps/api` at `/mcp` (Streamable HTTP), auth via `api_keys`. Tools share zod schemas with REST: `draft_notice`, `preview_letter`, `send_certified`, `track_delivery`, `get_evidence_pack`, `check_balance`, `list_vault_parties`. `send_certified` requires a prior `preview_id`, payment on file, and `confirm: true` — enforced in the service layer for every door.

## 11. Admin console (`apps/admin`)

Separate static-export Next app on `admin.noticefox.com`, own Railway service, IP-allowlist option at the edge. **Auth:** `admin_users` with magic link **+ TOTP** (money moves here; two factors non-negotiable). Every mutating action requires a `reason` string and writes `admin_audit`.

Complete v1 functionality (derived from the business plan):

- **Dashboard (innovation accounting):** letters/week, GMV, contribution margin, cohort funnel (visitor→signup→funded→first letter→repeat), repeat-pack rate, refund rate, CAC by promo code, public letters-sent counter toggle.
- **Users:** search; profile with ledger, letters, vault, API keys, consents; grant credit (bonus/adjustment); disable/enable; send support magic link; account notes.
- **Money:** ledger browser with filters; **one-click refund** (full/partial → Stripe + compensating ledger entry); export CSV; failed-payment view.
- **Letters/ops:** queue views by status (failed, returned, stuck-in-transit); full event timeline per letter; **redispatch**; cancel-while-queued; rebuild evidence pack; download artifacts; Lob/Stripe **webhook-failure retry** screen.
- **Compliance:** review queue (FDCPA flags, content screening, volume anomalies, user reports) with approve/reject + reason; blocklist.
- **Compliance library:** edit `lu_notice_rules` per state/notice type (statute cites, min days, allowed methods) and notice **templates** with test-render preview — the moat gets maintained here, not in phpMyAdmin.
- **Lookups:** generic editor for `lu_*` rows (rename-safe by design).
- **Growth:** promo-code CRUD + usage stats (channel attribution for the 90-day plan).
- **Audit:** searchable log of every admin action.

## 12. Screen inventory

**Public site (`web`, static/SEO):**
S1 Landing/home · S2 Pricing · S3 How it works · S4 Sample evidence pack · S5 State/notice-type SEO pages (`/notices/[state]/[type]`, ~50×N generated) · S6 Free template pages (SEO lead magnets) · S7 Legal (ToS, privacy, not-a-law-firm) · S8 Contact/support.

**Wizard & checkout (`web`, SPA):**
W1 Wizard Q&A (5 steps, one component, progress) · W2 Verdict panel (notice type + service method + deadline) · W3 Letter preview (unwatermarked, full-size modal with Download, since Dec 2026) + sample evidence pack · W4 Checkout hand-off (letter or credit pack, promo code) · W5 Payment success/failure return.

**Customer app (`web`, SPA, authed):**
A1 Magic-link login / check-email · A2 Dashboard (letters list + balance) · A3 Letter detail (timeline, tracking, evidence download) · A4 Vault: parties list/edit · A5 Buy credits · A6 Account settings (email, phone+SMS consent, API keys for MCP) · A7 Ledger/receipts.

**Admin console (`admin`):**
AD1 Login (magic link + TOTP) · AD2 Metrics dashboard · AD3 Users list/search · AD4 User detail (ledger, letters, vault, notes, actions) · AD5 Ledger browser · AD6 Refund flow (modal with reason) · AD7 Letters queues (by status) · AD8 Letter detail (timeline, redispatch, cancel, rebuild evidence) · AD9 Review queue (compliance) · AD10 Compliance-library editor (rules per state) · AD11 Template editor + test render · AD12 Lookup-table editor · AD13 Promo codes · AD14 Webhook failures/retry · AD15 Audit log · AD16 Admin users management.

*(Phase 3 adds: SMS conversation viewer + consent status per user.)*

## 13. Testing (Vitest, Jest-compatible)

**Runner:** Vitest — identical `describe/it/expect` API to Jest, native TS/ESM, fast in a pnpm monorepo. (If you want literal Jest, it's a config swap; every test file is source-compatible.)

- **Unit (the bulk):** services with the DB behind a driver-level fake and the lookup registry stubbed with fixtures. Mandatory suites: **ledger invariants** (balance_after chain, no negative sends, idempotent webhooks, compensating refunds), **pricing**, **notice rules engine** (state × type → method/deadline; every seeded state asserted), **affidavit generation**, zod schema round-trips.
- **Integration:** Fastify routes against a real MariaDB in Docker (spun up in CI as a service container), covering auth flows, transaction rollback on Lob failure, webhook idempotency (delivering the same Stripe event twice), and admin authz (customer token must 403 on `/v1/admin/*`).
- **E2E (Cypress, `apps/web/cypress`):** browser specs run against the local stack with the `nf_test_mode` cookie: invoice wizard → mock checkout → fulfilment → receipt in `mock_outbox`; California free kit. Add one Stripe-test-card path once keys exist.
- **Coverage gates in CI:** `services/` ≥ 90%, overall ≥ 75%. Ledger and rules files at 100% branch or the build fails.

## 14. Security & compliance

**Admin hardening (no IP allowlist — laptop-nomad friendly, decided v1.2):** magic link + TOTP at login, plus **passkey/WebAuthn support** (device-bound, phishing-proof — register your laptop once); strict rate limiting + lockout on admin login; 8-hour admin sessions with re-auth required for money actions (refund, credit); admin app on an unadvertised hostname, `noindex`, never linked from the public site; **email alert to the owner on every sensitive admin action** (refund, credit grant, admin-user change, rule edit) so a compromised session cannot act silently; Cloudflare Access (identity-based zero-trust) in front of the admin domain when a team exists. Admin API role-gated, every mutation audited with reason; PII (party addresses, facts_json) AES-256-GCM at rest; phpMyAdmin private, break-glass only, read-only account for browsing; FDCPA attestation on every letter with flags to the review queue; UPL disclaimers on every door including MCP tool descriptions; per-user volume caps; nightly `mariadb-dump` per environment to R2 (30-day retention); evidence bucket versioned + immutable.

## 15. Environments, branches & CI/CD

**Branch model (day one):**
```
feature/* ──PR──▶ develop ──auto-deploy──▶ Railway env: dev
develop  ──PR (promotion)──▶ main ──auto-deploy──▶ Railway env: production
```
- `main` and `develop` are protected: PRs only, CI green required. Hotfixes branch off `main`, merge back to both.
- **CI (GitHub Actions, every push/PR):** pnpm install → lint (eslint+prettier) → typecheck → Vitest unit+integration (MariaDB service container) → build all apps. Coverage gates enforced here.
- **CD (Railway GitHub integration):** each Railway service watches its branch — `dev` env watches `develop`, `production` watches `main` — and redeploys on push *after* CI passes (Railway "wait for CI" check). Migrations run on deploy via a release command (`node packages/db/migrate.js`), forward-only, numbered.
- **Environment separation:** separate MariaDB instances, R2 buckets, and key sets. Dev uses Stripe test mode + Lob test key; synthetic seed data only — never production PII in dev.

**Env vars (zod-validated at boot, fail fast):**
```
NODE_ENV · DATABASE_URL · SESSION_SECRET · ADMIN_SESSION_SECRET · PII_ENC_KEY
STRIPE_SECRET_KEY · STRIPE_WEBHOOK_SECRET · LOB_API_KEY · RESEND_API_KEY
R2_ENDPOINT · R2_BUCKET · R2_ACCESS_KEY · R2_SECRET
APP_ORIGIN · ADMIN_ORIGIN · API_ORIGIN · LOOKUP_POLL_SECONDS
```
Front-end builds bake `NEXT_PUBLIC_API_ORIGIN` per environment.

## 16. Build order (revised for admin + CI/CD)

1. **Week 1:** repo scaffold + CI pipeline + Railway dev/prod environments wired to branches (deploy "hello world" through the full pipeline first — plumbing before features). Migrations + seeds (all `lu_*`, nationwide demand-letter rules + TX), query helper, lookup registry, quote/preview services + tests, wizard UI through verdict panel. *(Concierge test + 10DLC filing run in parallel, off-code.)*
2. **Week 2:** Stripe checkout/webhooks/ledger (+ ledger test suite), Lob sandbox + webhooks, evidence packs, magic-link auth, customer dashboard, **admin console core: login+TOTP, users, ledger+refund, letters queue+redispatch, audit log**.
3. **Week 3:** MCP endpoint + API-keys UI, SEO state pages, **admin: metrics dashboard, review queue, rules/template editors, promo codes, webhook retry**, Playwright happy paths, registry submissions, launch.

## 17. Resolved decisions (v1.2)

1. **Name/domain: NoticeFox · noticefox.com** (registered). All docs and configs use it.
2. **Admin security:** no IP allowlist; layered hardening instead — see §14.
3. **Public letters-sent counter: included.** `GET /v1/stats` returns `{ letters_sent }` (cached 60s); shown on the landing page as social proof and used for build-in-public posts; admin dashboard has the toggle.
4. **Preview rendering:** Chromium stays inside the API container for v1 (simple, adequate); split to a dedicated render worker only if preview latency degrades under load. No action needed now.

## 18. Cease and desist letter types (planned, v1.4)

*Source of the product decisions: `../noticefox-research/strategy/cease-and-desist-evaluation.md`
(rev. 2, Decision record, Dec 20 2026). This section is the build plan only; the "why" lives
there. Nothing in this section is built yet. Track progress in `STATUS.md` §8.*

### 18.1 Scope: one combined launch

| Notice type slug (new `lu_notice_types` row) | Who sends | State rules | Product | Price |
|---|---|---|---|---|
| `stop_contact_collector` (FDCPA § 1692c(c)) | Consumer, to a debt collector | One national template; 51 rows, same template, state-law cite added later | `stop_collector_certified` | $14.99 (certified + evidence pack; template preview free) |
| `stop_contact_personal` (harassment and threats) | Individual, to a person they know | Per-state row (does prior notice count in the stalking/harassment statute) + protective-order table (18.5) | `stop_personal_certified` | $19.99 (certified + evidence pack, Notice Fox return address included) |
| `presuit_ca_clra` · `presuit_ma_93a` · `presuit_tx_dtpa` | Consumer or small business, to a business | One row each in its state; other states not offered until researched | `presuit_notice` | $29.99 (certified + evidence pack + deadline tracker) |
| Contact log (vault feature, not a letter) | Harassment senders | none | none | Free |
| Protective / restraining order kit (prepare-only) | Harassment senders | Protective-order table (18.5) | `protective_order_kit` | $0, **no donation ask** |
| Attorney tier: IP, defamation, non-compete | Referred, never self-served | none | none (referral or waitlist) | $199–249 retail via partner, later |

"General stop contact" in plain-language copy means `stop_contact_personal`. Follow-up
first-class ($2.49) and credit packs apply to all paid types once packs are purchasable.

**Fixed-list rule.** The customer picks the letter type from this list on a chooser page
(`/stop-contact`). No code path reads a story and picks a legal theory. Attorney-tier types
appear on the chooser only as a link to the referral page.

### 18.2 Changes shared by every flow (build these first)

1. **Required acknowledgment on every order**, existing flows included. Checkbox text:
   "I understand Notice Fox is not a law firm, does not give legal advice, and only provides
   templates and sends mail." Schema: `uplAcknowledged: z.literal(true)` on every checkout
   draft in `packages/shared`, same pattern as `firstParty`. Storage: `checkout_sessions.upl_ack_at`
   and `letters.upl_ack_at` (`DATETIME(3) NOT NULL` for new rows), plus
   `upl_ack_text_version` (`SMALLINT`, FK to a new `lu_disclaimer_versions` table holding the
   exact wording) so we can prove which wording was accepted. Repeat the disclaimer on the
   preview and the receipt email.
2. **Per-type attestations instead of one FDCPA flag.** `firstParty` stays on the business
   demand and landlord schemas. The consumer stop letter attests "this debt is claimed
   against me"; the harassment letter attests the refusal conditions in 18.4. Make
   `letters.fdcpa_attested_at` nullable and add `attestations_json` (encrypted like
   `facts_json`) holding `{kind, at}` entries.
3. **Checkout draft kinds.** `checkoutDraftSchema` gains `stop_collector`, `stop_personal`
   and `presuit`. `fulfillment.allowedProducts()` maps each kind to exactly one product;
   prices still come only from `lu_products`.
4. **Type-aware content screen** (`services/contentScreen.ts`), run at preview and again at
   checkout on every free-text field:
   - Demand, pre-suit and collector letters: block police, criminal, prosecute, arrest,
     immigration, "expose", "go public", and any money demand paired with those.
   - Harassment letter: the fixed template may say the sender intends to seek a protective
     order and report contact to law enforcement; user text may not add threats, and any
     money or property demand is blocked outright. As built, the letter has no free text;
     the two names are screened for threat words too ("hurt", "kill", "or else"…).
   - Labels such as "thief" or "fraud" in user text are flagged; facts render as "I state that…".
   - A block returns a plain-language reason in the wizard. A borderline match writes a
     `review_queue` row (table exists) and holds the letter for admin review.
5. **Chooser and landing pages** in `apps/web`: `/stop-contact` (chooser), one landing page
   per type, one wizard component per type (`CollectorStopWizard`, `PersonalStopWizard`,
   `PresuitWizard`), each with its own zustand store, same conventions as the two existing
   wizards.

### 18.3 Debt-collector stop letter

- National template `stop_collector_v1` (`services/stopCollectorTemplate.ts`): names the
  account reference, states the request to cease communication under 15 U.S.C. § 1692c(c),
  no admission of the debt. Copy keeps this clearly apart from the business demand flow.
- Wizard: collector name and address → account reference → sender details → acknowledgment
  → plan screen → preview → checkout.
- Open with counsel before bundling: the § 1692g validation request. Ship the stop letter alone.

### 18.4 Personal harassment and threats letter

- **Return address.** The mail `from` is always Notice Fox's own mailing address, stored in
  the database (Kim, Dec 20 2026), not in env or code: a new `app_settings` table
  (`setting_key`, `value_json`, `updated_by_admin_id`, `updated_at`), key `return_address`,
  read straight from the database at use time (`services/settings.ts`), so a change applies
  to the next letter. Kim edits it on an
  admin **Settings** screen (AD17); each change writes `admin_audit` and emails the owner.
  The value is never committed to the public repo: the migration creates the table empty,
  and fulfilment refuses to mail a harassment letter while no return address is set.
  Returned mail comes to us; a returned letter sets status `returned` and emails the sender.
- **Safety screen** (wizard step 1, before any facts): is the recipient a current or former
  partner, have they threatened violence, do they have access to weapons. Any yes shows the
  danger warning, the National Domestic Violence Hotline, and a button straight to the free
  kit without sending. We inform; we never block on these answers.
- **Sender on record instead of an ID check** (Kim, Dec 20 2026: no identity-check vendor).
  The sender must give their real name and home address; both are stored encrypted on the
  order like other party data and never printed on the letter. Before payment the wizard
  shows a warning: Notice Fox keeps a record of who sent each letter and their address,
  misusing this service to harass someone breaks our terms, and we will refuse further
  letters and respond to lawful requests from courts and police. The sender ticks that they
  have read it; the time is stored in `attestations_json`.
- **Refusals (attested, checked server-side):** recipient holds a protective order against
  the sender; recipient has sent the sender a stop-contact letter; the address was found by
  tracking or searching for the person. Any yes refuses the order with a plain explanation.
- **One letter per recipient.** `letters.recipient_key` = HMAC-SHA256 (server secret) of the
  normalised recipient name + address, indexed. A second `stop_contact_personal` from the
  same sender to the same key is refused; a different sender to the same key writes a
  `review_queue` row. HMAC because party data is encrypted and cannot be compared directly.
- **Template** `stop_personal_v1`: not a court order (said plainly on the preview and the
  receipt), the request to stop all contact, the lawful next steps sentence, no money.
- **Evidence.** The certified receipt and evidence pack are the product; the kit (18.5)
  reuses them as exhibits.

### 18.5 Protective-order kit and contact log (free)

- **Research table** `lu_protective_orders`: `(state_id, order_type_id → lu_protective_order_types,
  relationship rule, filing fee cents, fee waived under VAWA flag, court form URL + form id,
  who serves, statute cite, prior_notice_counts flag, reviewed)`. Order types: domestic
  violence, dating violence, stalking, civil harassment. Unreviewed rows show the DRAFT
  banner, as landlord rows do. Launch states CA, MA, TX at minimum, then TX FL CA NY IL.
- **Kit** (`services/protectiveKit.ts`, like `serviceKit.ts`): which petition fits the
  relationship the sender chose (a lookup from their answers, not advice), links to the
  court's own forms, the certified letter and receipt as an exhibit, the contact log printed
  as a dated chronology, and a police-report version of the same chronology. Prepare-only,
  never mailed by us, `$0` with no donation ask.
  As built (2026-12-21): stateless, nothing about the customer is stored, so no product row and
  no order; the customer types the incident log into the page and it goes straight into the PDF.
- **Contact log**: new table `contact_log_entries (id, user_id, letter_id NULL, occurred_at,
  channel_id → lu_contact_channels, note_enc, created_at)` plus `evidence_files` rows for
  screenshots (R2). Append-only; a correction is a new entry. **Needs customer accounts**
  (magic-link auth, §16 week 2), which are not built yet, so the log ships after auth.

### 18.6 Statutory pre-suit notices (CA CLRA, MA 93A, TX DTPA)

- One `lu_notice_rules` row per state, `reviewed = 0` until checked against the primary
  source, with the existing columns plus new ones: `required_elements_json` (checklist the
  wizard enforces: act or practice, injury, relief or damages by category), and
  `wait_days` (30 CA and MA, 60 TX). CA's row requires certified mail with return receipt.
- Templates `presuit_ca_clra_v1`, `presuit_ma_93a_v1`, `presuit_tx_dtpa_v1`.
- **Deadline tracker**: at fulfilment, schedule a `followup_reminder` job (kind exists) for
  delivery date + `wait_days`; the email tells the sender the waiting period has passed and
  what the statute allows next. Before delivery tracking (Lob webhooks) exists, count from
  the mailing date plus the rule's `mail_buffer_days`, and say so in the email.
- A "notice served" exhibit page (letter, tracking, dates) for a later complaint.

### 18.7 Attorney tier

Static page `/attorney-letters` explaining which matters need a lawyer, with a waitlist
form that posts to the existing `/v1/feedback` route (`context = 'attorney_waitlist'`) until
a partner is signed. No fee split; partner terms need counsel.

### 18.8 Tests

- Vitest: each new template (required elements present, banned terms absent, harassment
  body never contains the sender address), `contentScreen` (per-type block and allow
  lists), `allowedProducts` for each new kind, recipient-key refusal, acknowledgment
  required on every checkout kind, pre-suit reminder date maths per state.
- Cypress: one spec per new wizard (collector stop → mock checkout → receipt in
  `mock_outbox`; harassment with safety screen "yes" → kit without sending; MA 93A notice →
  reminder job scheduled), and the acknowledgment checkbox blocking checkout in the
  existing two wizards.
- `docs/TESTING.md`: a hand-test section per type as each lands.

### 18.9 Build order

1. **Shared foundations** (18.2 items 1–3): migration, acknowledgment checkbox in the two
   existing wizards, attestation columns, new draft kinds. Small, and the existing flows
   benefit immediately. *(Checkbox, migration 009 and attestation columns done Dec 20 2026;
   draft kinds land with each letter type.)*
2. **Debt-collector stop letter** (18.3): one template, no state variation; proves the new
   chooser, content screen and checkout kinds end to end.
3. **Pre-suit notices** (18.6) for CA, MA, TX with the reminder job.
4. **Harassment letter** (18.4): return address, safety screen, refusals, recipient key,
   sender-on-record warning.
5. **Protective-order kit** (18.5) once the research table rows exist for the launch states.
6. **Contact log** after magic-link auth and the dashboard land.
7. **Attorney page** (18.7), any time; it is static.
8. **Launch gate:** attorney review of every new template, the block list and the safety
   copy (Kim confirmed review will happen); pre-suit and protective-order rows
   `reviewed = 1` for launch states; return address entered on the admin Settings screen
   in each environment. The Settings screen needs admin login (§11), which is not built
   yet, so admin login moves ahead of the harassment letter.

### 18.10 Not code, but blocks launch

Attorney review (as above) · research rows for the protective-order table ·
counsel's view on bundling the § 1692g validation request · an attorney partner (or the
waitlist stays).
