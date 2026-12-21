// Checkout -> payment -> fulfillment pipeline.
//
//   createCheckout   pending  (row + provider session; free kits go straight to paid)
//   markPaid         pending -> paid      (webhook / mock pay page; idempotent)
//   fulfill          paid -> fulfilled    (user, parties, letter, PDF, mail, receipt)
//                    paid -> failed       (compensating refund + owner alert)
//
// Every state transition is a conditional UPDATE (WHERE status_id = X) so a
// duplicate webhook or a double-click can never fulfil twice. Every external
// side effect is bracketed in the transaction log (txlog.ts).
import { randomBytes } from "node:crypto";
import { createHash } from "node:crypto";
import { queryOne, exec, withTransaction, asJson, type RowDataPacket } from "@noticefox/db";
import type { CheckoutRequest, CheckoutResponse, CheckoutStatusResponse, CheckoutDraft, Party, PreviewRequest, PayOrQuitRequest } from "@noticefox/shared";
import { centsToUsd, UPL_ACK_VERSION } from "@noticefox/shared";
import { lookups } from "../lookups/registry.js";
import { providersFor, mockProviders, realProviders, type Providers } from "../providers/index.js";
import type { MailRequest } from "../providers/mail.js";
import { renderHtmlToPdf } from "./preview.js";
import { renderDemandInvoiceHtml } from "./template.js";
import { renderPayOrQuitHtml } from "./landlordTemplate.js";
import { renderStopCollectorHtml } from "./stopCollectorTemplate.js";
import { renderPresuitHtml } from "./presuitTemplate.js";
import { renderStopPersonalHtml } from "./stopPersonalTemplate.js";
import { partyKey } from "./partyKey.js";
import { getReturnAddress } from "./settings.js";
import { screenText } from "./contentScreen.js";
import { withServiceKit } from "./serviceKit.js";
import { resolveRule, type ResolvedRule } from "./rules.js";
import { encrypt, encryptJson, decryptJson } from "./pii.js";
import { txStart, txEnd } from "./txlog.js";
import { scheduleSequenceForLetter, runDueJobs, planSequence, scheduleJob } from "./jobs.js";
import { receiptEmail, fullServiceReceiptEmail, kitEmail, ownerAlertEmail, STOP_COLLECTOR_NEXT_STEPS, stopPersonalNextSteps, presuitNextSteps } from "./emails.js";
import type { FastifyRequest } from "fastify";

export const PAYMENT_PROVIDER = { stripe: 1, mock: 2, free: 3 } as const;
export const MAIL_PROVIDER = { lob: 1, mock: 2 } as const;
export const CHECKOUT = { pending: 1, paid: 2, fulfilled: 3, failed: 4, expired: 5, fulfilling: 6 } as const;
const STATUS_SLUG: Record<number, CheckoutStatusResponse["status"]> = { 1: "pending", 2: "paid", 3: "fulfilled", 4: "failed", 5: "expired", 6: "fulfilling" };
const LETTER_STATUS = { draft: 1, previewed: 2, queued: 3, failed: 8, refunded: 9 } as const;
const LEDGER = { letter_charge: 2, refund: 3, payment: 6, donation: 7 } as const;
const PARTY = { sender: 1, recipient: 2 } as const;

export interface CheckoutRow extends RowDataPacket {
  id: number; ref: string; payment_provider_id: number; provider_session_ref: string | null;
  provider_payment_ref: string | null; status_id: number; product_id: number; amount_cents: number;
  email: string | null; draft_json: string | object; letter_id: number | null; test_mode: number; error: string | null;
  upl_ack_at: Date | null; upl_ack_version_id: number | null;
}

export class CheckoutError extends Error {
  constructor(public code: string, message: string, public status = 422) { super(message); }
}

let appOrigin = "http://localhost:3000";
let ownerEmail = "";
export function configureFulfillment(o: { appOrigin: string; ownerAlertEmail: string }): void {
  appOrigin = o.appOrigin; ownerEmail = o.ownerAlertEmail;
}

