// Pay-or-quit / rent-demand notices — RULE-DRIVEN for all 51 jurisdictions.
// The DB rules table (lu_notice_rules) is the single source of truth for
// days, counting mode, mail validity, buffers, and cure rights; this module
// renders the document. Launch-5 states (TX FL CA NY IL) have custom
// researched bodies; all other states use the generic body until their
// attorney-reviewed custom text lands.
import type { PayOrQuitRequest, Party } from "@noticefox/shared";
import { centsToUsd, noticeDeadline, withMailBuffer } from "@noticefox/shared";

/** Rule config passed in from the lookup registry (DB is the truth). */
export interface NoticeRuleCfg {
  days: number;
  excludesWeekendsHolidays: boolean;
  leaseCanModify: boolean;
  weSend: boolean;
  mailBufferDays: number;
  cureRight: boolean;
  reviewed: boolean;
  displayName: string;
  statute: string;
}

export class LandlordTemplateError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function partyBlock(p: Party): string {
  return [p.name, p.addrLine1, p.addrLine2, `${p.city}, ${p.stateCode} ${p.zip}`]
    .filter(Boolean).map((l) => esc(l as string)).join("<br>");
}
function addr(a: { addrLine1: string; addrLine2?: string; city: string; stateCode: string; zip: string }): string {
  return [a.addrLine1, a.addrLine2, `${a.city}, ${a.stateCode} ${a.zip}`].filter(Boolean).join(", ");
}
function longDate(isoStr: string): string {
  const [y, m, d] = isoStr.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });
}

export function effectiveDays(rule: NoticeRuleCfg, leaseDays?: number): number {
  return rule.leaseCanModify && leaseDays ? leaseDays : rule.days;
}

/** Pay-by deadline for a notice served (or mailed) on servedISO. */
export function payOrQuitDeadline(rule: NoticeRuleCfg, servedISO: string, leaseDays?: number): string {
  const days = effectiveDays(rule, leaseDays);
  if (days <= 0) return servedISO; // no-notice states: courtesy demand, no statutory clock
  const start = rule.mailBufferDays ? withMailBuffer(servedISO, rule.mailBufferDays) : servedISO;
  return noticeDeadline(start, days, rule.excludesWeekendsHolidays);
}

const CUSTOM_BODY_STATES = new Set(["TX", "FL", "CA", "NY", "IL"]);

