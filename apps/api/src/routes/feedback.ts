import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { exec } from "@noticefox/db";

const feedbackSchema = z.object({
  email: z.string().email().optional(),
  stateCode: z.string().length(2).toUpperCase().optional(),
  context: z.string().max(64).default(""),
  message: z.string().min(2).max(4000),
  donationIntentCents: z.number().int().min(0).max(100_000).optional(),
});

export async function feedbackRoutes(app: FastifyInstance): Promise<void> {
  app.post("/v1/feedback", {
    config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
  }, async (req, reply) => {
    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        type: "about:blank", title: "Invalid request", status: 400,
        detail: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
    }
    const f = parsed.data;
    await exec(
      "INSERT INTO feature_requests (email, state_code, context, message, donation_intent_cents) VALUES (?, ?, ?, ?, ?)",
      [f.email ?? null, f.stateCode ?? null, f.context, f.message, f.donationIntentCents ?? null],
    );
    return { ok: true };
  });
}
