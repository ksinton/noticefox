// Real job processors for multi-step sequences (replace the placeholders that
// shipped with the job engine). Registered once at boot from server.ts.
import { exec, queryOne, asJson, type RowDataPacket } from "@noticefox/db";
import { registerProcessor, type SequenceStep, JOB_STATUS } from "./jobs.js";
import { loadLetterDraft, dispatchLetterMail, renderFinalHtml } from "./fulfillment.js";
import { resolveRule } from "./rules.js";
import { renderHtmlToPdf } from "./preview.js";
import { mockProviders, realProviders } from "../providers/index.js";
import { confirmationRequestEmail, ownerAlertEmail, presuitWaitOverEmail } from "./emails.js";
import type { MailRequest } from "../providers/mail.js";

let appOrigin = "http://localhost:3000";
let ownerEmail = "";
export function registerSequenceProcessors(o: { appOrigin: string; ownerAlertEmail: string }): void {
  appOrigin = o.appOrigin; ownerEmail = o.ownerAlertEmail;

  registerProcessor("sequence_step", async (job) => {
    if (!job.letter_id) return;
    const step = asJson<SequenceStep>(job.payload_json);
    if (!step || step.step !== "mail") return;
    const ctx = await loadLetterDraft(job.letter_id);
    if (!ctx || ctx.draft.kind !== "landlord") throw new Error(`letter ${job.letter_id}: no landlord draft`);
    const providers = ctx.testMode ? mockProviders() : realProviders();
    const rule = resolveRule(ctx.draft.facts.stateCode, "late_rent");
    if (!rule) throw new Error(`letter ${job.letter_id}: rule vanished`);

    if (step.doc !== "primary" || step.pending_template) {
      // Template for this follow-up isn't written/reviewed yet: do NOT mail
      // anything. Alert the owner so it's handled by hand; the job succeeds so
      // it doesn't retry every minute.
      await exec(
        "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, 3, 2, ?, NOW(3))",
        [job.letter_id, JSON.stringify({ event: "manual_step_required", step })]);
      if (ownerEmail) {
        const m = ownerAlertEmail({ title: `Manual step needed for letter #${job.letter_id}`, detail: `Step ${step.doc} (${step.template ?? "no template"}) is due but has no reviewed template.\nLandlord: ${ctx.email}` });
        await providers.email.send({ to: ownerEmail, subject: m.subject, html: m.html }).catch(() => {});
      }
      return;
    }

    const pdf = await renderHtmlToPdf(renderFinalHtml(ctx.draft, rule));
    const classes = (step.classes ?? ["certified_err"]) as MailRequest["mailClass"][];
    for (const mailClass of classes) {
      await dispatchLetterMail(job.letter_id, {
        pdf, mailClass, to: ctx.draft.facts.tenant, from: ctx.draft.facts.landlord, senderEmail: ctx.email, providers,
        description: `NoticeFox notice #${job.letter_id} (${mailClass})`, idemSuffix: `${job.id}_${mailClass}`,
      });
    }
  });

  // Pre-suit deadline tracker: tell the sender the statutory waiting period is over.
  registerProcessor("followup_reminder", async (job) => {
    const payload = asJson<{ type?: string; waitDays?: number }>(job.payload_json) ?? {};
    if (!job.letter_id || payload.type !== "presuit_wait_over") return;
    const ctx = await loadLetterDraft(job.letter_id);
    if (!ctx || ctx.draft.kind !== "presuit") return;
    const rule = resolveRule(ctx.draft.facts.stateCode, ctx.draft.facts.noticeTypeSlug);
    const providers = ctx.testMode ? mockProviders() : realProviders();
    const m = presuitWaitOverEmail({
      businessName: ctx.draft.facts.business.name, waitDays: payload.waitDays ?? rule?.waitDays ?? 30,
      statute: rule?.cfg.statute ?? "state law", testMode: ctx.testMode,
    });
    await providers.email.send({ to: ctx.email, subject: m.subject, html: m.html });
    await exec(
      "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, 3, 2, JSON_OBJECT('event','presuit_wait_over_emailed'), NOW(3))",
      [job.letter_id]);
  });

  registerProcessor("send_confirmation_request", async (job) => {
    const payload = asJson<{ jobId?: number; token?: string; doc?: string }>(job.payload_json) ?? {};
    if (!job.letter_id || !payload.jobId || !payload.token) return;
    // Skip if the gated step was already resolved (paid/cancelled).
    const gated = await queryOne<RowDataPacket & { status_id: number }>("SELECT status_id FROM scheduled_jobs WHERE id = ?", [payload.jobId]);
    if (!gated || gated.status_id !== JOB_STATUS.blocked) return;
    const ctx = await loadLetterDraft(job.letter_id);
    if (!ctx || ctx.draft.kind !== "landlord") return;
    const providers = ctx.testMode ? mockProviders() : realProviders();
    const m = confirmationRequestEmail({
      tenantName: ctx.draft.facts.tenant.name,
      docLabel: payload.doc === "second_notice" ? "final Notice to Quit" : "next notice",
      confirmUrl: `${appOrigin}/confirm?token=${encodeURIComponent(payload.token)}&action=send`,
      cancelUrl: `${appOrigin}/confirm?token=${encodeURIComponent(payload.token)}&action=stop`,
      testMode: ctx.testMode,
    });
    await providers.email.send({ to: ctx.email, subject: m.subject, html: m.html });
    await exec("UPDATE sequence_confirmations SET requested_at = NOW(3) WHERE job_id = ?", [payload.jobId]);
    await exec(
      "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, 3, 2, JSON_OBJECT('event','confirmation_requested'), NOW(3))",
      [job.letter_id]);
  });
}