function customBody(req: PayOrQuitRequest, rule: NoticeRuleCfg, deadline: string): string {
  const amount = centsToUsd(req.rentAmountCents);
  const prop = addr(req.propertyAddress);
  const days = effectiveDays(rule, req.leaseNoticeDays);

  switch (req.stateCode) {
    case "FL": {
      const county = req.propertyCounty ? `, ${esc(req.propertyCounty)} County` : "";
      return `<p>You are hereby notified that you are indebted to me in the sum of
<b>${amount}</b> for the rent and use of the premises located at
<b>${esc(prop)}</b>${county}, Florida, now occupied by you, and that I demand payment
of the rent or possession of the premises within <b>3 days (excluding Saturday,
Sunday, and legal holidays)</b> from the date of delivery of this notice, to wit:
on or before <b>${longDate(deadline)}</b>.</p>`;
    }
    case "TX":
      return `<p>You are hereby given notice to vacate the premises located at
<b>${esc(prop)}</b>. Your rent is delinquent in the amount of <b>${amount}</b> for
<b>${esc(req.rentPeriod)}</b>. You may cure this delinquency by paying the full
amount owed, or you must vacate the premises, on or before
<b>${longDate(deadline)}</b> (${days} days from delivery of this notice${req.leaseNoticeDays ? ", as provided by your written lease" : ""}).
If you fail to pay or vacate by that date, an eviction suit may be filed against
you under Chapter 24 of the Texas Property Code.</p>`;
    case "IL":
      return `<p>You are hereby notified that there is now due and owing to the
undersigned landlord the sum of <b>${amount}</b> as rent for
<b>${esc(req.rentPeriod)}</b> for the premises located at <b>${esc(prop)}</b>.
You are further notified that payment of said sum must be made on or before
<b>${longDate(deadline)}</b> (five days after service of this notice), and that
unless payment is made within that time, your lease will be terminated and an
eviction action may be commenced under 735 ILCS 5/9-209.</p>
<p>Only FULL payment of the rent demanded in this notice will waive the
landlord's right to terminate the lease under this notice, unless the landlord
agrees in writing to continue the lease in exchange for receiving partial
payment.</p>`;
    case "CA": {
      if (!req.landlordPhone || !req.paymentHours) {
        throw new LandlordTemplateError("ca_payee_required",
          "California notices must state the payee's phone number and the hours/place for payment");
      }
      return `<p>Within <b>THREE (3) DAYS</b> (excluding Saturdays, Sundays, and
judicial holidays) after service of this notice, you are required to pay rent
for the premises located at <b>${esc(prop)}</b>, of which you now hold
possession, in the amount of <b>${amount}</b> (base rent only) for the period of
<b>${esc(req.rentPeriod)}</b>, or to deliver up possession of the premises.</p>
<p>Payment shall be made to <b>${esc(req.landlord.name)}</b> at
<b>${esc(addr(req.landlord))}</b>, telephone <b>${esc(req.landlordPhone)}</b>,
during the following days and hours: <b>${esc(req.paymentHours)}</b>. Payment may
be made in person during those hours, by personal check, or by any other method
the landlord customarily accepts.</p>
<p>If you fail to pay the rent in full or deliver possession within three days,
legal proceedings may be instituted against you to recover possession, rent,
and damages as permitted by law (Code Civ. Proc. §§ 1161, 1161.1).</p>`;
    }
    case "NY":
      return `<p>PLEASE TAKE NOTICE that you are justly indebted to the landlord
of the premises located at <b>${esc(prop)}</b> in the sum of <b>${amount}</b>
for rent for <b>${esc(req.rentPeriod)}</b>.</p>
<p>You are required to pay said rent in full within <b>FOURTEEN (14) DAYS</b>
after service of this notice, or surrender possession of the premises to the
landlord. Upon your failure to pay or surrender possession, the landlord will
commence a summary proceeding under RPAPL § 711(2) to recover possession of the
premises.</p>`;
    default:
      throw new LandlordTemplateError("no_custom_body", req.stateCode);
  }
}

/** Generic body for states without custom text yet (all flagged for review). */
function genericBody(req: PayOrQuitRequest, rule: NoticeRuleCfg, deadline: string): string {
  const amount = centsToUsd(req.rentAmountCents);
  const prop = addr(req.propertyAddress);
  const days = effectiveDays(rule, req.leaseNoticeDays);
  const counting = rule.excludesWeekendsHolidays ? " (excluding weekends and holidays)" : "";

  if (days <= 0) {
    // No-notice states (MO, NJ, WV): courtesy demand.
    return `<p>You are hereby notified that rent in the amount of <b>${amount}</b>
for <b>${esc(req.rentPeriod)}</b> is due and unpaid for the premises located at
<b>${esc(prop)}</b>. Demand is hereby made for immediate payment in full.</p>
<p>Please be advised that under the law of this state, the landlord may commence
eviction proceedings for nonpayment of rent without further notice. Prompt
payment may avoid legal action.</p>`;
  }
  if (!rule.cureRight) {
    return `<p>You are hereby notified that rent in the amount of <b>${amount}</b>
for <b>${esc(req.rentPeriod)}</b> is due and unpaid for the premises located at
<b>${esc(prop)}</b>.</p>
<p>You are required to quit and deliver up possession of the premises within
<b>${days} days${counting}</b> after service of this notice, on or before
<b>${longDate(deadline)}</b>. If you fail to do so, legal proceedings may be
instituted to recover possession of the premises. Contact the landlord promptly
regarding payment; resolution of the delinquency may avoid further action.</p>`;
  }
  return `<p>You are hereby notified that rent in the amount of <b>${amount}</b>
for <b>${esc(req.rentPeriod)}</b> is due and unpaid for the premises located at
<b>${esc(prop)}</b>, now occupied by you.</p>
<p>You are required to pay the rent in full within <b>${days} days${counting}</b>
after service of this notice — on or before <b>${longDate(deadline)}</b> — or to
quit and deliver up possession of the premises. If you fail to pay or deliver
possession by that date, legal proceedings may be instituted against you to
recover possession of the premises as permitted by law.</p>`;
}

