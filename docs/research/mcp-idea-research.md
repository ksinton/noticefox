# MCP Service Ideas — Research & Feedback (Aug 26, 2026)

## The pattern worth knowing first

The last 18 months have shown a clear rule: **if a company has a good API, that company ships its own MCP server.** Shippo, Stripe, DocuSign, Clarra and hundreds of others have done exactly this. So "build an MCP wrapper around API X" is not a durable business — the API owner does it themselves, for free, as a checkbox feature.

The durable MCP businesses live where one of three conditions holds:

1. **No clean API exists** (government systems, courts, county recorders, fragmented legacy industries) — the work is building the rail itself, and the MCP is just the front door.
2. **The workflow needs a trust/compliance layer** the API owner won't build — holding funds, storing signatures, verifying identity, taking legal responsibility.
3. **Fragmentation** — dozens of incompatible providers that need one aggregated interface (this is what EasyPost did for carriers pre-AI).

Idea 1 hits all three. Idea 2 hits none as stated. Idea 3 hits none and faces platform risk.

---

## Idea 1 — Court filing + notary + process serving MCP ⭐ (strongest)

### Legitimacy
The pain is real and the read/write asymmetry is striking. On the **read** side, several legal MCPs already exist: court-records search servers on Apify, CourtListener/RECAP-based tools, Clarra's case-management MCP, FOLIO's legal ontology server, and roundups like Spellbook's "best legal MCPs." On the **write** side (actually filing), there is essentially nothing agent-facing.

### What exists today (prior art)
- **E-filing is an oligopoly built on Tyler Technologies.** Most states run Tyler's eFile infrastructure (eFileTexas, Odyssey), and third parties access it as certified **EFSPs** (Electronic Filing Service Providers): InfoTrack, One Legal, Green Filing, File & ServeXpress. States like Indiana and Maryland publish approved-EFSP lists. There's even a community `tyler-efm-client` on PyPI — the plumbing is documented.
- **Some big states have no API at all.** New York's NYSCEF has no public API; vendors resort to fragile headless-browser scraping. California is a county-by-county patchwork.
- **Notary**: you would partner, not build. Proof (formerly Notarize), OneNotary, BlueNotary, PandaDoc Notary, and DocuSign Notary all offer RON APIs.
- **Process serving**: ABC Legal (the largest US process server) has an API; Proof.com also operates in serving.
- Nobody has stitched filing + fees + notary + service-of-process into one agent-facing interface. That composite is your actual product.

### Legal hurdles (the big four)
1. **Unauthorized practice of law (UPL).** The killer risk. If your service chooses what to file, drafts, or advises consumers, most states call that practicing law. NCSC published a 2025 white paper on modernizing UPL rules for AI, and it's an active 2026 policy fight. Mitigation: sell to **licensed attorneys and law firms** (the tool acts at a lawyer's direction — no UPL), not directly to pro se consumers, at least initially. Arizona (ABS) and Utah (sandbox) are the two states where non-lawyer-owned legal services have more room.
2. **Signature storage and use.** ESIGN/UETA make e-signatures valid with consent, but a service that *applies* a stored signature on someone's behalf is functionally exercising a limited power of attorney. You need per-filing explicit authorization (not blanket consent), strong auth, and immutable audit trails. Courts also have their own signature-format rules.
3. **Holding filing-fee money.** Custody of client funds can trigger state **money-transmitter licensing** — 50-state licensing is brutal. Standard workaround: build on a partner (Stripe Treasury / escrow-as-a-service) so the partner holds the license, or run pure pass-through where the court charges the user's card directly.
4. **EFSP certification.** To file directly you must be certified per state/per Tyler EFM instance. Heavy lift — but that lift is precisely the moat. Alternative wedge: partner with an existing EFSP (e.g., InfoTrack) and be the agent layer on top while you certify state by state.

### Verdict
Best of the three. High regulatory lift = high moat. Recommended wedge: **an MCP for law firms** that lets their agents check dockets, prepare filings, submit via a partner EFSP, order RON notarization, and dispatch process servers — priced per filing (EFSPs already charge $3–8 convenience fees, so per-transaction pricing is normalized). Expand to consumer/pro se later, carefully, and watch the NCSC/UPL reform track.

---

## Idea 2 — International shipping MCP (weakest as stated)

**Shippo already shipped an official MCP server** (npm: `@shippo/shippo-mcp`): rate shopping across 40+ carriers, label purchase, tracking, batch CSV shipping, address validation, and it explicitly walks agents through customs handling for international shipments. EasyPost and ShipEngine are in the same arms race. On the freight side, Flexport has a full developer portal (Shipment API, Logistics API).

So a generic shipping MCP is a wrapper on someone else's business. The viable repositioning is the **cross-border compliance layer** the carriers don't do well: HS-code classification, landed-cost (duties/taxes) calculation, restricted-party screening, commercial invoice generation, DDP-vs-DDU decisions. Competitors there: Zonos, Avalara Cross-Border — established but not agent-native. Only pursue if you have shipping/customs domain expertise; otherwise pass.

---

## Idea 3 — Shared project notes / memory for agents (most crowded)

This space is saturated and moving fast: **Mem0** (with its OpenMemory MCP), **Zep**, **Letta**, **Cognee**, plus a long tail — 2026 has produced endless "memory framework showdown" comparisons and benchmark reports. Worse, the platforms are absorbing the feature: Claude Projects (what this session is using), ChatGPT memory, and native agent-memory offerings do much of what's described — timestamps, cross-device continuity, crash safety.

