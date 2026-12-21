# NoticeFox — build status against the original plan

*Last verified: 2026-12-20 (C&D plan added in §8 the same day), by reading the code, migrations and git history on `develop`
(HEAD `a09c295`, 19 commits; last code commit `50bb122`, Aug 31 2026). Tests were not
re-run for this file. Update it whenever an item moves.*

**What "the original plan" means here:** `docs/ARCHITECTURE.md` (v1.3) §16 build order,
§5 endpoints, §11 admin console, §12 screen inventory, §13 testing, §14 security, §15 CI/CD,
plus the scope list in `docs/archive/handoff-vibe-coding.md`. Business/legal plans live in
`../noticefox-research/` and are not tracked here.

Legend: `[x]` done and in the code · `[~]` partly done (note says what's missing) · `[ ]` not started

---

## 0. Housekeeping

- [x] Unwatermarked previews + full-size `PreviewModal` with Download, committed in
  `2677245` (Dec 20 2026). ARCHITECTURE.md §12 W3 updated to match.
- [ ] `Claude outputs/` folder: decide whether to move it to `../noticefox-research/` or
  add it to `.gitignore`.

## 1. Week 1 — plumbing and wizard (plan §16.1)

- [x] pnpm monorepo: `apps/{web,admin,api}`, `packages/{shared,db}`
- [x] Docker local stack (MariaDB + phpMyAdmin, configurable host ports)
- [x] Migrations 001–008 + lookup seeds; `lu_*` everywhere, no ENUMs
- [x] In-memory lookup registry with `lu_meta.version` polling (`lookups/registry.ts`)
- [x] Quote service (`services/notice.ts`) and rules engine (`services/rules.ts`)
- [x] Demand-letter rules nationwide; landlord pay-or-quit rules for all 51 jurisdictions
      (custom bodies TX FL CA NY IL, generic template elsewhere)
- [x] Preview service: HTML → PDF via Playwright Chromium
- [x] Invoice wizard and landlord wizard, each with its own landing page
      (`/get-paid`, `/landlords`, `/wizard/invoice`, `/wizard/landlord`)
- [x] CI workflow: install → typecheck → migrate → test → build, MariaDB service
- [x] Railway config files (`apps/*/railway.json`, Dockerfiles)
- [ ] **Railway dev + production environments actually created** and a "hello world" deployed
      through the pipeline (plan said do this first; never done)
- [ ] **GitHub remote.** `git remote -v` is empty, so CI has never run on GitHub.
- [ ] Branch protection on `main`/`develop` (needs the remote first)

## 2. Week 2 — money, mail, auth, admin core (plan §16.2)

### Checkout and payments
- [x] `POST /v1/checkout` storing the full wizard draft; product re-derived server-side
- [x] Payments adapter Stripe | mock; mock pay page `/v1/mock/checkout/:ref`
- [x] `POST /v1/webhooks/stripe` for `checkout.session.completed` (signature-verified, idempotent)
- [x] Fulfilment: user upsert, encrypted parties, letter, ledger rows, final PDF, mail, receipt
- [x] Compensating refund + owner alert on failure after payment
- [x] Tiered products incl. `notice_full_service` $34.99, free prep kit + donation
- [x] Payment-check confirmation gate for the final sequence letter (Iowa)
- [x] JSONL transaction log around every external call
- [~] Ledger: `payment`/`letter_charge`/`refund` rows written. **Missing:** prepaid credit
      packs (`pack_50_earlybird` seeded but not purchasable), `GET /v1/balance`, paying a
      letter from balance (`SELECT … FOR UPDATE` path in §6), promo codes at checkout
- [ ] Real Stripe test keys wired and one real Stripe-test-card run
- [ ] Txlog replay tooling (deliberately deferred)

### Mail (Lob) and evidence
- [x] Mail adapter Lob | mock (mock emails the final PDF to the sender)
- [x] Email adapter Resend | mock (`mock_outbox` table)
- [ ] Real Lob test key and a sandbox letter
- [ ] `POST /v1/webhooks/lob` → `letter_events` (tracking statuses: in_transit, delivered, returned)
- [ ] Evidence packs: letter PDF + USPS tracking + generated affidavit of mailing, sha256,
      written to Cloudflare R2 (`evidence_files` table exists, nothing writes it; no R2 code)
- [ ] `GET /v1/letters/:id/evidence`, sample evidence pack page (S4)

### Customer auth and dashboard
- [ ] Magic-link auth: `POST /v1/auth/magic-link`, `POST /v1/auth/verify`
      (`sessions`, `magic_links` tables exist, unused)
- [ ] Welcome magic-link email when the account is auto-created at checkout
- [ ] Screens A1 login · A2 dashboard (letters + balance) · A3 letter detail (timeline,
      tracking, evidence) · A4 vault parties · A5 buy credits · A6 account settings
      (email, phone + SMS consent, API keys) · A7 ledger/receipts
- [ ] Endpoints `POST /v1/letters`, `GET /v1/letters/:id`, `GET|POST /v1/vault/parties`
- [~] Vault: parties are saved (encrypted) during fulfilment, but there is no way to read or reuse them

### Admin console core (plan §11, week 2 part)
- [x] **Admin login** (2026-12-20, migration 012): magic link (15 min, single use) + authenticator
      code (TOTP, enrolled on first sign-in with a QR code), 8-hour httpOnly session cookie,
      rate limits, lockout after 10 wrong codes, `admin_audit` rows, owner email on enrolment.
      Admins are added with `pnpm --filter @noticefox/api admin:create`. TESTING.md §12
- [ ] Admin auth extras: passkeys, re-auth for money actions
- [ ] AD3/AD4 users list + detail, grant credit, disable/enable, support magic link
- [ ] AD5/AD6 ledger browser + one-click refund (Stripe + ledger + `admin_audit` in one txn)
- [ ] AD7/AD8 letters queues by status, event timeline, redispatch, cancel, rebuild evidence
- [ ] AD15 audit log; `admin_audit` written on every mutation with a reason
- [~] `/v1/admin/*`: auth, `me`, logout and return-address settings exist (`routes/admin.ts`); the rest of §5 not yet

## 3. Week 3 — MCP, SEO, admin extras, launch (plan §16.3)

- [ ] MCP server at `/mcp` (Streamable HTTP, `api_keys` auth) with tools `draft_notice`,
      `preview_letter`, `send_certified`, `track_delivery`, `get_evidence_pack`,
      `check_balance`, `list_vault_parties`; `send_certified` requires preview_id + payment + `confirm: true`
- [ ] API-keys UI (A6) and submission to the Anthropic connector directory and registries
- [ ] SEO state pages `/notices/[state]/[type]` via `generateStaticParams` (S5)
- [ ] Free template lead-magnet pages (S6)
- [ ] Public pages still missing: S2 Pricing, S4 sample evidence pack, S7 Legal (ToS, privacy,
      not-a-law-firm page), S8 Contact. Done: S1 home, S3 how-it-works, landing pages.
- [ ] Admin extras: AD2 metrics dashboard, AD9 review queue (FDCPA/content flags),
      AD10 rules editor, AD11 template editor + test render, AD12 lookup editor,
      AD13 promo codes, AD14 webhook-failure retry, AD16 admin users
- [ ] `POST /v1/admin/reload-lookups`
- [~] Public counter: `GET /v1/stats` exists; admin toggle does not

## 4. Phase 3 — SMS bot (handoff weeks 4–5)

- [ ] Twilio SMS bot over the same services
- [ ] A2P 10DLC registration (plan said file in week 1; off-code)
- [ ] TCPA consent checkbox at checkout; SMS conversation viewer in admin

## 5. Testing (plan §13)

- [x] Hand-test guide for everything built: `docs/TESTING.md` (2026-12-20)

- [x] Vitest unit: `apps/api/test/` jobs, landlordTemplate, notice, pii, serviceKit,
      template, txlog; `packages/shared/test/money.test.ts`
- [x] Cypress e2e: `checkout-mock.cy.ts` (invoice → mock checkout → receipt),
      `landlord-kit.cy.ts` (California free kit)
- [ ] Ledger invariant suite (balance chain, no negative sends, idempotent webhooks, refunds)
- [ ] Fulfilment / checkout service tests (no test file covers `fulfillment.ts`)
- [ ] Integration tests: Fastify routes against real MariaDB, webhook delivered twice,
      rollback on Lob failure, customer token 403 on `/v1/admin/*`
- [ ] Coverage gates in CI (services ≥ 90%, overall ≥ 75%, ledger/rules 100% branch)
- [x] Root `package.json` scripts restored (2026-12-20; commit `2677245` had replaced it with an `npm init` stub, which broke `pnpm dev`/`migrate`/`test`). Stray root `index.js` from the same stub can be deleted.
- [ ] Lint: eslint + prettier (`pnpm lint` is a no-op; CI has no lint step)
- [ ] One Stripe-test-card Cypress path once keys exist

## 6. Security and ops (plan §14–15)

- [x] PII encryption AES-256-GCM app-side (`services/pii.ts`)
- [x] Env validated with zod at boot; `ALLOW_TEST_MODE_COOKIE` refused in production
- [x] Global rate limit (120/min) on the API
- [x] FDCPA first-party attestation (`firstParty: z.literal(true)`) on request schemas
- [x] "Not a law firm" copy on home, landing pages and both wizards
- [ ] Per-user volume caps; review-queue flags (`review_queue` table unused)
- [ ] Nightly `mariadb-dump` to R2, versioned immutable evidence bucket
- [ ] Production env vars and secrets (`SESSION_SECRET`, `ADMIN_SESSION_SECRET`, R2_*)

## 7. Legal and content blockers before launch (not code, but block go-live)

- [ ] **Attorney review of all 51 landlord templates.** Only TX FL CA NY IL are marked
      `reviewed = 1`; others show a DRAFT banner.
- [ ] Iowa second notice (§ 648.3 notice to quit) template: pending attorney review; the job
      alerts the owner instead of mailing.
- [ ] NY 5-day certified-mail SKU (listed in the Aug 31 handoff "next up"; not built)
- [ ] Stripe, Lob, Resend accounts with a verified sending domain
- [ ] Concierge test results (r/freelance demand letters) — tracked on the research side

## 8. Cease and desist letter types (planned Dec 20 2026, ARCHITECTURE.md §18)

Kim approved one combined launch. Build order follows §18.9; nothing below is built yet.

- [x] **Required acknowledgment checkbox** (2026-12-20): migration 009 (`lu_disclaimer_versions`,
      `upl_ack_at` + `upl_ack_version_id` on `checkout_sessions` and `letters`, nullable
      `fdcpa_attested_at`, `attestations_json`); `uplAcknowledged: z.literal(true)` on
      `checkoutRequestSchema`; `LegalAcknowledgment` component in both wizards; Vitest
      `packages/shared/test/checkout.test.ts`; both Cypress specs tick it; TESTING.md §9
- [~] New draft kinds in `checkoutDraftSchema` and `allowedProducts()`: `stop_collector`, `presuit`, `stop_personal` done
- [~] Content screen `services/contentScreen.ts` (threat terms + labels) runs at preview and checkout
      for the stop letter. Not yet: switched on for the invoice and landlord flows, `review_queue` writes
- [x] `/stop-contact` chooser page (2026-12-20); other types show "Coming soon" until built
- [x] **Debt-collector stop letter** ($14.99, 2026-12-20): migration 010 (type 5, product 7, 51 rule
      rows, `reviewed = 0`), `stopCollectorTemplate.ts`, `CollectorStopWizard` at `/wizard/stop-collector/`,
      own-account attestation in `attestations_json`, own receipt wording, Vitest `stopCollector.test.ts`,
      Cypress `stop-collector.cy.ts`, TESTING.md §10. Needs attorney review of the template
- [x] **Pre-suit notices** CA CLRA / MA 93A / TX DTPA ($29.99, 2026-12-20): migration 011 (types 6–8,
      product 8, `wait_days` + `required_elements_json` on rules, rows checked against primary
      sources, `reviewed = 0`), `presuitTemplate.ts`, `PresuitWizard` at `/wizard/presuit/`,
      deadline reminder (`followup_reminder` job, counted from mailing + 5 days until Lob tracking
      exists), Vitest `presuit.test.ts`, Cypress `presuit.cy.ts`, TESTING.md §11. Not yet: the
      "notice served" exhibit page; more states. Needs attorney review (incl. whether electronic
      return receipt meets CA's "return receipt requested")
- [x] **Return address in the database** (2026-12-20): `app_settings` table, admin Settings screen
      (AD17, `apps/admin/app/settings`), audited with a reason, owner emailed on change.
      Kim enters the address there; the value is not in the repo
- [x] **Harassment stop-contact letter** ($19.99, 2026-12-20): migration 013 (type 9, product 9,
      51 rule rows `reviewed = 0`, `letters.recipient_key`/`sender_key`, review reason 5
      `repeat_recipient`), `stopPersonalTemplate.ts` (no sender address, no money, no free text),
      `partyKey.ts` (HMAC of normalised name + address), mailed from the `app_settings` return
      address (checkout answers 503 until it is set), one letter per sender per recipient (409),
      other senders to the same recipient go to `review_queue`, safety screen + hotline, four
      refusal checks + misuse warning in `attestations_json`, violence words blocked in names,
      `StopPersonalWizard` at `/wizard/stop-harassment/`, Vitest `stopPersonal.test.ts`, Cypress
      `stop-personal.cy.ts`, TESTING.md §13. Not yet: address-confidentiality-program flow
      (schema flag only), admin view of `review_queue`. Needs attorney review
- [x] **Protective-order kit** (free, 2026-12-21): migration 014 (`lu_protective_order_types`,
      `lu_protective_orders` with CA/MA/TX rows checked against court pages, `reviewed = 0`),
      `services/protectiveKit.ts`, stateless `POST /v1/protective-kit` (PDF) and
      `GET /v1/protective-orders`, page `/protective-order-kit/` (nothing saved, "Leave this site"
      button), linked from the chooser, the harassment safety step and its receipt. No product row:
      nothing is sold or stored. Vitest `protectiveKit.test.ts`, Cypress `protective-kit.cy.ts`,
      TESTING.md §14. Not yet: more states, contact-log import (needs accounts)
- [x] Kim's changes (2026-12-21): `/stop-contact/unknown-caller/` free page for collection calls
      from an unknown caller (what to say, validation notice, DNC Registry doesn't cover
      collectors); collector account number optional; benefit line on the harassment safety
      step; pre-suit "date you dealt with the business" with examples and a CA/TX purchase note
- [ ] Contact log (free): `contact_log_entries`, screenshots on R2. **Blocked on magic-link auth
      and the dashboard (§2).**
- [x] **Attorney-tier page** `/attorney-letters/` (2026-12-21) with waitlist stored via `/v1/feedback`
      (`context = 'attorney_waitlist'`, matter type only, no case details), linked from the chooser;
      Cypress `attorney-waitlist.cy.ts`, TESTING.md §15
- [~] Launch gate: attorney review of the new letter templates done (Kim, 2026-12-21; migration 015
      sets `reviewed = 1` for types 5–9). Still open: protective-order court rows (`lu_protective_orders`
      `reviewed = 0`); California pre-suit return receipt (attorneys: "it depends"; USPS allows paper +
      electronic together, but Lob offers electronic only); return address entered in admin Settings
      per environment

## Next up, in order

1. Cease and desist: decide the California return-receipt route; the contact log waits on customer accounts (§2).
2. Create the GitHub remote, push `develop`/`main`, confirm CI is green.
3. Real Stripe/Lob/Resend test keys + Railway dev environment.
4. Magic-link auth + customer dashboard (A1–A3, A7) + `/v1/letters` endpoints.
5. Admin core: login + TOTP, users, ledger + refund, letters queue + redispatch, audit.
6. Lob tracking webhooks + evidence packs on R2.
7. MCP endpoint + API keys.
8. SEO state pages, Pricing/Legal/Contact pages, admin extras.
9. SMS bot.