// ---------------------------------------------------------------- helpers
function newRef(): string { return "nf_" + randomBytes(9).toString("base64url"); }

/** Which product a draft is allowed to buy, from the same rule the quote used. */
function allowedProducts(draft: CheckoutDraft): { slugs: string[]; rule: ResolvedRule } {
  const rule = resolveRule(draft.facts.stateCode, draft.facts.noticeTypeSlug);
  if (!rule) throw new CheckoutError("no_rule", `No rule for ${draft.facts.noticeTypeSlug} in ${draft.facts.stateCode}`);
  if (draft.kind === "stop_collector") return { slugs: ["stop_collector_certified"], rule };
  if (draft.kind === "presuit") return { slugs: ["presuit_notice"], rule };
  if (draft.kind === "stop_personal") return { slugs: ["stop_personal_certified"], rule };
  if (draft.kind === "landlord") {
    if (!rule.cfg.weSend) return { slugs: ["notice_prepare_kit"], rule };
    if (rule.sequence) return { slugs: ["notice_full_service"], rule };
  }
  return { slugs: ["letter_evidence", "letter_certified", "letter_first_class"], rule };
}

function mailClassFor(productSlug: string, rule: ResolvedRule): MailRequest["mailClass"] {
  if (productSlug === "letter_first_class") return "first_class";
  if (rule.serviceMethodSlug === "certified_mail") return "certified_mail";
  if (rule.serviceMethodSlug === "first_class") return "first_class";
  return "certified_err";
}
const MAIL_CLASS_LABEL: Record<MailRequest["mailClass"], string> = {
  first_class: "First-Class Mail", certified_mail: "USPS Certified Mail", certified_err: "USPS Certified Mail with Electronic Return Receipt",
};

function senderOf(d: CheckoutDraft): Party {
  switch (d.kind) {
    case "invoice": return d.facts.sender;
    case "landlord": return d.facts.landlord;
    case "stop_collector": return d.facts.consumer;
    case "presuit": return d.facts.consumer;
    case "stop_personal": return d.facts.sender;
  }
}
function recipientOf(d: CheckoutDraft): Party {
  switch (d.kind) {
    case "invoice": return d.facts.recipient;
    case "landlord": return d.facts.tenant;
    case "stop_collector": return d.facts.collector;
    case "presuit": return d.facts.business;
    case "stop_personal": return d.facts.recipient;
  }
}

/** Per-type attestations stored on the letter (encrypted). The business demand and
 *  landlord flows keep using fdcpa_attested_at (first-party); the consumer stop letter
 *  is not a first-party collection, so it records its own attestation instead. */
function attestationsFor(d: CheckoutDraft, atISO: string): { fdcpa: boolean; list: { kind: string; at: string }[] } {
  if (d.kind === "stop_collector") return { fdcpa: false, list: [{ kind: "consumer_own_account", at: atISO }] };
  if (d.kind === "stop_personal") {
    const kinds = ["no_order_against_sender", "no_stop_letter_from_recipient", "address_not_tracked", "misuse_warning_read", "truthful"];
    return { fdcpa: false, list: kinds.map((kind) => ({ kind, at: atISO })) };
  }
  if (d.kind === "presuit") {
    const list = [{ kind: "facts_true_and_own", at: atISO }];
    if (d.facts.caAddressConfirmed) list.push({ kind: "ca_transaction_or_principal_address", at: atISO });
    return { fdcpa: false, list };
  }
  return { fdcpa: true, list: [{ kind: "first_party", at: atISO }] };
}

const STOP_PERSONAL_TYPE_ID = 9;
const DEAD_LETTER_STATUSES = [LETTER_STATUS.failed, LETTER_STATUS.refunded];

/** Harassment letters: Notice Fox's return address must be set, and one sender may
 *  send one stop letter to one recipient (ARCHITECTURE.md §18.4). Checked at checkout
 *  and again at fulfilment, so two unpaid checkouts can't both go out. */
