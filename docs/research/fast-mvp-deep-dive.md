# Fast-MVP Deep Dive: What to Vibe-Code First (Aug 26, 2026)

Goal: ship fast → show traction → raise. Constraint: transaction pricing with quick CAC payback (prepaid credit packs, e.g. "$50 early bird").

## Two findings that changed the rankings

**1. The regulations.gov pick is dead (as a transaction business).** In August 2025 GSA shut down the POST API that allowed programmatic comment filing — 120+ orgs are still demanding its restoration ([Public Citizen](https://www.citizen.org/news/no-comment-how-the-trump-administration-is-shutting-down-public-input-on-regulations/), [PEGI](https://www.pegiproject.org/blog/2025/9/12/pegi-signs-with-120-groups-demand-restoration-of-vital-public-comments-tool), [HN thread](https://news.ycombinator.com/item?id=44867492)). The read/monitoring API still works, but monitoring-only is a slow-sale B2B subscription with no per-transaction event. Drop it as the first project.

**2. Generic "mail for agents" already exists — and proves the model.** [Mailsnail](https://mailsnail.dev/) is an MCP server that lets Claude/Cursor send physical mail: first-class $1.50, certified $9.75, certified + return receipt $17.00, prepaid Stripe balance, no subscription. [PostalForm](https://postalform.com/ai) also publishes AI instructions. So the *commodity* layer is taken — but their existence validates that people fund a balance and pay per piece through an MCP. Nobody has built the **compliance layer on top**: jurisdiction-correct legal notices with an evidence chain.

## Candidate scorecard

| Candidate | Build time | COGS/txn | Price/txn | Adoption friction | Whitespace |
|---|---|---|---|---|---|
| **Legal Notice MCP** (certified mail + notice compliance) | 2–4 wks | ~$9.70 | $15–20 | Low (landlords, freelancers, firms) | Open — Mailsnail is generic mail only |
| Regulations.gov comment MCP | 1–2 wks | ~$0 | — | Med | **Killed — POST API removed Aug 2025** |
| AI phone-call MCP | 2–3 wks | ~$0.10–0.20/min | $0.50–1/call | Low | Crowded: ClawCall, AgentCall, Twilio MCP all exist |
| UCC search + filing | 2–3 mo | varies | $25–100 | Med | Open but needs data/partner deals — too slow for "fast" |
| Cross-border compliance | 1–2 mo | data licensing | varies | High (needs domain trust) | Partial (Zonos, Avalara) |

## Recommendation: the Legal Notice MCP ("send a legally proper notice, certified, with proof")

One tool call from any agent: *"Send a demand letter for my unpaid $3,200 invoice to this client"* or *"Send a 30-day notice to vacate for my tenant in Texas"* → the service generates the jurisdiction-correct document, mails it certified with electronic return receipt via a print-API partner, and stores an evidence record (final PDF + USPS tracking + affidavit of mailing) the user can later hand to a court.

**Why this one:**
- **Vibe-codeable.** MCP server (TypeScript SDK) + Stripe prepaid credits + Lob/Click2Mail API + a template library. No partnerships, no certifications, no licenses to start.
- **Transaction economics that fit your formula.** USPS 2026 costs: certified fee $5.30 + postage $0.74 + electronic return receipt $2.82 ≈ **$8.86–10.50 all-in COGS** via a print API ([PostGrid rate guide](https://www.postgrid.com/usps-certified-mail-costs-rates/), [Lob pricing](https://www.lob.com/pricing)). Price at **$14.99 certified / $19.99 with full evidence pack** → $5–10 contribution margin per letter. Mailsnail already charges $17 for certified+receipt, so the price point is proven.
- **CAC payback on the first purchase.** A $50 early-bird pack (≈ 3 certified notices + change, or credit toward more) carries ~$15–20 of margin. Keep paid CAC under ~$15 (mostly organic/registry/Reddit at first) and you're paid back on signup — before any repeat usage.
- **The users are findable and desperate.** Small landlords (r/Landlord, ~11M individual landlords in the US), freelancers chasing unpaid invoices (r/freelance — "send a demand letter" is the #1 advice given), property managers, small law firms. These people currently drive to the post office.
- **The VC story is the wedge.** "We're the legal-notice rail for AI agents. Notices today; process serving, e-filing, and the court rail next." Traction metric: letters sent, GMV, margin, repeat rate. This is the same company as the court idea — this is just its first product.

**Pricing formula (your $50 idea, tuned):** don't sell "50 transactions for $50" — certified mail COGS makes that underwater. Sell **credit packs**: $50 early bird buys $65 of credit (30% bonus); letters priced $14.99/$19.99; first-class follow-ups $2.49. Target ≥35% blended contribution margin, CAC ≤ first-pack margin.

**Legal guardrails (day one):**
- Templates + user-provided facts, no advice — "not a law firm, no attorney-client relationship" (LegalZoom doctrine). Avoid generating novel legal arguments.
- **Refuse third-party debt collection** use (FDCPA) — first-party invoices only at launch.
- Light KYC (verified sender identity on every letter) to prevent harassment-by-mail.
- Start with the 5–8 biggest states for notice-to-vacate templates; demand letters are far less state-specific — launch those nationwide first.

## 3-week build plan

**Week 1 — the rail.** Hosted MCP server (TypeScript MCP SDK on Vercel/Cloudflare), API-key + OAuth auth, Stripe checkout + credit ledger, Lob sandbox: tools = `draft_notice`, `preview_letter` (PDF + exact price), `send_certified`, `track_delivery`, `get_evidence_pack`, `check_balance`.
**Week 2 — the moat.** Template library v1: unpaid-invoice demand letter (national) + security-deposit demand + notice-to-vacate for TX/CA/FL/NY/IL. Evidence pack generator (merged PDF: letter + tracking + affidavit). Landing page with live demo, docs, disclaimers.
**Week 3 — distribution.** Submit to Anthropic's MCP directory, mcpservers.org, Smithery, Glama. Launch posts: Show HN, r/Landlord, r/freelance, X. Early-bird $50 pack. Instrument everything (letters, GMV, repeat, source).

**Traction targets for a raise conversation:** 500+ letters/mo, 35%+ margin, 30%+ of buyers purchasing a second pack, CAC < first-pack margin. That's a seed-pitchable curve with the court-rail story behind it.

**Payments note:** simplest is Stripe prepaid credits (Mailsnail-proven). Watch [x402 / Stripe MPP](https://workos.com/blog/x402-vs-stripe-mpp-how-to-choose-payment-infrastructure-for-ai-agents-and-mcp-tools-in-2026) for agent-native pay-per-call as a later upgrade — being early to x402 could itself be a distribution hook.

## Runner-up if you hate mail
AI phone-call MCP is the next-fastest build with clean per-call pricing, but ClawCall/AgentCall/Twilio-MCP are already in market — you'd be differentiating on execution, not whitespace.
