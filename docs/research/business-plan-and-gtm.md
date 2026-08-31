# Legal Notice MCP — Business Plan, Pitch & 90-Day Marketing Plan
*Working name: **NoticeFox** (alternates: SentCertain, FirmLetter, ProofSend — check domains/trademarks before committing). Aug 26, 2026.*

---

# Part 1 — The Pitch

## 1.0 The big picture (90-second investor narrative)

"AI assistants crossed the intelligence threshold — they can draft a demand letter, a lease notice, a court form, perfectly, in seconds. What they haven't crossed is the **authority threshold**: none of them can make that draft legally *real* — delivered with valid service, signed, notarized, filed, proven. Every legal-administrative task an AI touches today dies at the paper wall.

**NoticeFox is the action layer for legal and administrative tasks in the AI era.** We start with the sharpest wedge: legal notices — demand letters for the 60M+ American freelancers and gig workers who eat unpaid invoices, and statutory notices for 11M small landlords who lose evictions on procedural mistakes. $15–20 per letter against ~$10 of cost, prepaid credit packs, CAC recovered on the first purchase.

But every transaction deposits something more valuable than margin: **structured customer data** — tenants, leases, deadlines, disputes, delivery proofs — stored in a vault the customer's AI can act on. That's the flywheel: data makes the next task one-confirmation automatic, automation drives usage, usage deposits more data. By month six a landlord doesn't fill in forms; their assistant says 'rent is five days late, Texas allows a notice today — send it?' No competitor starts with that context, and customers don't leave the system that holds their paper trail.

From that base we climb a ladder where **each rung is sold to the customers and powered by the data of the rung below**: notices → e-signatures → process serving → court e-filing → the full government-paperwork rail. The legal AI capital cycle has already validated this shape at scale — Clio raised $1.8B as the operating platform for law firms, Harvey $1.2B going from workflows to an OS for legal work. But every dollar of that capital chases *lawyers*. We're building the same platform economics for the 100M+ consumers and small businesses who will never hire one — the latent legal market that AI assistants just made addressable. Notices are how we enter. The rail is what we become."

## 1.1 The moat, stated plainly (for the deck and the room)

Three assets that compound with every transaction and are hard to copy in any order:

1. **The customer vault** — proprietary structured records (parties, properties, agreements, deadlines, proofs) that make us the default place the customer's AI acts from. Switching means abandoning your evidence trail.
2. **The 50-state compliance library** — notice types, service-method rules, deadlines, per jurisdiction. Accumulates like a map only we bother to draw; every competitor (Letter Pilot, PostalForm) explicitly disclaims this work.
3. **The evidence chain + brand trust** — court-ready proof packs and a verified-sender network. Trust of this kind is bought with years, not funding rounds.

## 1.2 Elevator versions

**10 seconds:** "NoticeFox lets any AI assistant send a legally proper demand letter or landlord notice — certified, correct for your state, with court-ready proof. It's the first product of the action layer AI needs for legal and admin tasks."

**30 seconds (investor):** "AI can draft any legal document; it can't make one real. NoticeFox is the action layer: agents and consumers send jurisdiction-correct notices — certified mail, evidence pack, $15–20 a letter on ~$10 of cost, prepaid. Every letter deposits structured data into a customer vault that makes the next task automatic — that's the moat and the flywheel. Clio and Harvey proved billion-dollar platforms get built on legal workflows for law firms; we're building that platform for the 100 million people who'll never hire a lawyer but now have an AI that can act for them. Notices first, then signatures, service of process, and court filing."

**The customer version (landing page / ads):** "Someone owes you money? Tell your AI to handle it. NoticeFox turns 'my client didn't pay me' into a formal demand letter, sent certified mail, with delivery proof a court will accept — for $19.99, in two minutes, without leaving your chat."

*Narrative cues drawn from funded comparables: platform/OS framing over point solutions, sharp vertical wedge with day-one revenue, proprietary-document data moat — the three patterns across top legal-AI raises 2024–26 (Clio $1.8B, Harvey $1.2B, Legora $866M, Filevine $548M; EvenUp as the wedge exemplar).*