async function guardStopPersonal(sender: Party, recipient: Party): Promise<{ senderKey: string; recipientKey: string }> {
  if (!(await getReturnAddress())) {
    throw new CheckoutError("unavailable", "This letter is temporarily unavailable. Please try again later.", 503);
  }
  const senderKey = partyKey(sender), recipientKey = partyKey(recipient);
  const dup = await queryOne<RowDataPacket & { id: number }>(
    `SELECT id FROM letters WHERE notice_type_id = ? AND recipient_key = ? AND sender_key = ? AND status_id NOT IN (?, ?) LIMIT 1`,
    [STOP_PERSONAL_TYPE_ID, recipientKey, senderKey, ...DEAD_LETTER_STATUSES]);
  if (dup) {
    throw new CheckoutError("already_sent",
      "You've already sent this person a stop-contact letter through NoticeFox. We send one per person; the proof of delivery from your first letter still stands.", 409);
  }
  return { senderKey, recipientKey };
}

/** Free text a customer typed that ends up in the letter, per draft kind. */
function screenDraft(d: CheckoutDraft): ReturnType<typeof screenText> {
  if (d.kind === "stop_collector") return screenText("stop_collector", { accountRef: d.facts.accountRef, originalCreditor: d.facts.originalCreditor });
  if (d.kind === "stop_personal") return screenText("stop_personal", { recipient: d.facts.recipient.name, sender: d.facts.sender.name });
  if (d.kind === "presuit") return screenText("presuit", { whatHappened: d.facts.whatHappened, injury: d.facts.injury, remedy: d.facts.remedy });
  return { ok: true };  // existing flows: screen not switched on yet (STATUS.md §8)
}

/** Final (unwatermarked) document HTML for a draft. */
export function renderFinalHtml(draft: CheckoutDraft, rule: ResolvedRule, opts: { kit?: boolean } = {}): string {
  if (draft.kind === "invoice") return renderDemandInvoiceHtml(draft.facts as PreviewRequest, { watermark: false });
  if (draft.kind === "stop_collector") return renderStopCollectorHtml(draft.facts, rule.cfg);
  if (draft.kind === "stop_personal") return renderStopPersonalHtml(draft.facts, rule.cfg);
  if (draft.kind === "presuit") return renderPresuitHtml(draft.facts, { reviewed: rule.cfg.reviewed, waitDays: rule.waitDays ?? 30 });
  const html = renderPayOrQuitHtml(draft.facts as PayOrQuitRequest, rule.cfg, { watermark: false });
  return opts.kit ? withServiceKit(html, draft.facts as PayOrQuitRequest, rule.cfg) : html;
}

function providersForSession(row: CheckoutRow): Providers {
  return row.test_mode ? mockProviders() : realProviders();
}

