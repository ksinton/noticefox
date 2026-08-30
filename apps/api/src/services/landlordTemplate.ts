// Pay-or-quit / rent-demand notices for the 5 launch states.
// Statutory instruments: content per state is NOT interchangeable.
//  TX  Tex. Prop. Code § 24.005      3 days (lease may modify) — we send
//  FL  Fla. Stat. § 83.56(3)         3 days excl. wknd/holidays, statutory form — we send
//  CA  CCP §§ 1161(2),1161.1,1162    3 court days, strict content — PREPARE-ONLY
//  NY  RPAPL §§ 711(2),735           14 days — PREPARE-ONLY
//  IL  735 ILCS 5/9-209, 5/9-211     5 days, certified w/ return receipt OK — we send
import type { PayOrQuitRequest, Party } from "@noticefox/shared";
import { centsToUsd, noticeDeadline, withMailBuffer } from "@noticefox/shared";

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

export interface StateNoticeConfig {
  days: number;
  excludesWeekendsHolidays: boolean;
  leaseCanModify: boolean;
  weSend: boolean;
  mailBufferDays: number;     // added before counting when served by mail
  displayName: string;
  statute: string;
}

export const PAYQUIT_CONFIG: Record<string, StateNoticeConfig> = {
  TX: { days: 3,  excludesWeekendsHolidays: false, leaseCanModify: true,  weSend: true,  mailBufferDays: 0,
        displayName: "3-Day Notice to Vacate (Pay or Vacate)", statute: "Tex. Prop. Code § 24.005" },
  FL: { days: 3,  excludesWeekendsHolidays: true,  leaseCanModify: false, weSend: true,  mailBufferDays: 5,
        displayName: "3-Day Notice — Demand for Payment or Possession", statute: "Fla. Stat. § 83.56(3)" },
  CA: { days: 3,  excludesWeekendsHolidays: true,  leaseCanModify: false, weSend: false, mailBufferDays: 0,
        displayName: "3-Day Notice to Pay Rent or Quit", statute: "Cal. Civ. Proc. Code §§ 1161(2), 1161.1, 1162" },
  NY: { days: 14, excludesWeekendsHolidays: false, leaseCanModify: false, weSend: false, mailBufferDays: 0,
        displayName: "14-Day Rent Demand", statute: "N.Y. RPAPL §§ 711(2), 735" },
  IL: { days: 5,  excludesWeekendsHolidays: false, leaseCanModify: false, weSend: true,  mailBufferDays: 0,
        displayName: "5-Day Notice — Demand for Rent", statute: "735 ILCS 5/9-209; 5/9-211" },
};

export class LandlordTemplateError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

/** Compute the pay-by deadline for a notice served (or mailed) on servedISO. */
export function payOrQuitDeadline(stateCode: string, servedISO: string, leaseDays?: number): string {
  const cfg = PAYQUIT_CONFIG[stateCode];
  if (!cfg) throw new LandlordTemplateError("unsupported_state", `No pay-or-quit support for ${stateCode} yet`);
  const days = cfg.leaseCanModify && leaseDays ? leaseDays : cfg.days;
  const start = cfg.mailBufferDays ? withMailBuffer(servedISO, cfg.mailBufferDays) : servedISO;
  return noticeDeadline(start, days, cfg.excludesWeekendsHolidays);
}

/** Per-state body paragraphs. FL is near-verbatim statutory form. */
function body(req: PayOrQuitRequest, cfg: StateNoticeConfig, deadline: string): string {
  const amount = centsToUsd(req.rentAmountCents);
  const prop = addr(req.propertyAddress);
  const days = cfg.leaseCanModify && req.leaseNoticeDays ? req.leaseNoticeDays : cfg.days;

  switch (req.stateCode) {
    case "FL": {
      const county = req.propertyCounty ? `, ${esc(req.propertyCounty)} County` : "";
      // Substantially the § 83.56(3) statutory form:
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
You are further notified that payment of said sum ${"must"} be made on or before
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
      throw new LandlordTemplateError("unsupported_state", `No pay-or-quit template for ${req.stateCode} yet`);
  }
}

export interface LandlordRenderOptions { watermark?: boolean; todayISO?: string; }

export function renderPayOrQuitHtml(req: PayOrQuitRequest, opts: LandlordRenderOptions = {}): string {
  const cfg = PAYQUIT_CONFIG[req.stateCode];
  if (!cfg) throw new LandlordTemplateError("unsupported_state", `No pay-or-quit support for ${req.stateCode} yet`);
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const served = req.servedDate ?? today;
  const deadline = payOrQuitDeadline(req.stateCode, served, req.leaseNoticeDays);
  const watermark = opts.watermark ? `<div class="wm">PREVIEW — NOT SERVED<br>NoticeFox</div>` : "";

  const prepareBanner = cfg.weSend ? "" : `
<div class="banner">IMPORTANT — HOW THIS NOTICE MUST BE DELIVERED:
${req.stateCode === "CA"
  ? "California law (CCP § 1162) does not allow service of this notice by mail alone. It must be delivered personally, by substituted service plus mailing, or by posting plus mailing. Follow the enclosed service instructions and complete the proof of service."
  : "New York law (RPAPL § 735) does not allow service of this notice by mail alone. It must be delivered personally, by substituted service, or by conspicuous-place service, each followed by the required mailings. Follow the enclosed service instructions and complete the affidavit of service."}
</div>`;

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
  .wm { position: fixed; top: 40%; left: 0; right: 0; text-align: center;
        transform: rotate(-28deg); font-size: 44pt; font-weight: bold;
        color: rgba(63, 81, 181, 0.16); letter-spacing: 4px; z-index: 99; }
  p { margin: 0 0 1em; }
</style></head>
<body>
${watermark}
<h1>${esc(cfg.displayName.toUpperCase())}</h1>
<p class="right">${longDate(today)}</p>
<p><b>TO:</b><br>${partyBlock(req.tenant)}</p>
<p><b>PREMISES:</b> ${esc(addr(req.propertyAddress))}</p>
${body(req, cfg, deadline)}
${prepareBanner}
<p class="sig">${partyBlock(req.landlord)}<br><br>Landlord / Agent</p>
<p class="small">Statutory basis: ${esc(cfg.statute)}. This notice was prepared from
facts supplied by the landlord. NoticeFox is not a law firm and does not provide
legal advice.</p>
</body></html>`;
}
