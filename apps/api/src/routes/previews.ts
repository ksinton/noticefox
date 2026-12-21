import type { FastifyInstance } from "fastify";
import { previewRequestSchema, payOrQuitRequestSchema, stopCollectorRequestSchema, presuitRequestSchema, stopPersonalRequestSchema } from "@noticefox/shared";
import { renderPreviewPdf, renderHtmlToPdf } from "../services/preview.js";
import { lookups } from "../lookups/registry.js";
import { resolveRule } from "../services/rules.js";
import { renderStopCollectorHtml } from "../services/stopCollectorTemplate.js";
import { screenText } from "../services/contentScreen.js";
import { renderPresuitHtml } from "../services/presuitTemplate.js";
import { renderStopPersonalHtml } from "../services/stopPersonalTemplate.js";

export async function previewRoutes(app: FastifyInstance): Promise<void> {
  app.post("/v1/previews", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },  // Chromium time costs us
  }, async (req, reply) => {
    // Landlord pay-or-quit notices take a different fact set.
    const bodyObj = req.body as { noticeTypeSlug?: string } | null;
    if (bodyObj?.noticeTypeSlug === "stop_contact_personal") {
      const sp = stopPersonalRequestSchema.safeParse(req.body);
      if (!sp.success) {
        return reply.status(400).send({
          type: "about:blank", title: "Invalid request", status: 400,
          detail: sp.error.issues.map((i) => i.message).join("; "),
        });
      }
      const screen = screenText("stop_personal", { recipient: sp.data.recipient.name, sender: sp.data.sender.name });
      if (!screen.ok) return reply.status(422).send({ type: "about:blank", title: "content_blocked", status: 422, detail: screen.reason });
      const resolved = resolveRule(sp.data.stateCode, "stop_contact_personal");
      if (!resolved) return reply.status(422).send({ type: "about:blank", title: "no_rule", status: 422, detail: `No rule for ${sp.data.stateCode}` });
      const pdf = await renderHtmlToPdf(renderStopPersonalHtml(sp.data, resolved.cfg));
      return reply.header("content-type", "application/pdf")
        .header("content-disposition", 'inline; filename="noticefox-preview.pdf"')
        .header("cache-control", "no-store").send(pdf);
    }
    if (bodyObj?.noticeTypeSlug?.startsWith("presuit_")) {
      const pp = presuitRequestSchema.safeParse(req.body);
      if (!pp.success) {
        return reply.status(400).send({
          type: "about:blank", title: "Invalid request", status: 400,
          detail: pp.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
      }
      const screen = screenText("presuit", { whatHappened: pp.data.whatHappened, injury: pp.data.injury, remedy: pp.data.remedy });
      if (!screen.ok) {
        return reply.status(422).send({ type: "about:blank", title: "content_blocked", status: 422, detail: screen.reason });
      }
      const resolved = resolveRule(pp.data.stateCode, pp.data.noticeTypeSlug);
      if (!resolved || resolved.waitDays === null) {
        return reply.status(422).send({ type: "about:blank", title: "no_rule", status: 422, detail: `No rule for ${pp.data.noticeTypeSlug}` });
      }
      const pdf = await renderHtmlToPdf(renderPresuitHtml(pp.data, { reviewed: resolved.cfg.reviewed, waitDays: resolved.waitDays }));
      return reply.header("content-type", "application/pdf")
        .header("content-disposition", 'inline; filename="noticefox-preview.pdf"')
        .header("cache-control", "no-store").send(pdf);
    }
    if (bodyObj?.noticeTypeSlug === "stop_contact_collector") {
      const sp = stopCollectorRequestSchema.safeParse(req.body);
      if (!sp.success) {
        return reply.status(400).send({
          type: "about:blank", title: "Invalid request", status: 400,
          detail: sp.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
      }
      const screen = screenText("stop_collector", { accountRef: sp.data.accountRef, originalCreditor: sp.data.originalCreditor });
      if (!screen.ok) {
        return reply.status(422).send({ type: "about:blank", title: "content_blocked", status: 422, detail: screen.reason });
      }
      const resolved = resolveRule(sp.data.stateCode, "stop_contact_collector");
      if (!resolved) {
        return reply.status(422).send({ type: "about:blank", title: "no_rule", status: 422, detail: `No rule for ${sp.data.stateCode}` });
      }
      const pdf = await renderHtmlToPdf(renderStopCollectorHtml(sp.data, resolved.cfg));
      return reply.header("content-type", "application/pdf")
        .header("content-disposition", 'inline; filename="noticefox-preview.pdf"')
        .header("cache-control", "no-store").send(pdf);
    }
    if (bodyObj?.noticeTypeSlug === "late_rent") {
      const lp = payOrQuitRequestSchema.safeParse(req.body);
      if (!lp.success) {
        return reply.status(400).send({
          type: "about:blank", title: "Invalid request", status: 400,
          detail: lp.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        });
      }
      try {
        const resolved = resolveRule(lp.data.stateCode, "late_rent");
        if (!resolved) {
          return reply.status(422).send({
            type: "about:blank", title: "no_rule", status: 422,
            detail: `No landlord-notice rule for ${lp.data.stateCode}`,
          });
        }
        const { renderPayOrQuitHtml } = await import("../services/landlordTemplate.js");
        const ruleCfg = resolved.cfg;
        const pdf = await renderHtmlToPdf(renderPayOrQuitHtml(lp.data, ruleCfg, { watermark: false }));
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
