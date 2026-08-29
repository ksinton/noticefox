import type { FastifyInstance } from "fastify";
import { quoteRequestSchema } from "@noticefox/shared";
import { buildQuote, QuoteError } from "../services/notice.js";
import { lettersSent } from "../services/stats.js";
import { lookups } from "../lookups/registry.js";

export async function publicRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/health", async () => ({
    ok: true,
    lookupVersion: lookups().version,
  }));

  app.get("/v1/stats", async () => ({ lettersSent: await lettersSent() }));

  app.post("/v1/quotes", async (req, reply) => {
    const parsed = quoteRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank", title: "Invalid request", status: 400,
        detail: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
    try {
      return buildQuote(parsed.data);
    } catch (e) {
      if (e instanceof QuoteError) {
        return reply.status(422).send({
          type: "about:blank", title: e.code, status: 422, detail: e.message,
        });
      }
      throw e;
    }
  });
}
