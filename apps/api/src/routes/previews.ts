import type { FastifyInstance } from "fastify";
import { previewRequestSchema } from "@noticefox/shared";
import { renderPreviewPdf } from "../services/preview.js";
import { lookups } from "../lookups/registry.js";

export async function previewRoutes(app: FastifyInstance): Promise<void> {
  app.post("/v1/previews", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },  // Chromium time costs us
  }, async (req, reply) => {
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
