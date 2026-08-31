// Free "prep kit" pages appended after the notice for prepare-only states:
// page 2 = how to serve it (state-specific where researched), page 3 = a
// proof-of-service form the landlord fills in the day they serve.
// ATTORNEY REVIEW REQUIRED before launch — same status as the notice bodies.
import type { PayOrQuitRequest } from "@noticefox/shared";
import type { NoticeRuleCfg } from "./landlordTemplate.js";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

function instructions(stateCode: string, rule: NoticeRuleCfg): string {
  if (stateCode === "CA") return `
<p><b>California — CCP § 1162.</b> Serve the notice in ONE of these ways, in this order of preference:</p>
<ol>
  <li><b>Personal delivery:</b> hand a copy to the tenant.</li>
  <li><b>Substituted service:</b> if the tenant is absent from home and work, leave a copy with a person of suitable age and discretion at either place, AND mail a copy to the tenant at the rental address (first-class mail is sufficient).</li>
  <li><b>Post and mail:</b> if neither is possible, post a copy in a conspicuous place on the property (the front door), leave a copy with anyone living there if present, AND mail a copy to the tenant at the rental address.</li>
</ol>
<p>The ${rule.days}-day period excludes Saturdays, Sundays and judicial holidays and begins the day after service. Serve a separate copy on each adult tenant named in the lease. Do not count the day of service.</p>`;
  if (stateCode === "NY") return `
<p><b>New York — RPAPL § 735.</b> Serve the 14-day demand in ONE of these ways:</p>
<ol>
  <li><b>Personal delivery</b> to the tenant.</li>
  <li><b>Substituted service:</b> deliver to a person of suitable age and discretion who lives or works at the premises, AND within one business day mail one copy by certified mail and one by regular first-class mail to the tenant at the premises.</li>
  <li><b>Conspicuous-place service:</b> only after a reasonable attempt at the above, affix a copy to the entrance door AND within one business day mail one copy by certified mail and one by regular first-class mail.</li>
</ol>
<p>The 14 days run from the date of service (or the mailing date when mailing is required). Keep your certified mail receipts and complete the affidavit of service on the next page; New York courts require it to be notarized.</p>`;
  return `
<p><b>${esc(rule.statute)}.</b> This state does not treat mailing alone as valid service of this notice. Serve it in one of these ways, in this order of preference:</p>
<ol>
  <li><b>Personal delivery:</b> hand a copy to the tenant.</li>
  <li><b>Substituted service:</b> leave a copy with an adult who lives at the rental, and mail a copy to the tenant at the rental address.</li>
  <li><b>Post and mail:</b> if no one is available, post a copy on the front door and mail a copy to the tenant at the rental address.</li>
</ol>
<p>Serve a separate copy on each adult tenant on the lease. Do not count the day of service. If your lease specifies a different notice method, follow the stricter of the two. ${rule.excludesWeekendsHolidays ? "The notice period excludes weekends and legal holidays." : "The notice period is counted in calendar days."}</p>`;
}

export function renderServiceKitHtml(req: PayOrQuitRequest, rule: NoticeRuleCfg): string {
  const prop = `${esc(req.propertyAddress.addrLine1)}${req.propertyAddress.addrLine2 ? ", " + esc(req.propertyAddress.addrLine2) : ""}, ${esc(req.propertyAddress.city)}, ${req.stateCode} ${esc(req.propertyAddress.zip)}`;
  const notarize = req.stateCode === "NY";
  return `
<div style="page-break-before: always"></div>
<h1>HOW TO SERVE THIS NOTICE — ${req.stateCode}</h1>
${instructions(req.stateCode, rule)}
<p><b>Checklist:</b></p>
<ul>
  <li>☐ Fill in the date and time of service on the proof of service (next page) the same day.</li>
  <li>☐ Keep a photo of the posted notice and/or the mailing receipts.</li>
  <li>☐ Keep this packet — the court will ask for it if you file.</li>
</ul>
<p class="small">NoticeFox generated this notice from your answers and the statute cited above. NoticeFox is not a law firm and does not give legal advice. If you are unsure how to serve, a local attorney or process server can serve it for a modest fee.</p>

<div style="page-break-before: always"></div>
<h1>${notarize ? "AFFIDAVIT OF SERVICE" : "PROOF OF SERVICE"}</h1>
<p>I, ______________________________, declare that I am over 18 and ${notarize ? "not a party to this action" : "served the attached"} <b>${esc(rule.displayName)}</b> on the tenant(s) named below.</p>
<table style="width:100%;border-collapse:collapse;font-size:11pt">
  <tr><td style="padding:6px 0;width:38%">Tenant(s) served:</td><td style="border-bottom:1px solid #111">${esc(req.tenant.name)}</td></tr>
  <tr><td style="padding:6px 0">Premises:</td><td style="border-bottom:1px solid #111">${prop}</td></tr>
  <tr><td style="padding:6px 0">Date of service:</td><td style="border-bottom:1px solid #111">&nbsp;</td></tr>
  <tr><td style="padding:6px 0">Time of service:</td><td style="border-bottom:1px solid #111">&nbsp;</td></tr>
</table>
<p style="margin-top:1em"><b>Method of service</b> (check one):</p>
<p>☐ <b>Personal delivery</b> — I handed a copy to the tenant.</p>
<p>☐ <b>Substituted service</b> — I left a copy with __________________________ (name / description), a person of suitable age and discretion at the premises, and mailed a copy to the tenant at the premises on ____________ (date).</p>
<p>☐ <b>Posting and mailing</b> — I posted a copy in a conspicuous place at the premises (____________________) and mailed a copy to the tenant at the premises on ____________ (date).</p>
<p style="margin-top:1.4em">I declare under penalty of perjury under the laws of the State of ${req.stateCode} that the foregoing is true and correct.</p>
<p>Date: ______________ &nbsp;&nbsp; Signature: ______________________________________</p>
<p>Printed name: ______________________________________</p>
${notarize ? `<p style="margin-top:2em">Sworn to before me this ____ day of ______________, 20____.</p><p>Notary Public: ______________________________________</p>` : ""}
`;
}

/** Notice HTML + kit pages, inserted before </body>. */
export function withServiceKit(noticeHtml: string, req: PayOrQuitRequest, rule: NoticeRuleCfg): string {
  const kit = renderServiceKitHtml(req, rule);
  const i = noticeHtml.lastIndexOf("</body>");
  return i === -1 ? noticeHtml + kit : noticeHtml.slice(0, i) + kit + noticeHtml.slice(i);
}
