// stop_collector_v1: the consumer's written request that a debt collector stop
// communicating, under FDCPA § 805(c), 15 U.S.C. § 1692c(c).
// Pure function: (facts, rule) -> HTML. No threats, no admission of the debt,
// no dispute language (the § 1692g validation request is a separate letter that
// counsel must look at before we bundle it).
import type { StopCollectorRequest, Party } from "@noticefox/shared";
import type { NoticeRuleCfg } from "./landlordTemplate.js";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function partyBlock(p: Party): string {
  return [p.name, p.addrLine1, p.addrLine2, `${p.city}, ${p.stateCode} ${p.zip}`]
    .filter(Boolean).map((l) => esc(l as string)).join("<br>");
}
function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
}

export interface StopCollectorRenderOptions { todayISO?: string }

export function renderStopCollectorHtml(req: StopCollectorRequest, rule: Pick<NoticeRuleCfg, "reviewed">, opts: StopCollectorRenderOptions = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const creditorLine = req.originalCreditor ? `<br>Original creditor: ${esc(req.originalCreditor)}` : "";
  const draftBanner = rule.reviewed ? "" :
    `<div class="banner draft">DRAFT — PENDING ATTORNEY REVIEW: this letter's wording has not yet
been reviewed by an attorney.</div>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { size: letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 12pt;
         line-height: 1.45; color: #111; margin: 0; }
  .right { text-align: right; }
  .re { font-weight: bold; margin: 1.4em 0; }
  .sig { margin-top: 1.5em; }
  .banner { border: 2px solid #111; padding: 10px 12px; font-size: 10.5pt; margin: 1.2em 0; }
  .banner.draft { border-style: dashed; }
  .small { font-size: 9pt; color: #444; margin-top: 1.5em; }
  p { margin: 0 0 1em; }
</style></head>
<body>
${draftBanner}
<div>${partyBlock(req.consumer)}</div>
<p class="right">${longDate(today)}</p>
<div>${partyBlock(req.collector)}</div>

<p class="re">RE: Request to stop communication${req.accountRef ? ` — Account reference ${esc(req.accountRef)}` : ""}${creditorLine}</p>

<p>To whom it may concern:</p>

<p>${req.accountRef ? "I am writing about the account referenced above, which you have contacted me about." : "I am writing about any debt you have contacted me about or are trying to collect from me."}
Under section 805(c) of the Fair Debt Collection Practices Act, 15 U.S.C. § 1692c(c),
I am notifying you in writing that I want you to <b>stop all further communication with me</b>
about ${req.accountRef ? "this account" : "any such debt"}.</p>

<p>This includes telephone calls, letters, text messages, emails, voicemails and messages
through social media, whether to me or to anyone else about me, except as the law permits.</p>

<p>As the law provides, after you receive this letter you may contact me only to tell me
that you are ending your collection efforts, or that you or the creditor may use, or intend
to use, a specific remedy that you or the creditor ordinarily use.</p>

<p>This letter is not an acknowledgment that I owe this debt or that the amount you claim
is correct.</p>

<p>I am sending this letter by certified mail so that there is a record that you received it.
I will keep a copy, together with the proof of delivery.</p>

<p class="sig">Sincerely,<br><br>${esc(req.consumer.name)}</p>

<p class="small">Prepared with NoticeFox from a template, using facts supplied by the sender.
NoticeFox is not a law firm and does not give legal advice.</p>
</body></html>`;
}
