// Free protective-order kit (ARCHITECTURE.md §18.5). Prepare-only: we never file
// or mail anything, and we keep none of the customer's answers. Pure render
// function plus one lookup query.
//
// Which order "fits" is a lookup from the relationship the customer picked against
// lu_protective_orders, not advice: the kit says so and points to the court's own
// self-help pages.
import { query, asJson, type RowDataPacket } from "@noticefox/db";
import type { ProtectiveKitRequest, ProtectiveOrderInfo, Incident } from "@noticefox/shared";
import { RELATIONSHIPS } from "@noticefox/shared";

type Relationship = (typeof RELATIONSHIPS)[number];

interface OrderRow extends RowDataPacket {
  type_slug: string; display_name: string; fits_json: unknown; also_fits_json: unknown; eligibility: string;
  filing_fee_cents: number; fee_note: string | null; forms: string; forms_url: string; info_url: string;
  where_to_file: string; who_serves: string; help_note: string | null; statute_cite: string;
  prior_notice_counts: number; reviewed: number;
}

function slugs(v: unknown): string[] {
  const j = asJson(v as string | object);
  return Array.isArray(j) ? j.map(String) : [];
}

/** Orders for a state, best fit first. Empty when the state isn't researched yet. */
export async function findProtectiveOrders(stateCode: string, relationship: Relationship): Promise<ProtectiveOrderInfo[]> {
  const rows = await query<OrderRow>(
    `SELECT t.slug AS type_slug, o.display_name, o.fits_json, o.also_fits_json, o.eligibility, o.filing_fee_cents, o.fee_note,
            o.forms, o.forms_url, o.info_url, o.where_to_file, o.who_serves, o.help_note, o.statute_cite,
            o.prior_notice_counts, o.reviewed
       FROM lu_protective_orders o
       JOIN lu_states s ON s.id = o.state_id
       JOIN lu_protective_order_types t ON t.id = o.order_type_id
      WHERE s.code = ? ORDER BY o.sort`, [stateCode.toUpperCase()]);
  const out: ProtectiveOrderInfo[] = [];
  for (const r of rows) {
    const match = slugs(r.fits_json).includes(relationship) ? "fits" : slugs(r.also_fits_json).includes(relationship) ? "also" : null;
    if (!match) continue;
    out.push({
      orderType: r.type_slug, displayName: r.display_name, match, eligibility: r.eligibility,
      filingFeeCents: r.filing_fee_cents, feeNote: r.fee_note, forms: r.forms, formsUrl: r.forms_url, infoUrl: r.info_url,
      whereToFile: r.where_to_file, whoServes: r.who_serves, helpNote: r.help_note, statuteCite: r.statute_cite,
      priorNoticeCounts: !!r.prior_notice_counts, reviewed: !!r.reviewed,
    });
  }
  return out.sort((a, b) => (a.match === b.match ? 0 : a.match === "fits" ? -1 : 1));
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export const INCIDENT_CHANNEL_LABEL: Record<Incident["channel"], string> = {
  phone: "Phone call or voicemail", text: "Text or app message", email: "Email", social_media: "Social media",
  in_person: "In person", at_work: "At my workplace", through_others: "Through other people", mail: "Letter or package",
};

const BLANK_ROWS = 8;

/** The kit as one printable HTML document: cover and orders, chronology,
 *  police-report version, blank log pages. */
export function renderProtectiveKitHtml(req: ProtectiveKitRequest, orders: ProtectiveOrderInfo[], opts: { todayISO?: string } = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const them = req.theirName ? esc(req.theirName) : "the other person";
  const anyUnreviewed = orders.length === 0 || orders.some((o) => !o.reviewed);
  const incidents = [...req.incidents].sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));

  const draftBanner = anyUnreviewed
    ? `<div class="draft">DRAFT — PENDING ATTORNEY REVIEW: the court information in this kit has not yet been reviewed by an attorney. Check it against the court links before you file.</div>` : "";

  const orderBlocks = orders.length === 0
    ? `<p>We don't have court information for your state yet. Your local court's self-help center, or the hotline below, can tell you which order to ask for and give you the forms.</p>`
    : orders.map((o) => `
      <div class="order">
        <h3>${esc(o.displayName)} <span class="tag">${o.match === "fits" ? "Usual order for your situation" : "May also apply"}</span></h3>
        <p><b>Who it's for:</b> ${esc(o.eligibility)}</p>
        <p><b>Forms:</b> ${esc(o.forms)}<br><span class="url">${esc(o.formsUrl)}</span></p>
        <p><b>Cost:</b> ${esc(o.feeNote ?? (o.filingFeeCents === 0 ? "No filing fee." : ""))}</p>
        <p><b>Where to file:</b> ${esc(o.whereToFile)}</p>
        <p><b>Who serves the papers:</b> ${esc(o.whoServes)}</p>
        ${o.helpNote ? `<p><b>Help:</b> ${esc(o.helpNote)}</p>` : ""}
        <p class="small">Law: ${esc(o.statuteCite)}. Court guide: ${esc(o.infoUrl)}</p>
      </div>`).join("");

  const letterRow = req.stopLetter ? `
    <tr class="letter"><td>${longDate(req.stopLetter.mailedOn)}</td><td>Certified mail (sent by me)</td>
      <td>I sent ${them} a written request to stop all contact by certified mail${req.stopLetter.trackingNumber ? `, tracking number ${esc(req.stopLetter.trackingNumber)}` : ""}.${req.stopLetter.deliveredOn ? ` It was delivered on ${longDate(req.stopLetter.deliveredOn)}.` : ""}</td>
      <td>Copy of the letter and the delivery record (Exhibit A)</td></tr>` : "";

  const rows = incidents.map((i) => `
    <tr><td>${longDate(i.date)}${i.time ? `<br>${esc(i.time)}` : ""}</td><td>${INCIDENT_CHANNEL_LABEL[i.channel]}</td>
      <td>${esc(i.what)}</td><td>${i.evidence ? esc(i.evidence) : ""}</td></tr>`);
  // Put the letter in date order among the incidents.
  const allRows = req.stopLetter
    ? (() => {
        const at = incidents.findIndex((i) => i.date > req.stopLetter!.mailedOn);
        const r = [...rows];
        r.splice(at === -1 ? r.length : at, 0, letterRow);
        return r.join("");
      })()
    : rows.join("");
  const blank = Array.from({ length: BLANK_ROWS }, () => `<tr class="blank"><td></td><td></td><td></td><td></td></tr>`).join("");

  const after = req.stopLetter ? incidents.filter((i) => i.date > req.stopLetter!.mailedOn).length : 0;
  const narrative = [
    ...incidents.map((i) => ({ date: i.date, text: `On ${longDate(i.date)}${i.time ? ` at ${esc(i.time)}` : ""}, ${them} contacted me (${INCIDENT_CHANNEL_LABEL[i.channel].toLowerCase()}). ${esc(i.what)}` })),
    ...(req.stopLetter ? [{ date: req.stopLetter.mailedOn, text: `On ${longDate(req.stopLetter.mailedOn)}, I sent ${them} a written request by certified mail to stop all contact with me${req.stopLetter.deliveredOn ? `. It was delivered on ${longDate(req.stopLetter.deliveredOn)}` : ""}.` }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date)).map((n) => `<p>${n.text}</p>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>Protective order kit</title><style>
  @page { size: Letter; margin: 0.7in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 11pt; line-height: 1.4; color: #111; }
  h1 { font-size: 18pt; margin: 0 0 4px; } h2 { font-size: 14pt; margin: 22px 0 8px; } h3 { font-size: 12pt; margin: 0 0 6px; }
  .draft { border: 1.5px dashed #555; padding: 8px 10px; font-size: 9pt; margin-bottom: 14px; }
  .notice { border: 1px solid #999; background: #f5f5f5; padding: 8px 10px; font-size: 10pt; }
  .order { border: 1px solid #bbb; padding: 10px 12px; margin: 10px 0; page-break-inside: avoid; }
  .order p { margin: 4px 0; }
  .tag { font-size: 8.5pt; font-weight: normal; border: 1px solid #777; padding: 1px 5px; margin-left: 6px; }
  .url { font-family: monospace; font-size: 8.5pt; word-break: break-all; }
  .small { font-size: 8.5pt; color: #444; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
  th, td { border: 1px solid #888; padding: 5px 6px; vertical-align: top; text-align: left; }
  th { background: #eee; } td:first-child { width: 17%; } td:nth-child(2) { width: 17%; } td:nth-child(4) { width: 20%; }
  tr.blank td { height: 34px; } tr.letter td { background: #f3f3f3; }
  .page { page-break-before: always; }
  .sig { margin-top: 30px; }
  .footer { margin-top: 18px; font-size: 8pt; color: #555; }
  </style></head><body>
  ${draftBanner}
  <h1>Protective order kit</h1>
  <p class="small">Prepared ${longDate(today)}${req.yourName ? ` for ${esc(req.yourName)}` : ""}. State: ${esc(req.stateCode)}.</p>
  <div class="notice"><b>If you are in danger right now, call 911.</b> For free, confidential help with safety planning, 24/7:
    National Domestic Violence Hotline, 1-800-799-7233, or text START to 88788. An advocate can also help you fill in the court forms.</div>
  <p class="small">NoticeFox is not a law firm and does not give legal advice. Which order is listed first comes from the relationship
    you chose, not from a review of your situation. The court's self-help center can tell you which order to ask for.</p>

  <h2>1. Court orders that may fit</h2>
  ${orderBlocks}

  <h2>2. What to bring</h2>
  <ul>
    <li>The forms listed above, filled in. Court self-help centers will check them for free.</li>
    <li>This chronology (section 3). Many forms ask you to describe what happened; you can copy from it or attach it.</li>
    ${req.stopLetter ? "<li>Exhibit A: a copy of your stop-contact letter and its certified-mail delivery record.</li>" : "<li>Any letter or message where you told them to stop, with proof it was received.</li>"}
    <li>Screenshots, photos, voicemails and messages, labelled with the date they match in the chronology.</li>
    <li>A photo ID, and their address or where they work if you know it (for serving the papers).</li>
  </ul>
  ${req.stopLetter && after > 0 ? `<p>Your log lists ${after} contact${after === 1 ? "" : "s"} after the date you mailed the stop-contact letter.</p>` : ""}

  <h2 class="page">3. Chronology of contact${req.theirName ? ` by ${esc(req.theirName)}` : ""}</h2>
  <table><thead><tr><th>Date</th><th>How</th><th>What happened</th><th>Evidence</th></tr></thead>
  <tbody>${allRows}${blank}</tbody></table>
  <p class="small">Add new entries in the blank rows as they happen. Write down what was said or done, word for word if you can.</p>

  <h2 class="page">4. Statement for a police report</h2>
  <p>I am reporting repeated unwanted contact by ${them}.</p>
  ${narrative || "<p>(Write each contact here, oldest first, with the date and what happened.)</p>"}
  <p>I want this contact to stop and I am asking for this report to be recorded.</p>
  <div class="sig">Signed: _______________________________ &nbsp; Date: _______________<br>${req.yourName ? esc(req.yourName) : ""}</div>

  <p class="footer">Prepared with NoticeFox's free protective-order kit. NoticeFox does not keep a copy of this kit or your answers.
  NoticeFox is not a law firm and does not give legal advice.</p>
  </body></html>`;
}
