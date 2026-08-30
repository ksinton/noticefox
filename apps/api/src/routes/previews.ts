import type { FastifyInstance } from "fastify";
import { previewRequestSchema, payOrQuitRequestSchema } from "@noticefox/shared";
import { renderPreviewPdf, renderHtmlToPdf } from "../services/preview.js";
import { lookups } from "../lookups/registry.js";

export async function previewRoutes(app: FastifyInstance): Promise<void> {
  app.post("/v1/previews", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },  // Chromium time costs us
  }, async (req, reply) => {
    // Landlord pay-or-quit notices take a different fact set.
    const bodyObj = req.body as { noticeTypeSlug?: string } | null;
    if (bodyObj?.noticeTypeSlug === "late_rent") {
      const lp = payOrQuitRequestSchema.safeParse(req.body);
      if (!lp.success) {
        return reply.status(400).send({
          type: "about:blank", title: "Invalid request", status: 400,
          detail: lp.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
      }
      try {
        const lu = lookups();
        const st = lu.stateByCode.get(lp.data.stateCode);
        const nt = lu.noticeTypeBySlug.get("late_rent");
        const rule = st && nt ? lu.rule(st.id, nt.id) : undefined;
        if (!rule) {
          return reply.status(422).send({
            type: "about:blank", title: "no_rule", status: 422,
            detail: `No landlord-notice rule for ${lp.data.stateCode}`,
          });
        }
        const { renderPayOrQuitHtml } = await import("../services/landlordTemplate.js");
        const ruleCfg = {
          days: rule.min_notice_days,
          excludesWeekendsHolidays: rule.excludes_weekends_holidays === 1,
          leaseCanModify: rule.lease_can_modify === 1,
          weSend: rule.we_send === 1,
          mailBufferDays: rule.mail_buffer_days,
          cureRight: rule.cure_right === 1,
          reviewed: rule.reviewed === 1,
          displayName: rule.display_name ?? "Notice of Nonpayment of Rent",
          statute: rule.statute_cite ?? "state law",
        };
        const pdf = await renderHtmlToPdf(renderPayOrQuitHtml(lp.data, ruleCfg, { watermark: true }));
        return reply.header("content-type", "application/pdf")
          .header("content-disposition", 'inline; filename="noticefox-preview.pdf"')
          .header("cache-control", "no-store").send(pdf);
      } catch (e) {
        const err = e as { code?: string; message: string };
        return reply.status(422).send({
          type: "about:blank", title: err.code ?? "template_error", status: 422, detail: err.message,
        });
      }
    }

    const parsed = previewRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank", title: "Invalid request", status: 400,
        detail: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
    const lu = lookups();
    if (!lu.stateByCode.get(parsed.data.stateCode) || !lu.noticeTypeBySlug.get(parsed.data.noticeTypeSlug)) {
      return reply.status(422).send({
        type: "about:blank", title: "unknown_state_or_type", status: 422,
        detail: "State or notice type not recognized",
      });
    }
    const pdf = await renderPreviewPdf(parsed.data);
    return reply
      .header("content-type", "application/pdf")
      .header("content-disposition", 'inline; filename="noticefox-preview.pdf"')
      .header("cache-control", "no-store")
      .send(pdf);
  });
}
