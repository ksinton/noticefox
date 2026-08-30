import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { confirmStillUnpaid, cancelSequence } from "../services/jobs.js";

const confirmSchema = z.object({
  token: z.string().min(16).max(128),
  stillUnpaid: z.boolean(),
});

export async function confirmationRoutes(app: FastifyInstance): Promise<void> {
  // Public endpoint hit from the email's two buttons. Idempotent both ways.
  app.post("/v1/sequence-confirmations", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
  }, async (req, reply) => {
    const parsed = confirmSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank", title: "Invalid request", status: 400,
        detail: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
    const ok = parsed.data.stillUnpaid
      ? await confirmStillUnpaid(parsed.data.token)
      : await cancelSequence(parsed.data.token);
    if (!ok) {
      return reply.status(409).send({
        type: "about:blank", title: "not_actionable", status: 409,
        detail: "This confirmation link is no longer valid — the step may already be resolved.",
      });
    }
    return { ok: true, action: parsed.data.stillUnpaid ? "final_notice_authorized" : "sequence_stopped" };
  });
}