The one under-served sliver in the description: **multi-user, attributed team memory** ("who said what, when, on which project") — most memory products are per-user or per-agent, not team-shared with attribution and permissions. But the platform risk is severe: this feature sits directly in Anthropic's/OpenAI's roadmap path. Only pursue with a sharp vertical niche (e.g., memory for legal matters or client engagements — which loops back to Idea 1).

---

## Other gap ideas (where agents want APIs that don't exist)

- **Government paperwork rails** (same thesis as Idea 1, adjacent verticals): business formation & registered-agent services, UCC filings, lien searches/filings, county recorder submissions, permits & licensing boards. Fragmented, no APIs, transaction-fee revenue.
- **Insurance operations**: claims filing (FNOL), certificates of insurance requests, policy comparison across carriers. Fragmented, paper-heavy, agent-hostile today.
- **Healthcare admin**: prior authorization and eligibility checks — huge pain, but HIPAA + payer politics; heavily funded space already.
- **Real estate / title**: county recorder filings, title searches, HOA document retrieval. County fragmentation = Idea-1-style moat.
- **Agent payments/escrow**: AP2, x402 and agent-to-agent payment standards are emerging fast in 2026, but Stripe/Coinbase/Google are all in — infrastructure giants' territory, avoid.
- **SMB back office**: an MCP that actually sends invoices, chases receivables, and files sales tax across the fragmented tools SMBs use.

## Recommendation
Pursue **Idea 1 with the law-firm wedge**. It scores highest on all three durability conditions, has per-transaction pricing already normalized in the market, and the regulatory work that scares competitors off is exactly what makes it defensible. Next step if you want to validate: talk to 5–10 litigation paralegals/attorneys about their filing workflow, and get a technical read on the Tyler EFM certification process for one pilot state (Texas or Indiana are well-documented).

## Key sources
- Pro Se Pro on NYSCEF having no API: https://pro-se.pro/new-yorks-court-filing-system-has-no-api-webmcp-could-fix-that-and-reshape-access-to-justice-whether-the-courts-like-it-or-not/
- NCSC white paper, Modernizing UPL Regulations (2025): https://www.ncsc.org/sites/default/files/media/document/AI_UPL_WhitePaper.pdf
- Thomson Reuters on AI & UPL: https://www.thomsonreuters.com/en-us/posts/ai-in-courts/scaling-justice-unauthorized-practice-of-law/
- Indiana EFSP list: https://www.in.gov/courts/efiling/providers ; Maryland: https://www.courts.state.md.us/mdec/efilingproviders
- Tyler eFile & Serve: https://www.tylertech.com/products/enterprise-justice/efile-serve ; community client: https://pypi.org/project/tyler-efm-client/
- Proof RON platform comparison: https://www.proof.com/blog/get-to-know-the-top-10-remote-online-notarization-platforms-in-2025 ; DocuSign Notary API: https://developers.docusign.com/docs/notary-api/
- Shippo MCP announcement: https://goshippo.com/blog/shippo-mcp-handle-shipping-ai-agent ; npm package: https://www.npmjs.com/package/@shippo/shippo-mcp
- Flexport developer portal: https://developers.flexport.com/
- Mem0 State of AI Agent Memory 2026: https://mem0.ai/blog/state-of-ai-agent-memory-2026 ; landscape comparison: https://datapace.ai/blog/ai-agent-memory-tools-2026
- Spellbook, 12 Best MCPs for Legal Work 2026: https://spellbook.com/learn/mcps-for-legal
- Agentic commerce landscape: https://rye.com/blog/agentic-commerce-startups ; AP2/x402 payments: https://www.bitontree.com/agentic-commerce-ai-agents-payments-ap2-x402

---

## Addendum (same day): Claude's ranked MCP idea list

Filtered by the durability rule (rail / trust layer / aggregation). Ranked by defensibility:

**Government paperwork family (highest moat):**
1. County recorder & lien rail — UCC filings + lien search + deed recording, agent-facing, per-transaction fees. Middesk covers search only (https://www.middesk.com/ucc-api); no one files. Ministerial, so low UPL risk.
2. Business formation & compliance MCP — form LLCs, registered agent, annual reports, 50 states. Recurring RA revenue + per-filing fees. Incumbents (Registered Agents Inc., CSC, Wolters Kluwer) not agent-native.
3. Permits & licensing MCP — building/contractor/health/liquor, city+county fragmented.
4. Regulatory comment & monitoring MCP — regulations.gov HAS a public API; monitor dockets, summarize proposed rules, file public comments. Sells to lobbyists/trade assocs/compliance. **Sleeper pick for a first project — buildable in a weekend.**

**Trust-layer family:**
5. Human-in-the-loop as a service — agent dispatches phone calls, in-person errands, wet signatures to a human network, gets structured results back. The most common wall agents hit; composes with everything else.
6. Certified mail / legal notice MCP — build on Lob + USPS; add jurisdiction-correct notice compliance + evidence chain. Cheap to build, per-letter pricing.
7. Insurance ops — COI request/verify, FNOL claims filing.

**Faster/thinner:**
8. Cross-border compliance layer (HS codes, landed cost, restricted-party screening) — rides on carrier MCPs.
9. Utility/account ops for moves — no rail exists, loops back to #5.

**Strategic note:** ideas 1, 2, 4, 6 and the court idea are the same company at different entry points — a 50-state government-paperwork rail with an MCP front door. Monetize per-transaction. Distribution via MCP registries (Anthropic directory, mcpservers.org, Smithery).

**Recommended sequence:** prototype #4 (regulations.gov MCP) first to learn the muscle → use as wedge toward the filing rail (court or UCC).