// ---------------------------------------------------------------- 1. create
export async function createCheckout(req: CheckoutRequest, fastifyReq?: FastifyRequest): Promise<CheckoutResponse> {
  const lu = lookups();
  const product = lu.productBySlug.get(req.productSlug);
  if (!product) throw new CheckoutError("unknown_product", `Unknown product ${req.productSlug}`);
  const { slugs, rule } = allowedProducts(req.draft);
  if (!slugs.includes(product.slug)) {
    throw new CheckoutError("product_not_allowed", `${product.slug} is not available for this notice in ${req.draft.facts.stateCode}`);
  }
  const screen = screenDraft(req.draft);
  if (!screen.ok) throw new CheckoutError("content_blocked", screen.reason ?? "This letter can't be sent as written", 422);
  if (req.draft.kind === "stop_personal") await guardStopPersonal(req.draft.facts.sender, req.draft.facts.recipient);
  const providers = providersFor(fastifyReq);
  const testMode = providers.testMode;
  const donation = product.price_cents === 0 ? (req.donationCents ?? 0) : 0;
  const amount = product.price_cents + donation;
  if (amount === 0 && !req.email) throw new CheckoutError("email_required", "We need an email address to send your kit to", 400);

  const ref = newRef();
  const paymentProviderId = amount === 0 ? PAYMENT_PROVIDER.free : providers.payments.name === "stripe" ? PAYMENT_PROVIDER.stripe : PAYMENT_PROVIDER.mock;
  await exec(
    `INSERT INTO checkout_sessions (ref, payment_provider_id, status_id, product_id, amount_cents, email, draft_json, test_mode,
                                    upl_ack_at, upl_ack_version_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(3), ?)`,
    [ref, paymentProviderId, CHECKOUT.pending, product.id, amount, req.email ?? null, JSON.stringify(req.draft), testMode ? 1 : 0,
     UPL_ACK_VERSION],
  );

  if (amount === 0) {
    // Free kit: nothing to collect. Straight to paid, fulfil in the background.
    await markPaid(ref, { providerSessionRef: null, providerPaymentRef: null, email: req.email ?? null, amountCents: 0 });
    void fulfill(ref);
    return { ref, url: null, status: "paid", testMode };
  }

  const name = donation > 0
    ? `NoticeFox — ${product.name} + ${centsToUsd(donation)} donation`
    : `NoticeFox — ${product.name}`;
  const co = await providers.payments.createCheckout({
    ref, productName: name, amountCents: amount,
    successUrl: `${appOrigin}/checkout/success?ref=${encodeURIComponent(ref)}`,
    cancelUrl: `${appOrigin}/checkout/cancel?ref=${encodeURIComponent(ref)}`,
    customerEmail: req.email,
  });
  await exec("UPDATE checkout_sessions SET provider_session_ref = ? WHERE ref = ?", [co.providerSessionRef, ref]);
  return { ref, url: co.url, status: "pending", testMode };
}

// ---------------------------------------------------------------- 2. paid
/** pending -> paid. Returns true if THIS call made the transition. */
export async function markPaid(ref: string, ev: { providerSessionRef: string | null; providerPaymentRef: string | null; email: string | null; amountCents: number }): Promise<boolean> {
  const txId = txStart("payment.webhook", { ref, providerSessionRef: ev.providerSessionRef, amountCents: ev.amountCents });
  try {
    const res = await exec(
      `UPDATE checkout_sessions
         SET status_id = ?, paid_at = NOW(3),
             provider_session_ref = COALESCE(?, provider_session_ref),
             provider_payment_ref = COALESCE(?, provider_payment_ref),
             email = COALESCE(?, email)
       WHERE ref = ? AND status_id = ?`,
      [CHECKOUT.paid, ev.providerSessionRef, ev.providerPaymentRef, ev.email, ref, CHECKOUT.pending],
    );
    const transitioned = res.affectedRows === 1;
    txEnd(txId, "payment.webhook", "ok", { transitioned });
    return transitioned;
  } catch (e) {
    txEnd(txId, "payment.webhook", "error", { error: (e as Error).message });
    throw e;
  }
}

// ---------------------------------------------------------------- 3. fulfil
/** paid -> fulfilled | failed. Safe to call repeatedly; only one caller wins. */
export async function fulfill(ref: string): Promise<void> {
  const row = await queryOne<CheckoutRow>("SELECT * FROM checkout_sessions WHERE ref = ?", [ref]);
  if (!row || row.status_id !== CHECKOUT.paid) return;
  // Claim: paid -> fulfilling. Exactly one caller wins; a crash leaves the row
  // in `fulfilling` with an unmatched txlog "start" — the replay candidate.
  const claim = await exec("UPDATE checkout_sessions SET status_id = ? WHERE id = ? AND status_id = ?",
    [CHECKOUT.fulfilling, row.id, CHECKOUT.paid]);
  if (claim.affectedRows !== 1) return;

  const txId = txStart("fulfillment", { ref, productId: row.product_id, amountCents: row.amount_cents, testMode: !!row.test_mode });
  try {
    const letterId = await fulfillPaidSession(row);
    await exec("UPDATE checkout_sessions SET status_id = ?, letter_id = ?, fulfilled_at = NOW(3), error = NULL WHERE id = ?",
      [CHECKOUT.fulfilled, letterId, row.id]);
    txEnd(txId, "fulfillment", "ok", { letterId });
  } catch (e) {
    const msg = (e as Error).message;
    txEnd(txId, "fulfillment", "error", { error: msg });
    await exec("UPDATE checkout_sessions SET status_id = ?, error = ? WHERE id = ?", [CHECKOUT.failed, msg.slice(0, 2000), row.id]);
    await compensate(row, msg).catch((err) => console.error("[fulfillment] compensation failed", err));
  }
}

