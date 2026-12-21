import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { protectiveKitRequestSchema, RELATIONSHIPS } from "@noticefox/shared";
import { findProtectiveOrders, renderProtectiveKitHtml } from "../services/protectiveKit.js";
import { renderHtmlToPdf } from "../services/preview.js";

// Free protective-order kit (ARCHITECTURE.md §18.5). Stateless: answers in, PDF out.
// Nothing about the customer or the other person is written to the database or logs.
const lookupQuery = z.object({ state: z.string().length(2).toUpperCase(), relationship: z.enum(RELATIONSHIPS) });

export async function protectiveKitRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/protective-orders", async (req, reply) => {
    const q = lookupQuery.safeParse(req.query);
    if (!q.success) return reply.status(400).send({ type: "about:blank", title: "Invalid request", status: 400, detail: "state and relationship are required" });
    return { orders: await findProtectiveOrders(q.data.state, q.data.relationship) };
  });

  app.post("/v1/protective-kit", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },  // Chromium time costs us
    logLevel: "warn",                                             // keep request bodies out of the logs
  }, async (req, reply) => {
    const parsed = protectiveKitRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank", title: "Invalid request", status: 400,
        detail: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
    const orders = await findProtectiveOrders(parsed.data.stateCode, parsed.data.relationship);
    const pdf = await renderHtmlToPdf(renderProtectiveKitHtml(parsed.data, orders));
    return reply.header("content-type", "application/pdf")
      .header("content-disposition", 'attachment; filename="protective-order-kit.pdf"')
      .header("cache-control", "no-store").send(pdf);
  });
}
