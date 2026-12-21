// Statutory pre-suit notices: presuit_ca_clra_v1, presuit_ma_93a_v1, presuit_tx_dtpa_v1.
// Pure function: (facts, rule) -> HTML. The facts are the sender's own words,
// introduced as "I state that…"; the template supplies only the statutory frame
// each law requires. No threats beyond the lawful next step the statute itself
// describes (a court action after the waiting period).
import type { PresuitRequest, Party } from "@noticefox/shared";
import { centsToUsd } from "@noticefox/shared";
import type { NoticeRuleCfg } from "./landlordTemplate.js";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function paras(s: string): string {
  return s.trim().split(/\n\s*\n/).map((p) => esc(p.trim()).replace(/\n/g, "<br>")).join("</p><p>");
}
function partyBlock(p: Party): string {
  return [p.name, p.addrLine1, p.addrLine2, `${p.city}, ${p.stateCode} ${p.zip}`]
    .filter(Boolean).map((l) => esc(l as string)).join("<br>");
}
function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export interface PresuitRenderOptions { todayISO?: string }

interface Frame { re: string; opening: string; actHeading: string; injuryHeading: string; demand: string; closing: string }

function frame(req: PresuitRequest, waitDays: number): Frame {
  const amount = req.amountCents !== undefined ? centsToUsd(req.amountCents) : null;
  switch (req.noticeTypeSlug) {
    case "presuit_ca_clra":
      return {
        re: "Notice and demand under the Consumers Legal Remedies Act, Cal. Civ. Code § 1782(a)",
        opening: "This letter is my notice under California Civil Code section 1782(a). I state that the methods, acts or practices described below, in connection with my transaction with you, violate Civil Code section 1770.",
        actHeading: "The particular practices I am giving you notice of",
        injuryHeading: "How this affected me",
        demand: `I demand that you correct, repair, replace or otherwise rectify the goods or services described above. Specifically, I ask that you: ${esc(req.remedy)}${amount ? ` (amount: ${amount})` : ""}.`,
        closing: `If you do not give or agree to give an appropriate correction, repair, replacement or other remedy within ${waitDays} days of receiving this notice, I may file an action for damages as Civil Code section 1782 permits.`,
      };
    case "presuit_ma_93a":
      return {
        re: "Demand for relief under Massachusetts General Laws Chapter 93A, § 9",
        opening: "This letter is my written demand for relief under Massachusetts General Laws Chapter 93A, section 9. My name and address appear above. I state that you committed the unfair or deceptive acts or practices described below.",
        actHeading: "The unfair or deceptive acts or practices",
        injuryHeading: "The injury I suffered",
        demand: `The relief I demand is: ${esc(req.remedy)}.${amount ? ` The amount of money I seek is <b>${amount}</b>.` : ""}`,
        closing: `Chapter 93A gives you ${waitDays} days from the mailing or delivery of this demand to make a written tender of settlement. If you do not make a reasonable offer within that time, I may file an action under Chapter 93A.`,
      };
    case "presuit_tx_dtpa": {
      const row = (label: string, cents: number | undefined) => `<tr><td>${label}</td><td class="amt">${centsToUsd(cents ?? 0)}</td></tr>`;
      const total = (req.economicDamagesCents ?? 0) + (req.mentalAnguishCents ?? 0) + (req.expensesCents ?? 0);
      return {
        re: "Notice of consumer complaint under the Texas Deceptive Trade Practices Act, Tex. Bus. & Com. Code § 17.505(a)",
        opening: "This letter is my written notice under section 17.505(a) of the Texas Business and Commerce Code. I state my specific complaint below in reasonable detail.",
        actHeading: "My specific complaint",
        injuryHeading: "How this affected me",
        demand: `<p>The amounts I claim are:</p><table class="money">${row("Economic damages", req.economicDamagesCents)}${row("Damages for mental anguish", req.mentalAnguishCents)}${row("Expenses, including attorneys' fees, reasonably incurred", req.expensesCents)}<tr class="total"><td>Total</td><td class="amt">${centsToUsd(total)}</td></tr></table><p>To resolve this, I ask that you: ${esc(req.remedy)}.</p>`,
        closing: `If this matter is not resolved within ${waitDays} days after this notice is given, I may file suit under the Deceptive Trade Practices Act.`,
      };
    }
  }
}

export function renderPresuitHtml(req: PresuitRequest, rule: Pick<NoticeRuleCfg, "reviewed"> & { waitDays: number }, opts: PresuitRenderOptions = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const f = frame(req, rule.waitDays);
  const draftBanner = rule.reviewed ? "" :
    `<div class="banner draft">DRAFT — PENDING ATTORNEY REVIEW: this notice's wording has not yet been reviewed by an attorney.</div>`;
  const demandHtml = f.demand.startsWith("<p>") ? f.demand : `<p>${f.demand}</p>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { size: letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 11.5pt; line-height: 1.45; color: #111; margin: 0; }
  .right { text-align: right; }
  .re { font-weight: bold; margin: 1.2em 0; }
  h3 { font-size: 11.5pt; margin: 1.2em 0 0.4em; }
  .sig { margin-top: 1.5em; }
  .banner { border: 2px solid #111; padding: 10px 12px; font-size: 10pt; margin: 1em 0; }
  .banner.draft { border-style: dashed; }
  table.money { border-collapse: collapse; margin: 0 0 1em; }
  table.money td { padding: 2px 18px 2px 0; }
  table.money td.amt { text-align: right; }
  table.money tr.total td { font-weight: bold; border-top: 1px solid #111; }
  .small { font-size: 9pt; color: #444; margin-top: 1.5em; }
  p { margin: 0 0 0.9em; }
</style></head>
<body>
${draftBanner}
<div>${partyBlock(req.consumer)}</div>
<p class="right">${longDate(today)}</p>
<div>${partyBlock(req.business)}</div>
<p class="re">RE: ${f.re}<br>Date of my dealings with you: ${longDate(req.transactionDate)}</p>
<p>To whom it may concern:</p>
<p>${f.opening}</p>
<h3>${f.actHeading}</h3>
<p>${paras(req.whatHappened)}</p>
<h3>${f.injuryHeading}</h3>
<p>${paras(req.injury)}</p>
<h3>What I am asking for</h3>
${demandHtml}
<p>${f.closing}</p>
<p>I am sending this notice by certified mail so there is a record of the date you received it.
I would prefer to resolve this directly and promptly.</p>
<p class="sig">Sincerely,<br><br>${esc(req.consumer.name)}</p>
<p class="small">Prepared with NoticeFox from a template, using facts supplied by the sender.
NoticeFox is not a law firm and does not give legal advice.</p>
</body></html>`;
}