---

# Part 2 — Lean Startup Business Plan

## 2.1 Lean Canvas

| Block | Content |
|---|---|
| **Problem** | (1) People owed money don't send formal demand letters because it's intimidating and tedious. (2) Landlords must serve state-specific notices correctly or lose eviction cases. (3) AI agents can draft these documents but cannot lawfully deliver them or produce proof of service. |
| **Customer segments** | Early adopters: AI-forward freelancers/consultants with unpaid invoices; small landlords (1–10 units). Later: property managers, small law firms, collections-adjacent SMBs (first-party only). |
| **UVP** | *The only way an AI agent can send a court-ready legal notice.* Not a mail API (Mailsnail/Lob), not a law firm (JusticeDirect) — the compliance + proof layer in between. |
| **Solution** | Hosted MCP server + web app: draft from templates → certified mail via print API → evidence pack (letter PDF + USPS tracking + affidavit of mailing). |
| **Channels** | MCP directories, Reddit communities, SEO on high-intent keywords, Show HN / Product Hunt, X build-in-public. |
| **Revenue** | Per-letter: $14.99 certified / $19.99 with evidence pack / $2.49 first-class follow-up. Prepaid credit packs ($50 early bird → $65 credit). |
| **Costs** | COGS ~$9–10.50/certified letter (print API + USPS). Fixed: hosting <$100/mo, Stripe fees, ~$3K marketing (90 days). |
| **Key metrics** | Letters sent/wk, activation rate (signup→first letter), repeat-pack rate, contribution margin, CAC by channel. |
| **Unfair advantage** (to build) | Template/compliance library per state (accumulates), evidence-chain trust, first-mover in agent registries, the court-rail roadmap. |

## 2.2 Leap-of-faith assumptions (Lean Startup: test these before scaling anything)

1. **Value hypothesis A:** People with an unpaid invoice will pay ~$20 for a sent-and-proven demand letter when their AI offers it in-flow. *(Riskiest — test first.)*
2. **Value hypothesis B:** Landlords will trust a non-law-firm tool for statutory notices. *(Test second; higher stakes, higher willingness to pay.)*
3. **Growth hypothesis:** MCP directories + communities can deliver users at CAC below first-pack margin (~$15–20) — i.e., the agent ecosystem is a real acquisition channel, not just a demo channel.
4. **Delivery hypothesis:** Print-API partners (Lob/Click2Mail) are reliable enough that support costs stay under ~$1/letter.

## 2.3 MVP definition (build only what tests assumption 1)

