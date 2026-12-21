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
    // The consumer's stop letter to a debt collector is not a first-party business
    // notice, so it is quoted without the firstParty attestation. Every other type
    // still requires it.
    const slug = (req.body as { noticeTypeSlug?: string } | null)?.noticeTypeSlug ?? "";
    // Consumer-side letters (stop letter, pre-suit notices) are not first-party collection.
    const isConsumerStop = slug === "stop_contact_collector" || slug === "stop_contact_personal" || slug.startsWith("presuit_");
    const parsed = (isConsumerStop ? quoteRequestSchema.omit({ firstParty: true }) : quoteRequestSchema).safeParse(req.body);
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