export interface LandlordRenderOptions { watermark?: boolean; todayISO?: string; }

export function renderPayOrQuitHtml(req: PayOrQuitRequest, rule: NoticeRuleCfg, opts: LandlordRenderOptions = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const served = req.servedDate ?? today;
  const deadline = payOrQuitDeadline(rule, served, req.leaseNoticeDays);
  const watermark = opts.watermark ? `<div class="wm">PREVIEW — NOT SERVED<br>NoticeFox</div>` : "";
  const draftBanner = rule.reviewed ? "" :
    `<div class="banner draft">DRAFT — PENDING ATTORNEY REVIEW: the content and
service rules for this state have been researched but not yet reviewed by
counsel. Do not serve this notice until review is complete.</div>`;

  const serviceBanner = rule.weSend ? "" : `
<div class="banner">IMPORTANT — HOW THIS NOTICE MUST BE DELIVERED:
${req.stateCode === "CA"
  ? "California law (CCP § 1162) does not allow service of this notice by mail alone. It must be delivered personally, by substituted service plus mailing, or by posting plus mailing. Follow the enclosed service instructions and complete the proof of service."
  : req.stateCode === "NY"
  ? "New York law (RPAPL § 735) does not allow service of this notice by mail alone. It must be delivered personally, by substituted service, or by conspicuous-place service, each followed by the required mailings. Follow the enclosed service instructions and complete the affidavit of service."
  : `The law of this state (${esc(rule.statute)}) does not allow service of this notice by mail alone. Follow the enclosed service instructions for your state and complete the proof of service.`}
</div>`;

  const body = CUSTOM_BODY_STATES.has(req.stateCode)
    ? customBody(req, rule, deadline)
    : genericBody(req, rule, deadline);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { size: letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 12pt;
         line-height: 1.5; color: #111; margin: 0; }
  h1 { font-size: 14pt; text-align: center; letter-spacing: 1px; margin: 0 0 1.2em; }
  .right { text-align: right; }
  .sig { margin-top: 2.6em; }
  .small { font-size: 9.5pt; color: #333; }
  .banner { border: 2px solid #111; padding: 10px 12px; font-size: 10.5pt; margin: 1.2em 0; }
  .banner.draft { border-style: dashed; }
  .wm { position: fixed; top: 40%; left: 0; right: 0; text-align: center;
        transform: rotate(-28deg); font-size: 44pt; font-weight: bold;
        color: rgba(63, 81, 181, 0.16); letter-spacing: 4px; z-index: 99; }
  p { margin: 0 0 1em; }
</style></head>
<body>
${watermark}
${draftBanner}
<h1>${esc(rule.displayName.toUpperCase())}</h1>
<p class="right">${longDate(today)}</p>
<p><b>TO:</b><br>${partyBlock(req.tenant)}</p>
<p><b>PREMISES:</b> ${esc(addr(req.propertyAddress))}</p>
${body}
${serviceBanner}
<p class="sig">${partyBlock(req.landlord)}<br><br>Landlord / Agent</p>
<p class="small">Statutory basis: ${esc(rule.statute)}. This notice was prepared from
facts supplied by the landlord. NoticeFox is not a law firm and does not provide
legal advice.</p>
</body></html>`;
}