Two weeks, one use case: **the unpaid-invoice demand letter, nationwide.** MCP server + minimal web checkout (many buyers won't come through an agent at first). Landlord notices ship in v1.1 only if assumption 1 shows signal. Everything else — attorney upsell, process-server escalation, API for platforms — stays on the roadmap, unbuilt.

**Concierge test to run *while building* (week 1, zero code):** post genuinely helpful comments in r/freelance threads about unpaid clients; offer to prepare + certified-mail a demand letter for $20, fulfilled manually via Lob's dashboard. Ten paid takers = validated value hypothesis before the MCP exists. This is the Lean Startup move: sell it before you build it.

## 2.4 Innovation accounting (actionable metrics, not vanity)

- **Cohort funnel (weekly):** visitor → signup → funded balance → first letter → second letter → second pack. Track conversion *per cohort*, not cumulative totals.
- **North star:** letters sent per week (paid).
- **Guardrails:** contribution margin ≥ 35%; CAC(channel) ≤ first-pack margin; refund/failed-delivery rate < 3%.
- **Vanity metrics to ignore:** registry listing views, X impressions, total signups without funded balances.

## 2.5 Build-measure-learn cadence & pivot triggers

Two-week loops, each ending with a persevere/pivot decision:

- **Loop 1 (concierge):** ≥10 paid manual letters? → build MVP. <3? → pivot segment (try landlords first) before writing code.
- **Loop 2 (MVP live):** activation (signup→letter) ≥ 25%? If people fund but don't send, the friction is in drafting confidence → add human review upsell. If they draft but don't pay, price or trust problem → test $9.99 intro letter.
- **Loop 3 (channels):** any channel with CAC ≤ $20? Double down; kill the rest.
- **Structural pivot triggers:** repeat rate <10% after 60 days → this is a one-shot product; pivot upmarket to property managers/law firms (recurring volume) rather than chasing consumers. Agent-channel share <20% of revenue after 90 days → deprioritize MCP marketing, lead with the web app (the MCP remains the story for investors, the web app pays the bills).

## 2.6 Financial sketch (first 90 days, mid-case)

- Assume: 600 letters, blended price $17, blended COGS $10 → GMV $10.2K, contribution ~$4.2K.
- Spend: ~$3K marketing + ~$500 infra/tools → roughly breakeven while proving the curve.
- Traction slide for the raise: week-over-week letter growth, ≥35% margin, ≥30% repeat-pack rate, CAC recovered on first purchase, plus the court-rail roadmap.

## 2.7 Risks & mitigations

- **UPL:** templates + user facts only, prominent "not a law firm / not legal advice," no advice generation; follow the JusticeDirect model (their free tool + $29.50 mailing coexists fine with a $600 attorney tier). Later: partner attorney network for the upsell.
- **FDCPA:** hard-block third-party debt collection at onboarding (attestation + heuristics).
- **Abuse/harassment:** verified sender identity on every letter; rate limits; content screening.
- **Platform risk:** Mailsnail or Lob adds templates. Moat = state compliance library + evidence chain + brand trust; move fast on the landlord library (hardest to copy).

---

# Part 3 — 90-Day Marketing Plan ($1K–5K budget, zero existing audience)
*Hat on: startup CMO. The brutal truth first: with no audience and <$5K, you don't have a "marketing budget," you have a testing budget. The plan is 80% sweat channels engineered for compounding, 20% cash on surgical tests. Your product has one priceless marketing asset: the demo is jaw-dropping — a chat message becomes a certified letter. Everything below is built around showing that moment.*

## 3.1 Positioning & message house

- **Category frame:** don't market "an MCP server" (nobody searches for that). Market the *outcome* — "Get taken seriously. Send it certified." The MCP is the distribution wedge and the investor story, not the headline.
- **Core message:** *From 'they won't pay me' to court-ready proof in two minutes.*
- **Pillars:** (1) Legally proper — right format for your state. (2) Provable — certified + tracking + affidavit. (3) Effortless — from your AI or our site, two minutes.
- **Price anchor in all copy:** "A lawyer's demand letter costs $600 ([JusticeDirect](https://justicedirect.com/plans) charges exactly that). Yours: $19.99."

## 3.2 ICPs and where they live

1. **Freelancer Fran** — designer/dev/consultant, $2–15K unpaid invoice, already uses ChatGPT/Claude daily. Lives in r/freelance, r/smallbusiness, X/LinkedIn freelance circles, Upwork forums. Emotional driver: indignation + wanting to feel powerful.
2. **Landlord Larry** — 1–10 units, self-manages, terrified of botching an eviction notice. Lives in r/Landlord, BiggerPockets forums, Facebook landlord groups, TurboTenant/Avail content orbit. Driver: fear of procedural mistakes.
3. **Agent-native Alex** — developer/power user browsing MCP registries for tools that do real-world things. Lives on Smithery, PulseMCP, Glama, mcpservers.org, HN. Driver: novelty + capability. Small segment, loud amplifier.

## 3.3 Channel plan (ranked by expected CAC)

| # | Channel | Play | Cost | Expected CAC |
|---|---|---|---|---|
| 1 | **MCP directories** | List everywhere ([directory list](https://dynomapper.com/blog/ai/mcp-server-directories/), [how-to](https://tallyfy.com/how-to-list-mcp-server-registry-smithery-glama-pulsemcp/)); submit to [Anthropic's connector directory](https://dev.to/qrflows/how-to-submit-your-mcp-server-to-anthropics-connector-directory-from-someone-who-did-it-143m) — few action-taking servers exist, you'll stand out | $0 | ~$0 |
| 2 | **Reddit value-posting** | No ads, no spam. Answer every "client won't pay" / "how do I serve notice" thread with a genuinely complete answer; product mentioned once, in context. 3–5 threads/wk. This is also your concierge-MVP channel. | Time | ~$0 |
| 3 | **SEO programmatic** | 50 pages: "demand letter for unpaid invoice [state]", "[state] notice to vacate requirements", each with a free template (the JusticeDirect free-tool playbook) → free draft → paid certified send. Compounds by month 3+. | Time | ~$0, lagging |
| 4 | **Launch moments** | Show HN ("I built a way for AI agents to send certified mail with court-ready proof"), Product Hunt, X build-in-public thread with a screen recording of chat→letter→USPS scan. One launch every ~3 weeks: MVP → landlord pack → evidence pack. | $0 | spiky, ~$0 |
| 5 | **Google Search ads (test)** | $30–50/day, 2 weeks, exact-match: "send demand letter online", "certified demand letter", "notice to vacate [big state]". High intent, measurable. Kill if CAC > $25. | ~$700 | $15–30 (test) |
| 6 | **Reddit ads (test)** | $20/day targeting r/freelance + r/Landlord with the demo video. | ~$500 | $20–40 (test) |
| 7 | **Micro-influencers** | 3–5 landlord/freelance-finance YouTubers or newsletter writers, $100–300 flat each for a demo mention + promo code (codes = attribution). | ~$1K | measured per code |

**Budget allocation (~$3K):** $700 Google test, $500 Reddit test, $1,000 influencer tests, $300 tools (SEO/analytics), $500 reserve for whichever test wins. Everything else is founder time.

## 3.4 90-day calendar

- **Weeks 1–2:** Concierge test in Reddit threads (validate before/while building). Set up analytics + promo-code attribution. Draft 10 SEO template pages.
- **Weeks 3–4:** MVP live → registry blitz (all directories same week), Show HN, X demo video. Early-bird $50→$65 pack for first 100 accounts, publicly capped (urgency + "founding customer" identity).
- **Weeks 5–8:** Google + Reddit ad tests. Publish 2 SEO pages/wk. Weekly build-in-public update (letters sent counter — social proof and traction record for investors at once). First influencer placements.
- **Weeks 9–12:** Kill losing channels, pour reserve into the winner. Launch #2 (landlord notice pack) → repeat the Reddit/PH/HN cycle in landlord communities. Start collecting testimonial stories ("I got paid in 9 days") — these become the ad creative for the next quarter.

## 3.5 Marketing metrics dashboard (weekly)

Letters/wk · signups→funded % · funded→sent % · CAC per channel (promo codes + UTMs) · repeat-pack % · SEO impressions · registry installs. One page, reviewed every Monday, feeds the Loop decisions in 2.5.

## 3.6 What I'd tell you as your CMO, bluntly

1. The concierge test is the single highest-ROI marketing act available to you. Ten strangers paying $20 before the product exists is worth more than any launch.
2. Don't split attention across both ICPs at launch. Freelancers first (nationwide product, emotional trigger, zero state-law complexity). Landlords are launch #2.
3. Build-in-public is your unfair advantage while at zero: the "AI sent a real certified letter" demo is inherently viral in 2026, and the public letters-sent counter doubles as your fundraising traction chart.
4. Protect the review economy from day one: a delivery failure without a fast refund will generate the one Reddit thread that outranks all your SEO. Over-refund cheerfully in the first 90 days.

---

*Key references: [JusticeDirect pricing](https://justicedirect.com/plans) ($600 attorney letter / free tool + $29.50 mailing — our price anchor and UPL-model precedent) · [Mailsnail](https://mailsnail.dev/) (proves prepaid per-piece MCP model; generic mail, no compliance layer) · [2026 certified mail costs](https://www.postgrid.com/usps-certified-mail-costs-rates/) · [MCP directory list](https://dynomapper.com/blog/ai/mcp-server-directories/) · [Anthropic directory submission guide](https://dev.to/qrflows/how-to-submit-your-mcp-server-to-anthropics-connector-directory-from-someone-who-did-it-143m)*

---

# Appendix A — Landlord Deep Dive: Status Quo & Competitors (added Aug 26, 2026)

## What landlords do today
1. Free template from SEO pages (eForms, Avail, TenantCloud, LandlordStudio — lead magnets for property software).
2. Self-service delivery: hand-delivery (dreaded confrontation), post-office certified mail, or nail-and-mail posting. Frequently botched → evictions dismissed for improper service.
3. Property management apps (TurboTenant, Avail, Innago, RentRedi) send electronic reminders only — none advertise compliant physical service. Gap inside tools landlords already pay for → future partnership/API channel.

## Competitor map (mailing layer exists; compliance layer does not)
- **The Letter Pilot** (theletterpilot.com) — closest: landlord templates + online certified mail + certificate of service, BUT generic templates with "consult an attorney" disclaimers, no state-specific compliance.
- **PostalForm** (postalform.com) — state-specific SEO pages AND an MCP/developer offering, but upload-only: explicitly refuses to generate notices, warns carrier records ≠ sufficient service (NY). Watch closely — adjacent and agent-aware, but strategically conservative.
- **Mailform, SimpleCertifiedMail, LetterStream, Certified Mail Labels** — upload-and-mail utilities; some target property managers.
- **JusticeDirect** — demand letters ($600 attorney / $29.50 mailing), not landlord notices.
- **Pattern:** everyone mails; everyone ducks compliance. That work is the moat.

## Key legal nuance → product requirement
Certified mail is the most widely accepted service method and sufficient standalone in most states, but NOT all: some states require personal delivery or posting+mailing for eviction-predicate notices (CA: strict posting-and-mailing; some states bar landlord self-service → process servers).
**Product implication:** v1 needs a per-state "service method advisor" — tell the landlord when certified mail suffices, and when it doesn't, say exactly what to do and generate the affidavit for their part. Honesty engine as trust feature. Process-server escalation (ABC Legal API) becomes a natural v2 revenue line.

## Plan updates
- Landlord segment = repeat-rate engine (late-rent/pay-or-quit notices recur monthly) — confirms landlords as launch #2, possibly accelerated.
- First-5-states compliance mapping (TX, FL, CA, NY, IL) is a prerequisite for landlord launch promises.
- Partnership channel to log: property-management apps lack physical service — an API/white-label deal could be the post-seed distribution unlock.

Sources: theletterpilot.com/templates/late-rent-notice · postalform.com/landlord-notices/new-york-notice-to-vacate · legalnature.com/guides/how-is-a-notice-of-eviction-served · selfhelp.courts.ca.gov/eviction-landlord/serve-posting-and-mailing · abclegal.com/pro-blog/deeper-dive-process-servers-eviction · eforms.com/eviction/non-payment

---

# Appendix B — Adoption Wall & Revised Build Order (added Aug 26, 2026)

**Problem identified:** the wall isn't $20/transaction — it's asking a landlord to install an MCP and trust an unknown service.

**Resolution: one engine, two doors.**
- Door 1 (landlords): plain web app. No MCP knowledge required, ever.
- Door 2 (agents): MCP via Anthropic connector directory + registries — agents recommend/connect the tool at the moment of pain inside chat. Distribution channel + investor story, not an adoption requirement.

**Conversion flow (show competence free, before any signup):**
1. Free Notice Wizard: 5 questions (state, situation, tenant, amounts, dates). No account.
2. The differentiation moment: exact notice type + valid service method + earliest legal filing date for their state (the thing Letter Pilot/PostalForm disclaim).
3. Watermarked letter preview + sample evidence-pack PDF ("what you'd hand the judge").
4. Pay $19.99 to send certified w/ evidence pack — account creates itself at Stripe checkout. Anchor against $600 attorney letter and post-office hassle.
5. Vault seeds silently from wizard inputs → next notice takes 30 seconds → data gravity begins without a "setup" step.

**Supporting plays:** free lease audit (upload lease → extracted terms + state red flags; fills vault, ~zero marginal cost). First letter $9.99 (not free — small payment qualifies real landlords, deters abuse) with blunt delivery guarantee/refund.

**Revised build order:** Wk 1–2: Notice Wizard web flow + send pipeline + evidence pack (this converts strangers). Wk 3: MCP wraps the same API → directories. Psychology note: customers are buying "confidence it was done right, with proof" — sell the affidavit, not the mail.

**Sequencing decision from earlier discussion (leases):** v1 notices → v1.5 tenant vault (upload lease, autofill, proactive alerts) → v2 e-sign on existing docs (self-hosted DocuSeal/Documenso; BoldSign/SignWell hosted fallback) → v3 lease generation only on demonstrated demand. Lease creation now = attacking TurboTenant/Avail/Innago at their strongest free feature; vault gets 80% of the data gravity with none of the template liability.

## Appendix B addendum — Three-channel ladder (added later Aug 26)

Kim's proposal, refined: **one brain, three fronts** — a single tool layer (draft_notice, preview, send_certified, check_deadlines, vault) skinned three ways:

- **Step 1 — Web wizard (acquisition):** converts strangers; free value before signup; account created at checkout.
- **Step 2 — SMS bot (retention + proactive revenue):** phone captured at checkout (TCPA express-written-consent checkbox, records kept); invited AFTER first successful letter ("next time just text us"). Proactive vault-driven nudges: "Rent due the 1st, it's the 6th, TX allows notice today — reply YES to send ($19.99)" — likely the highest-converting message in the business. Channel choice: SMS first for US landlords (WhatsApp US penetration skews international; Telegram = door-3 crowd). Twilio serves SMS + WhatsApp through one integration; WhatsApp ready for international expansion. Compliance: A2P 10DLC brand/campaign registration (start early, days–weeks), STOP/HELP handling. Per-message costs are pennies — negligible vs $20 letters.
- **Step 3 — MCP (advanced users + agent-channel distribution + investor story).**

Guardrail everywhere: nothing sends without PDF preview link + explicit YES + payment on file.

**Build order:** wizard + tool layer (wks 1–2) → MCP wrap (wk 3, thin) → SMS bot (wks 4–5, after 10DLC clears; file registration in wk 1).

---

# Appendix C — Use-Case Analysis & the Escalation Ladder (added Aug 29, 2026)

## Letters are three different species
1. **Demand letters (invoice / first-party debt):** persuasive, no statutory format; power = formality + certified evidence chain. One national template + variants.
2. **Landlord notices (quit / pay-or-quit / deposit):** statutory instruments; content, cure periods, language, and delivery prescribed per state; errors void evictions. Modeled by lu_notice_rules (state × type → template, min days, service method).
3. **Third-party collection letters:** FDCPA-regulated (validation notices, licensing). Permanently refused.

## Credit reporting: partner, never become the furnisher
- Direct furnishing to consumer bureaus = Metro 2 + furnisher agreements + FCRA 623 duties + audits; bureaus won't onboard small furnishers. NOT our path.
- Landlord rung: integrate existing rent-delinquency reporting channels (Experian RentBureau ecosystem / third-party reporting services).
- Non-landlord rung: referral hand-off to licensed collection agency (they report, they carry FDCPA) — referral revenue, zero licensing.
- Template rule: NEVER threaten credit reporting unless a real reporting path is wired (UDAP/FDCPA trap).

## The escalation ladder (repeat-revenue engine; vault tracks position per dispute)
Demand path: letter #1 → firmer letter #2 (cites #1 tracking) → attorney letter (partner network; JusticeDirect $600 anchor) → BBB complaint (business debtors only — real leverage) / state AG / CFPB (companies) → small-claims packet + e-filing where open (CT, CA counties, NH TurboCourt; GetSmallClaims/PettyLawsuit validate demand) → collection-agency referral.
Landlord path: late-rent notice → notice to quit → rent-delinquency credit reporting (partner) → eviction filing prep → process server (partner).
Contractor path (later vertical): preliminary notice → mechanic's lien (statutory deadlines; Levelset/Procore validates; fits rules-table architecture).

**Product implication:** v1 unchanged. Vault gains "dispute ladder position"; proactive nudges sell the next rung ("no response in 14 days — escalate?"). Letter copy may promise only remedies we can actually deliver.
