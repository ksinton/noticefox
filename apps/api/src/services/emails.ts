// Transactional email bodies. Plain, short, no images — these must render in
// every client and read like a receipt, not marketing.
import { centsToUsd } from "@noticefox/shared";

const wrap = (title: string, body: string) => `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a2247;max-width:560px;margin:0 auto;padding:24px">
<p style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#3F51B5;font-weight:700">NoticeFox</p>
<h1 style="font-size:20px;margin:8px 0 16px">${title}</h1>
${body}
<p style="margin-top:32px;font-size:12px;color:#64748b">NoticeFox is not a law firm, does not give legal advice, and only provides templates and sends mail. Questions? Reply to this email.</p>
</body></html>`;

export function receiptEmail(o: {
  productName: string; amountCents: number; ref: string; recipientName: string;
  mailClassLabel: string; trackingNumber?: string; testMode: boolean;
  /** Replaces the default "what happens next" paragraph (HTML, trusted: written by us). */
  nextStepsHtml?: string;
}) {
  return {
    subject: `${o.testMode ? "[TEST MODE] " : ""}Your notice to ${o.recipientName} is on its way`,
    html: wrap("Your notice is on its way", `
      ${o.testMode ? '<p style="background:#fef3c7;padding:8px 12px;border-radius:6px"><b>Test mode:</b> nothing was mailed and no card was charged.</p>' : ""}
      <p>We've printed your <b>${o.productName}</b> and handed it to the mail stream as <b>${o.mailClassLabel}</b>.</p>
      <table style="font-size:14px;border-collapse:collapse">
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Amount</td><td>${centsToUsd(o.amountCents)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Order</td><td>${o.ref}</td></tr>
        ${o.trackingNumber ? `<tr><td style="padding:4px 12px 4px 0;color:#64748b">Tracking</td><td>${o.trackingNumber}</td></tr>` : ""}
      </table>
      <p>A copy of the exact letter that was mailed is attached. Keep it — together with the USPS tracking record it is your proof of notice.</p>
      <p><b>What happens next:</b> ${o.nextStepsHtml ?? "most people respond within a few days of signing for certified mail. If you don't hear back by the deadline in the letter, your next step is small claims court or a collection referral — the letter you sent is the evidence they'll ask for."}</p>`),
  };
}

export function fullServiceReceiptEmail(o: {
  amountCents: number; ref: string; tenantName: string; steps: string[]; testMode: boolean;
}) {
  return {
    subject: `${o.testMode ? "[TEST MODE] " : ""}Full service started for ${o.tenantName}`,
    html: wrap("We've started the whole sequence", `
      ${o.testMode ? '<p style="background:#fef3c7;padding:8px 12px;border-radius:6px"><b>Test mode:</b> nothing was mailed and no card was charged.</p>' : ""}
      <p>Your notice is going out today, and every follow-up step is already scheduled. Here is the plan:</p>
      <ol>${o.steps.map((s) => `<li style="margin:4px 0">${s}</li>`).join("")}</ol>
      <p><b>Important:</b> before the final notice we will email you to confirm the tenant still hasn't paid. Nothing final goes out without your OK — if they pay, click "They paid" and we stop everything.</p>
      <table style="font-size:14px;border-collapse:collapse">
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Amount</td><td>${centsToUsd(o.amountCents)}</td></tr>
        <tr><td style="padding:4px 12px 4px 0;color:#64748b">Order</td><td>${o.ref}</td></tr>
      </table>
      <p>The first notice is attached for your records.</p>`),
  };
}

export function kitEmail(o: { stateName: string; noticeName: string; donationCents: number; testMode: boolean }) {
  return {
    subject: `${o.testMode ? "[TEST MODE] " : ""}Your ${o.stateName} ${o.noticeName} — ready to serve`,
    html: wrap("Your notice is ready to serve", `
      <p>Attached is your state-correct <b>${o.noticeName}</b> for <b>${o.stateName}</b>, plus the service instructions and proof-of-service form.</p>
      <p><b>How to serve it:</b> follow the instructions on page 2 exactly. In ${o.stateName} the notice must be served in a way we can't do by mail for you, which is why this kit is free.</p>
      ${o.donationCents > 0 ? `<p>Thank you for chipping in ${centsToUsd(o.donationCents)} — it keeps the free kits free.</p>` : ""}
      <p>Fill in the proof-of-service form the same day you serve. Courts ask for it.</p>`),
  };
}

export function mockMailEmail(o: { description: string; toName: string; mailClass: string }) {
  return {
    subject: `[TEST MODE] Letter that would have been mailed: ${o.description}`,
    html: wrap("This letter would have been mailed", `
      <p style="background:#fef3c7;padding:8px 12px;border-radius:6px"><b>Test mode.</b> In production this PDF goes to the print partner and is mailed as <b>${o.mailClass}</b> to <b>${o.toName}</b>. Instead it's attached here so you can check every page.</p>`),
  };
}

