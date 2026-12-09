> **Archived 2026-12-09.** Superseded by `CLAUDE.md` at the repo root, which now carries build status and working rules. Kept for the record.

# Handoff Brief — Software Build (NoticeFox MVP)

> **Status update:** the software build happens in the ORIGINAL research chat (full context). This brief stays as the canonical summary of build decisions for any other session. Name is final: **NoticeFox / noticefox.com** (registered). The authoritative technical spec is `claude/architecture.md` (v1.2) — it supersedes the stack suggestions below. The live spec in the repo is `docs/ARCHITECTURE.md` (v1.3).

## Build progress (as of Aug 31, 2026 — repo `~/src/noticefox`, branch `develop`)
Done and verified end-to-end locally: monorepo scaffold, Docker stack, 8 SQL migrations, lookup registry, invoice wizard + landlord wizard (per-state rules for all 51 jurisdictions, attorney review pending), watermarked PDF previews, job engine with confirmation-gated multi-step sequences (Iowa), **checkout pipeline** (`POST /v1/checkout` → Stripe or mock pay page → paid → fulfilment: user/parties/letter/ledger, final PDF, mail dispatch, receipt; free prep kits for prepare-only states with service instructions + proof-of-service form; compensating refunds + owner alert on failure), **provider adapters** (`PAYMENTS_PROVIDER=stripe|mock`, `MAIL_PROVIDER=lob|mock`, `EMAIL_PROVIDER=resend|mock`; `nf_test_mode=1` cookie override only when `ALLOW_TEST_MODE_COOKIE=true`, refused in production), **append-only JSONL transaction log** (fsync'd start/end around every external call; replay tooling deferred), Cypress scaffold with two browser specs, success/cancel/confirm pages.

Next up: real Stripe/Lob/Resend keys in Railway dev env + Stripe webhook; magic-link auth + customer dashboard; admin console; Railway deploy; attorney review of templates; NY 5-day certified SKU; Iowa second-notice template; SMS bot; MCP server.

## What we're building (decided — don't relitigate unless something breaks)
NoticeFox: court-ready legal notices as a service. One engine, three doors (+ admin console), built in this order:

1. **Weeks 1–2 — Notice Wizard web app + tool layer** (this converts strangers; build first)
   - Free wizard: 5 inputs (state, situation, parties, amounts, dates) → exact notice type + valid service method + legal deadline
   - Watermarked letter preview + sample evidence pack (competence shown before payment)
   - Stripe checkout $19.99 (evidence pack) / $14.99 (plain certified); account auto-created at checkout; prepaid credit packs ($50 → $65 early bird); landlord full-service multi-step $34.99; prepare-only states free kit + donation
   - Send via Lob API (sandbox first); evidence pack = letter PDF + USPS tracking + affidavit of mailing
   - Customer vault seeds silently from wizard inputs
2. **Week 2–3 — Admin console** (refunds, user management, letter redispatch, compliance library editor, audit log — see architecture §11)
3. **Week 3 — MCP server** wrapping the same internal tools (draft_notice, preview_letter, send_certified, track_delivery, get_evidence_pack, check_balance) → submit to Anthropic connector directory + registries
4. **Weeks 4–5 — SMS bot** (Twilio; file A2P 10DLC registration in week 1; TCPA consent checkbox at checkout)

## Ratified stack (details in claude/architecture.md v1.2)
MariaDB 11/InnoDB + phpMyAdmin (break-glass only) · Next.js static-export SPA (TS + Tailwind + Zustand-when-needed) · Fastify API (no ORM, no GraphQL, in-memory lookup registry, no ENUMs — lu_* tables everywhere) · pnpm monorepo (apps/web, apps/admin, apps/api; packages/shared, packages/db) · magic-link auth (+ TOTP/passkeys for admin) · Vitest + Cypress · GitHub Actions CI → Railway CD · `develop`→dev env, `main`→prod env · Cloudflare R2 for evidence files · real/mock provider adapters + transaction log.

## MVP scope guards
- v1 use case: unpaid-invoice demand letter, nationwide. Landlord notices are live in the wizard for all 51 jurisdictions but gated by attorney review (DRAFT banner on unreviewed states).
- No lease generation, no e-sign yet (v2: self-hosted DocuSeal/Documenso on existing docs only).
- Hard-block third-party debt collection (FDCPA). "Not a law firm / not legal advice" everywhere. Verified sender identity per letter. Nothing sends without preview + explicit confirm + payment on file. Final sequence letters never send without landlord confirmation.

## Concierge test (runs BEFORE/DURING the build — Lean Startup)
Answer "client won't pay" threads on r/freelance; offer to prepare + certified-mail a demand letter for $20, fulfilled manually via Lob dashboard. ≥10 paid = validated; <3 = pivot to landlords before writing more code.

## Reference docs in this project
- `claude/architecture.md` — **the authoritative technical spec** (v1.2: data model, endpoints, screens, testing, CI/CD, security).
- `claude/landlord-notice-rules.md` — 51-jurisdiction rules table (research; attorney review pending).
- `claude/business-plan-and-gtm.md` — full plan; Appendix A (landlord service-method rules), Appendix B (build order + three-channel ladder), Appendix C (escalation ladder).
- `claude/fast-mvp-deep-dive.md` — unit economics, COGS breakdown, competitor scan.

## Open items
Attorney review of all templates before launch. Fox branding/logo. Stripe/Lob/Resend accounts + Railway environments. BD: BBB, RentBureau/rent-reporting partner, collection-agency referral partner.
