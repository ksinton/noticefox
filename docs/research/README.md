# NoticeFox — Research & Planning Archive

Backup of the working documents produced in the Claude project **"Research for MCP idea"**
(Aug 26–31, 2026), the record of how NoticeFox went from three raw MCP ideas to a
scoped, priced, partly-built product. Exported here so the thinking is version-controlled
alongside the code rather than living only in a chat project.

| File | What it is | Written |
|---|---|---|
| [`mcp-idea-research.md`](mcp-idea-research.md) | The original market scan: three candidate MCP businesses, the durability rule (rail / trust layer / aggregation), legal hurdles (UPL, money transmission, EFSP certification), and a ranked idea list. Where the legal-notice thesis came from. | Aug 26 |
| [`fast-mvp-deep-dive.md`](fast-mvp-deep-dive.md) | Which idea to build first. Candidate scorecard, USPS/print-API unit economics, competitor scan (Mailsnail, PostalForm), 3-week build plan, traction targets for a raise. | Aug 26 |
| [`business-plan-and-gtm.md`](business-plan-and-gtm.md) | **The main document.** Investor pitch (10s/30s/90s), the three moats, Lean Canvas, leap-of-faith assumptions, pivot triggers, financials, and a 90-day marketing plan. Appendix A landlord competitor deep dive · Appendix B adoption wall + three-channel ladder · Appendix C escalation ladder + credit-reporting position. | Aug 26–29 |
| [`landlord-notice-rules.md`](landlord-notice-rules.md) | The compliance library research: pay-or-quit rules for all 51 US jurisdictions — instrument, notice days, day-counting mode, whether mail is valid service, statute cite. Implemented in migrations 003/004. **Attorney review required before launch.** | Aug 30 |
| [`architecture-v1.2-snapshot.md`](architecture-v1.2-snapshot.md) | The approved architecture as of scaffolding. Superseded by the living [`../ARCHITECTURE.md`](../ARCHITECTURE.md); kept for the decision record. | Aug 27 |
| [`domain-name-search.md`](domain-name-search.md) | ~400 domains screened, unregistered vs. aftermarket separated by DNS check. How noticefox.com was chosen. | Aug 27 |
| [`handoff-vibe-coding.md`](handoff-vibe-coding.md) | Build brief + running status of what's shipped and what's next. | Aug 29, updated Aug 31 |
| [`handoff-investor-video.md`](handoff-investor-video.md) | Brief for producing the investor video: beats to hit, source material, open decisions. | Aug 29 |
| [`assets/noticerail-deck.html`](assets/noticerail-deck.html) | 14-slide investor deck, print-to-PDF at 13.33×7.5in. Content current; **branding predates the NoticeFox rename** (says "NoticeRail") — swap the name before reusing. | Aug 27 |

## Notes

- These are working documents, not published claims. Market sizes are directional internal
  estimates; the 51-state legal research is agent-researched and awaiting attorney review.
- The landlord rules table is the closest thing here to a trade secret — it is the compliance
  moat described in the business plan. Keep this repository private.
- Where a doc references `claude/<name>.md`, that is its path inside the Claude project;
  the same file is in this folder.