export function confirmationRequestEmail(o: { tenantName: string; docLabel: string; confirmUrl: string; cancelUrl: string; testMode: boolean }) {
  return {
    subject: `${o.testMode ? "[TEST MODE] " : ""}Has ${o.tenantName} paid? We need your OK before the ${o.docLabel}`,
    html: wrap(`Before we send the ${o.docLabel}`, `
      <p>The next step in your sequence is the <b>${o.docLabel}</b>. We will not send it unless you tell us the rent is still unpaid.</p>
      <p style="margin:24px 0">
        <a href="${o.confirmUrl}" style="background:#3F51B5;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">Still unpaid — send it</a>
        &nbsp;&nbsp;
        <a href="${o.cancelUrl}" style="border:1px solid #cbd5e1;color:#1a2247;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">They paid — stop everything</a>
      </p>
      <p style="font-size:13px;color:#64748b">If we don't hear from you, nothing is sent. You can always come back to this email.</p>`),
  };
}

export function ownerAlertEmail(o: { title: string; detail: string }) {
  const e = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { subject: `[NoticeFox alert] ${o.title}`, html: wrap(e(o.title), `<pre style="white-space:pre-wrap;font-size:13px">${e(o.detail)}</pre>`) };
}

/** "What happens next" for the consumer's stop letter to a debt collector. */
export const STOP_COLLECTOR_NEXT_STEPS =
  "keep this email and the attached letter. Once the collector has received it, it may contact you only to say it is " +
  "ending collection or to name a specific remedy it or the creditor may use. If it contacts you for any other reason, " +
  "write down the date, time and what was said. That record and your proof of delivery are what a consumer attorney " +
  "or the Consumer Financial Protection Bureau (consumerfinance.gov/complaint) will ask for. This letter does not " +
  "make the debt go away, and the collector or creditor can still sue.";

function longDateUS(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/** "What happens next" for a statutory pre-suit notice (trusted HTML, written by us). */
export function presuitNextSteps(o: { waitDays: number; bufferDays: number; waitOverISO: string; statute: string }): string {
  return `the business now has ${o.waitDays} days under ${o.statute} to respond. We will email you on or about ` +
    `<b>${longDateUS(o.waitOverISO)}</b>, when that period should be over. We count from today's mailing date plus ` +
    `${o.bufferDays} days for delivery, because USPS delivery tracking isn't connected yet; check the tracking number ` +
    `above for the actual delivery date. Keep this email, the attached notice and any reply from the business.`;
}

function escHtml(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function presuitWaitOverEmail(o: { businessName: string; waitDays: number; statute: string; testMode: boolean }) {
  return {
    subject: `${o.testMode ? "[TEST MODE] " : ""}The ${o.waitDays}-day period for your notice to ${o.businessName} should be over`,
    html: wrap("Your waiting period should be over", `
      ${o.testMode ? '<p style="background:#fef3c7;padding:8px 12px;border-radius:6px"><b>Test mode.</b></p>' : ""}
      <p>You sent ${escHtml(o.businessName)} a notice under <b>${o.statute}</b>. By our count, the ${o.waitDays}-day waiting period
      that law sets should now be over. Check your USPS tracking for the actual delivery date before relying on this.</p>
      <p>If the business has not resolved your complaint, the law that notice is based on lets you take the matter to court.
      Your certified notice and its delivery record are the proof that you gave notice. Many people use small claims court
      for amounts within its limit; a consumer attorney can tell you whether that is the right step for you.</p>`),
  };
}

export function adminMagicLinkEmail(o: { url: string }) {
  return {
    subject: "Your NoticeFox admin sign-in link",
    html: wrap("Sign in to the admin console", `
      <p><a href="${o.url}" style="display:inline-block;background:#3F51B5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Sign in</a></p>
      <p>This link works once and expires in 15 minutes. You'll also need the code from your authenticator app.</p>
      <p>If you didn't ask to sign in, ignore this email; nobody can get in without the code.</p>`),
  };
}

/** "What happens next" for the harassment / threats stop letter. */
export function stopPersonalNextSteps(appOrigin: string): string {
  return STOP_PERSONAL_NEXT_STEPS +
    ` Our <a href="${appOrigin}/protective-order-kit/">free protective order kit</a> shows which court order usually fits ` +
    "and turns your record into a dated log you can attach to the forms.";
}

export const STOP_PERSONAL_NEXT_STEPS =
  "this letter is <b>not a court order</b> and does not protect you on its own. It was mailed from NoticeFox's address, " +
  "not yours, and we don't pass on replies. If the person contacts you again, write down the date, time and what " +
  "happened, and keep screenshots. That record, together with this letter and its proof of delivery, is what a court " +
  "or the police will ask for if you apply for a protective order. If you are in danger, call 911. For confidential " +
  "support, call the National Domestic Violence Hotline at 1-800-799-7233 or text START to 88788.";