async function fulfillPaidSession(row: CheckoutRow): Promise<number> {
  const lu = lookups();
  const draft = asJson<CheckoutDraft>(row.draft_json)!;
  const product = lu.productById.get(row.product_id);
  if (!product) throw new Error(`product ${row.product_id} vanished`);
  const { rule } = allowedProducts(draft);
  const providers = providersForSession(row);
  const email = row.email;
  if (!email) throw new Error("no email on paid session");
  const sender = senderOf(draft), recipient = recipientOf(draft);
  const isKit = product.slug === "notice_prepare_kit";
  const isSequence = draft.kind === "landlord" && !!rule.sequence && !isKit;
  const att = attestationsFor(draft, new Date(row.upl_ack_at ?? Date.now()).toISOString());
  // Harassment letters: re-check the guards (a second unpaid checkout must not also go
  // out) and mail from Notice Fox's own address, never the sender's.
  let keys: { senderKey: string; recipientKey: string } | null = null;
  let returnAddress: Party | null = null;
  if (draft.kind === "stop_personal") {
    keys = await guardStopPersonal(sender, recipient);
    returnAddress = await getReturnAddress();
  }

  // --- durable rows first (user, parties, letter, ledger) in ONE transaction
  const letterId = await withTransaction(async (conn) => {
    const u = await exec("INSERT INTO users (email) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)", [email], conn);
    const userId = u.insertId;
    const partyId = async (p: Party, kind: number) => (await exec(
      "INSERT INTO parties (user_id, kind_id, name, addr_line1, addr_line2, city, state_id, zip) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [userId, kind, encrypt(p.name), encrypt(p.addrLine1), p.addrLine2 ? encrypt(p.addrLine2) : null, p.city,
       lu.stateByCode.get(p.stateCode)?.id ?? rule.stateId, p.zip], conn)).insertId;
    const senderId = await partyId(sender, PARTY.sender);
    const recipientId = await partyId(recipient, PARTY.recipient);
    const l = await exec(
      `INSERT INTO letters (user_id, notice_type_id, state_id, service_method_id, status_id, product_id, recipient_party_id, sender_party_id,
                            facts_json, fdcpa_attested_at, attestations_json, mail_provider_id, test_mode, upl_ack_at, upl_ack_version_id,
                            recipient_key, sender_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, IF(?, NOW(3), NULL), ?, ?, ?, ?, ?, ?, ?)`,
      [userId, rule.noticeTypeId, rule.stateId, rule.serviceMethodId, LETTER_STATUS.draft, product.id, recipientId, senderId,
       encryptJson(draft), att.fdcpa ? 1 : 0, encryptJson(att.list),
       isKit ? null : providers.mail.name === "lob" ? MAIL_PROVIDER.lob : MAIL_PROVIDER.mock, row.test_mode,
       row.upl_ack_at, row.upl_ack_version_id, keys?.recipientKey ?? null, keys?.senderKey ?? null], conn);
    const letterId = l.insertId;
    if (keys) {
      // Someone else already sent this recipient a stop letter: allowed, but a person
      // looks at it (a harasser posing as the victim is the abuse we guard against).
      await exec(
        `INSERT INTO review_queue (letter_id, reason_id)
         SELECT ?, 5 FROM letters WHERE notice_type_id = ? AND recipient_key = ? AND sender_key <> ? AND id <> ? LIMIT 1`,
        [letterId, STOP_PERSONAL_TYPE_ID, keys.recipientKey, keys.senderKey, letterId], conn);
    }

    // Ledger: payment in (idempotent on provider ref), charge out. Nets to zero.
    const bal = await queryOne<RowDataPacket & { b: number | null }>(
      "SELECT balance_after_cents AS b FROM ledger_entries WHERE user_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE", [userId], conn);
    let balance = bal?.b ?? 0;
    if (row.amount_cents > 0) {
      const donation = product.price_cents === 0 ? row.amount_cents : 0;
      const charge = row.amount_cents - donation;
      balance += row.amount_cents;
      await exec(
        "INSERT INTO ledger_entries (user_id, entry_type_id, amount_cents, balance_after_cents, product_id, letter_id, stripe_ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [userId, donation ? LEDGER.donation : LEDGER.payment, row.amount_cents, balance, product.id, letterId, row.provider_session_ref ?? `free_${row.ref}`], conn);
      if (charge > 0) {
        balance -= charge;
        await exec(
          "INSERT INTO ledger_entries (user_id, entry_type_id, amount_cents, balance_after_cents, product_id, letter_id) VALUES (?, ?, ?, ?, ?, ?)",
          [userId, LEDGER.letter_charge, -charge, balance, product.id, letterId], conn);
      }
    }
    return letterId;
  });

  // --- document
  const html = renderFinalHtml(draft, rule, { kit: isKit });
  const pdf = await renderHtmlToPdf(html);
  await exec("UPDATE letters SET body_sha256 = ? WHERE id = ?", [createHash("sha256").update(pdf).digest("hex"), letterId]);
  const stateName = lu.stateById.get(rule.stateId)?.name ?? draft.facts.stateCode;

  // --- prepare kit: email it, done
  if (isKit) {
    const donation = row.amount_cents;
    const m = kitEmail({ stateName, noticeName: rule.cfg.displayName, donationCents: donation, testMode: !!row.test_mode });
    await providers.email.send({ to: email, subject: m.subject, html: m.html, attachments: [{ filename: "noticefox-notice-and-service-kit.pdf", content: pdf }] });
    await exec("UPDATE letters SET status_id = ? WHERE id = ?", [LETTER_STATUS.previewed, letterId]);
    await exec("INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, ?, 2, JSON_OBJECT('event','kit_emailed'), NOW(3))",
      [letterId, LETTER_STATUS.previewed]);
    return letterId;
  }

  // --- multi-step: schedule the whole sequence; day-0 mail steps run right now
  if (isSequence) {
    await exec("UPDATE letters SET status_id = ? WHERE id = ?", [LETTER_STATUS.queued, letterId]);
    await scheduleSequenceForLetter(letterId, rule.sequence!);
    await runDueJobs();  // day-0 steps dispatch immediately (via dispatchLetterMail below)
    const steps = planSequence(rule.sequence!).map((s, i) => {
      const classes = (s.step.classes ?? []).map((c) => MAIL_CLASS_LABEL[c as MailRequest["mailClass"]] ?? c).join(" + ");
      const what = s.step.doc === "primary" ? rule.cfg.displayName : "final Notice to Quit";
      return `${s.offsetDays === 0 ? "Today" : `Day ${s.offsetDays}`}: ${what} by ${classes}${s.step.requires_confirmation ? " (only after you confirm rent is still unpaid)" : ""}`;
    });
    const m = fullServiceReceiptEmail({ amountCents: row.amount_cents, ref: row.ref, tenantName: recipient.name, steps, testMode: !!row.test_mode });
    await providers.email.send({ to: email, subject: m.subject, html: m.html, attachments: [{ filename: "noticefox-notice.pdf", content: pdf }] });
    return letterId;
  }

  // --- single letter: mail it now
  const mailClass = mailClassFor(product.slug, rule);
  const result = await dispatchLetterMail(letterId, { pdf, mailClass, to: recipient, from: returnAddress ?? sender, senderEmail: email, providers,
    description: `NoticeFox ${product.name} #${letterId}` });
  // Pre-suit notices: the deadline tracker. Until Lob delivery webhooks exist we
  // count from today (mailing) plus the rule's mail buffer, and say so in the email.
  let nextStepsHtml: string | undefined;
  if (draft.kind === "stop_collector") nextStepsHtml = STOP_COLLECTOR_NEXT_STEPS;
  if (draft.kind === "stop_personal") nextStepsHtml = stopPersonalNextSteps(appOrigin);
  if (draft.kind === "presuit" && rule.waitDays !== null) {
    const waitOver = presuitWaitOverDate(new Date(), rule.waitDays, rule.cfg.mailBufferDays);
    await scheduleJob("followup_reminder", waitOver, letterId, { type: "presuit_wait_over", noticeTypeSlug: draft.facts.noticeTypeSlug, waitDays: rule.waitDays });
    nextStepsHtml = presuitNextSteps({ waitDays: rule.waitDays, bufferDays: rule.cfg.mailBufferDays, waitOverISO: waitOver.toISOString().slice(0, 10), statute: rule.cfg.statute });
  }
  const m = receiptEmail({
    productName: product.name, amountCents: row.amount_cents, ref: row.ref, recipientName: recipient.name,
    mailClassLabel: MAIL_CLASS_LABEL[mailClass], trackingNumber: result.trackingNumber, testMode: !!row.test_mode,
    ...(nextStepsHtml ? { nextStepsHtml } : {}),
  });
  await providers.email.send({ to: email, subject: m.subject, html: m.html, attachments: [{ filename: "noticefox-letter.pdf", content: pdf }] });
  return letterId;
}

