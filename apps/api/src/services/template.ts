// demand_invoice_v1 — the letter itself, as print-ready HTML.
// Pure function: (facts) -> HTML. Unit-testable without a browser.
// Escalation language engine: clauses appear ONLY when intent is attested,
// and every clause is a truthful "may/intend" statement (UDAP/Rosenthal-safe).
import type { PreviewRequest, Party } from "@noticefox/shared";
import { centsToUsd } from "@noticefox/shared";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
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

/** The only place threat language is generated. */
export function escalationClause(intent: string, attested: boolean): string {
  if (!attested || intent === "none") return "";
  const smallClaims = "filing a claim in small claims court";
  const collection = "referring this account to a licensed collection agency";
  const reporting =
    " If the account is referred to a collection agency, the agency may report the debt to credit bureaus as permitted by law.";
  if (intent === "small_claims")
    return ` If this matter is not resolved by the deadline above, I intend to pursue the remedies available to me, including ${smallClaims}.`;
  if (intent === "collection_referral")
    return ` If this matter is not resolved by the deadline above, I intend to pursue the remedies available to me, including ${collection}.${reporting}`;
  if (intent === "both")
    return ` If this matter is not resolved by the deadline above, I intend to pursue the remedies available to me, which may include ${smallClaims} and ${collection}.${reporting}`;
  return "";
}

export interface RenderOptions {
  watermark?: boolean;          // PREVIEW watermark
  todayISO?: string;            // injectable for tests
  responseDays?: number;        // default 14
}

export function renderDemandInvoiceHtml(req: PreviewRequest, opts: RenderOptions = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const responseDays = opts.responseDays ?? 14;
  const deadline = new Date(today + "T00:00:00Z");
  deadline.setUTCDate(deadline.getUTCDate() + responseDays);
  const deadlineISO = deadline.toISOString().slice(0, 10);

  const amount = centsToUsd(req.amountCents);
  const refLine = req.invoiceRef ? ` (reference: ${esc(req.invoiceRef)})` : "";

  const watermark = opts.watermark
    ? `<div class="wm">PREVIEW — NOT SENT<br>NoticeFox</div>`
    : "";

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { size: letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 12pt;
         line-height: 1.55; color: #111; margin: 0; }
  .right { text-align: right; }
  .re { font-weight: bold; margin: 1.4em 0; }
  .sig { margin-top: 3em; }
  .wm { position: fixed; top: 40%; left: 0; right: 0; text-align: center;
        transform: rotate(-28deg); font-size: 46pt; font-weight: bold;
        color: rgba(63, 81, 181, 0.16); letter-spacing: 4px; z-index: 99; }
  p { margin: 0 0 1em; }
</style></head>
<body>
${watermark}
<div>${partyBlock(req.sender)}</div>
<p class="right">${longDate(today)}</p>
<div>${partyBlock(req.recipient)}</div>

<p class="re">RE: Formal demand for payment of ${amount}${refLine}</p>

<p>Dear ${esc(req.recipient.name)},</p>

<p>This letter is a formal demand for payment of <b>${amount}</b>, which is due
and owing to me for ${esc(req.description)}. Payment was due on
${longDate(req.dueDate)} and remains unpaid as of the date of this letter.</p>

<p>I request that you remit payment in full no later than
<b>${longDate(deadlineISO)}</b> (${responseDays} days from the date of this
letter). Payment may be made by any reasonable means, and I am willing to
discuss arrangements if you contact me promptly.</p>

<p>This letter is sent by certified mail so that its delivery is a matter of
record.${escalationClause(req.escalation.intent, req.escalation.attested)}</p>

<p>I would prefer to resolve this matter directly and promptly. Please treat
this letter with the seriousness it is intended to convey.</p>

<p class="sig">Sincerely,<br><br><br>${esc(req.sender.name)}</p>
</body></html>`;
}