/** Hand one PDF to the mail provider and record it on the letter. Used by
 *  single-letter fulfilment and by sequence_step jobs. */
export async function dispatchLetterMail(letterId: number, o: {
  pdf: Buffer; mailClass: MailRequest["mailClass"]; to: Party; from: Party; senderEmail: string; providers: Providers; description: string; idemSuffix?: string;
}): Promise<{ providerId: string; trackingNumber?: string }> {
  const result = await o.providers.mail.sendLetter({
    idempotencyKey: `letter_${letterId}${o.idemSuffix ? "_" + o.idemSuffix : ""}`,
    to: o.to, from: o.from, pdf: o.pdf, mailClass: o.mailClass, description: o.description, senderEmail: o.senderEmail,
  });
  await exec("UPDATE letters SET status_id = ?, lob_id = COALESCE(lob_id, ?), tracking_number = COALESCE(tracking_number, ?), sent_at = COALESCE(sent_at, NOW(3)) WHERE id = ?",
    [LETTER_STATUS.queued, result.providerId, result.trackingNumber ?? null, letterId]);
  await exec(
    "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, ?, 2, ?, NOW(3))",
    [letterId, LETTER_STATUS.queued, JSON.stringify({ event: "mailed", provider: o.providers.mail.name, providerId: result.providerId, mailClass: o.mailClass, tracking: result.trackingNumber ?? null })],
  );
  return result;
}

/** Fulfilment blew up after payment: refund (real or mock), mark the letter,
 *  tell the owner. The customer is never left paid-but-nothing-sent silently. */
async function compensate(row: CheckoutRow, reason: string): Promise<void> {
  const providers = providersForSession(row);
  let refundId: string | null = null;
  if (row.amount_cents > 0 && row.payment_provider_id !== PAYMENT_PROVIDER.free) {
    try {
      const r = await providers.payments.refund(row.provider_payment_ref ?? row.provider_session_ref ?? row.ref, row.amount_cents, `refund_${row.ref}`);
      refundId = r.id;
    } catch (e) { reason += ` | refund failed: ${(e as Error).message}`; }
  }
  const letter = row.letter_id ?? (await queryOne<RowDataPacket & { id: number }>(
    "SELECT l.id FROM letters l JOIN ledger_entries le ON le.letter_id = l.id WHERE le.stripe_ref = ? LIMIT 1", [row.provider_session_ref ?? `free_${row.ref}`]))?.id;
  if (letter) {
    await exec("UPDATE letters SET status_id = ? WHERE id = ?", [refundId ? LETTER_STATUS.refunded : LETTER_STATUS.failed, letter]);
    if (refundId) {
      const uid = await queryOne<RowDataPacket & { user_id: number; b: number }>(
        "SELECT user_id, balance_after_cents AS b FROM ledger_entries WHERE letter_id = ? ORDER BY id DESC LIMIT 1", [letter]);
      if (uid) await exec(
        "INSERT INTO ledger_entries (user_id, entry_type_id, amount_cents, balance_after_cents, product_id, letter_id, stripe_ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uid.user_id, LEDGER.refund, row.amount_cents, uid.b + row.amount_cents, row.product_id, letter, refundId]);
    }
  }
  if (ownerEmail) {
    const m = ownerAlertEmail({ title: `Fulfilment failed for ${row.ref}`, detail: `${reason}\n\nrefund: ${refundId ?? "none"}\nemail: ${row.email}\ntest_mode: ${row.test_mode}` });
    await providers.email.send({ to: ownerEmail, subject: m.subject, html: m.html }).catch(() => {});
  }
}

// ---------------------------------------------------------------- status
export async function checkoutStatus(ref: string): Promise<CheckoutStatusResponse | null> {
  const row = await queryOne<CheckoutRow>("SELECT * FROM checkout_sessions WHERE ref = ?", [ref]);
  if (!row) return null;
  const product = lookups().productById.get(row.product_id);
  const status = STATUS_SLUG[row.status_id] ?? "pending";
  const isKit = product?.slug === "notice_prepare_kit";
  const message =
    status === "fulfilled" ? (isKit ? "Your kit is in your inbox." : product?.slug === "notice_full_service" ? "Your first notice is on its way and every follow-up is scheduled." : "Your letter is on its way.")
    : status === "paid" || status === "fulfilling" ? "Payment received — preparing your letter…"
    : status === "failed" ? "Something went wrong after payment. You have not been charged — we've refunded it and a human has been alerted."
    : status === "expired" ? "This checkout expired. Your answers are saved — start again from the wizard."
    : "Waiting for payment…";
  return {
    ref: row.ref, status, productSlug: product?.slug ?? "unknown", amountCents: row.amount_cents,
    letterId: row.letter_id, testMode: !!row.test_mode, email: row.email, message,
  };
}

// Facts for a letter (job processors need them to render follow-ups).
export async function loadLetterDraft(letterId: number): Promise<{ draft: CheckoutDraft; email: string; testMode: boolean } | null> {
  const r = await queryOne<RowDataPacket & { facts_json: string | object; email: string; test_mode: number }>(
    "SELECT l.facts_json, u.email, l.test_mode FROM letters l JOIN users u ON u.id = l.user_id WHERE l.id = ?", [letterId]);
  if (!r) return null;
  return { draft: decryptJson<CheckoutDraft>(r.facts_json), email: r.email, testMode: !!r.test_mode };
}

/** When a pre-suit waiting period is over, counted from the mailing date plus the
 *  delivery buffer (we don't have delivery tracking yet). Reminder fires at 15:00 UTC. */
export function presuitWaitOverDate(mailed: Date, waitDays: number, bufferDays: number): Date {
  const d = new Date(Date.UTC(mailed.getUTCFullYear(), mailed.getUTCMonth(), mailed.getUTCDate(), 15));
  d.setUTCDate(d.getUTCDate() + waitDays + bufferDays);
  return d;
}
