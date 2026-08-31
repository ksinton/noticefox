import type { FastifyInstance } from "fastify";
import { checkoutRequestSchema, centsToUsd } from "@noticefox/shared";
import { query, queryOne, type RowDataPacket } from "@noticefox/db";
import { createCheckout, markPaid, fulfill, checkoutStatus, CheckoutError, PAYMENT_PROVIDER, CHECKOUT, type CheckoutRow } from "../services/fulfillment.js";
import { realProviders } from "../providers/index.js";
import { lookups } from "../lookups/registry.js";

const problem = (title: string, status: number, detail: string) => ({ type: "about:blank", title, status, detail });

export async function checkoutRoutes(app: FastifyInstance, opts: { appOrigin: string; allowTestModeCookie: boolean }): Promise<void> {
  // 1. Wizard -> checkout session (-> Stripe / mock pay page / straight to fulfilment for free kits)
  app.post("/v1/checkout", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (req, reply) => {
    const parsed = checkoutRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send(problem("Invalid request", 400,
        parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
    }
    try {
      return await createCheckout(parsed.data, req);
    } catch (e) {
      if (e instanceof CheckoutError) return reply.status(e.status).send(problem(e.code, e.status, e.message));
      throw e;
    }
  });

  // 2. Success page polls this until fulfilled/failed
  app.get<{ Params: { ref: string } }>("/v1/checkout/:ref/status", async (req, reply) => {
    const s = await checkoutStatus(req.params.ref);
    if (!s) return reply.status(404).send(problem("not_found", 404, "Unknown checkout"));
    return reply.header("cache-control", "no-store").send(s);
  });

  // 3. Stripe webhook — raw body for signature verification (scoped parser)
  await app.register(async (scope) => {
    scope.addContentTypeParser("application/json", { parseAs: "string" }, (_req, body, done) => done(null, body));
    scope.post("/v1/webhooks/stripe", { config: { rateLimit: false } }, async (req, reply) => {
      const payments = realProviders().payments;
      if (payments.name !== "stripe") return reply.status(503).send(problem("stripe_disabled", 503, "PAYMENTS_PROVIDER is not stripe"));
      let ev;
      try {
        ev = await payments.parseWebhook(req.body as string, req.headers["stripe-signature"] as string | undefined);
      } catch (e) {
        req.log.warn({ err: e }, "stripe webhook rejected");
        return reply.status(400).send(problem("bad_signature", 400, (e as Error).message));
      }
      if (!ev) return { received: true, ignored: true };
      const transitioned = await markPaid(ev.ref, ev);
      if (transitioned) void fulfill(ev.ref);   // respond fast; Stripe retries on non-2xx
      return { received: true, transitioned };
    });
  });

  // 4. Mock checkout page (only sessions created with the mock provider can reach it)
  app.get<{ Params: { ref: string } }>("/v1/mock/checkout/:ref", async (req, reply) => {
    const row = await queryOne<CheckoutRow>("SELECT * FROM checkout_sessions WHERE ref = ?", [req.params.ref]);
    if (!row || row.payment_provider_id !== PAYMENT_PROVIDER.mock) return reply.status(404).send(problem("not_found", 404, "No mock checkout for this ref"));
    const product = lookups().productById.get(row.product_id);
    const already = row.status_id !== CHECKOUT.pending;
    return reply.type("text/html").send(`<!doctype html><html><head><meta charset="utf-8"><title>NoticeFox — Test checkout</title>
<style>body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;background:#f1f5f9;color:#1a2247;display:grid;place-items:center;min-height:100vh;margin:0}
.card{background:#fff;border-radius:14px;padding:32px;max-width:420px;width:92%;box-shadow:0 10px 30px rgba(26,34,71,.08)}
.tag{display:inline-block;background:#fef3c7;color:#92400e;font-weight:700;font-size:12px;padding:4px 8px;border-radius:6px;letter-spacing:.08em}
h1{font-size:22px;margin:12px 0 4px}p{color:#475569;font-size:14px}.amt{font-size:32px;font-weight:800;margin:16px 0}
button{width:100%;border:0;border-radius:10px;padding:14px;font-size:16px;font-weight:700;cursor:pointer}
.pay{background:#3F51B5;color:#fff}.cancel{background:#fff;color:#1a2247;border:1px solid #cbd5e1;margin-top:10px}</style></head>
<body><div class="card"><span class="tag">TEST MODE — NO REAL CHARGE</span>
<h1>${product?.name ?? "NoticeFox"}</h1><p>Order ${row.ref}${row.email ? ` · ${row.email}` : ""}</p>
<div class="amt">${centsToUsd(row.amount_cents)}</div>
${already ? `<p><b>This checkout was already completed.</b></p><form method="get" action="${opts.appOrigin}/checkout/success"><input type="hidden" name="ref" value="${row.ref}"><button class="pay">Continue</button></form>` : `
<form method="post" action="/v1/mock/checkout/${encodeURIComponent(row.ref)}/pay">
  <label style="font-size:13px;color:#475569">Email for the receipt<br><input name="email" type="email" required value="${row.email ?? ""}" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;margin:6px 0 14px;font-size:15px"></label>
  <button class="pay" id="mock-pay">Pay ${centsToUsd(row.amount_cents)} (simulated)</button>
</form>
<form method="post" action="/v1/mock/checkout/${encodeURIComponent(row.ref)}/cancel"><button class="cancel" id="mock-cancel">Cancel</button></form>`}
<p style="font-size:12px;margin-top:18px">In production this page is Stripe Checkout. Here it just records the payment in the database and continues the real fulfilment flow with mock mail + email.</p>
</div></body></html>`);
  });

  app.post<{ Params: { ref: string }; Body: { email?: string } }>("/v1/mock/checkout/:ref/pay", async (req, reply) => {
    const row = await queryOne<CheckoutRow>("SELECT * FROM checkout_sessions WHERE ref = ?", [req.params.ref]);
    if (!row || row.payment_provider_id !== PAYMENT_PROVIDER.mock) return reply.status(404).send(problem("not_found", 404, "No mock checkout for this ref"));
    const email = typeof req.body?.email === "string" && req.body.email.includes("@") ? req.body.email.trim() : row.email;
    const transitioned = await markPaid(row.ref, {
      providerSessionRef: `mock_cs_${row.ref}`, providerPaymentRef: `mock_pi_${row.ref}`, email, amountCents: row.amount_cents,
    });
    if (transitioned) void fulfill(row.ref);
    return reply.redirect(`${opts.appOrigin}/checkout/success?ref=${encodeURIComponent(row.ref)}`, 303);
  });

  app.post<{ Params: { ref: string } }>("/v1/mock/checkout/:ref/cancel", async (req, reply) => {
    return reply.redirect(`${opts.appOrigin}/checkout/cancel?ref=${encodeURIComponent(req.params.ref)}`, 303);
  });

  // 5. Test-mode cookie helper for Cypress / manual testing. Only mounted when
  //    ALLOW_TEST_MODE_COOKIE=true (never in production).
  if (opts.allowTestModeCookie) {
    app.get<{ Querystring: { on?: string } }>("/v1/test-mode", async (req, reply) => {
      const on = req.query.on !== "0" && req.query.on !== "false";
      reply.setCookie("nf_test_mode", on ? "1" : "", { path: "/", httpOnly: false, sameSite: "lax", maxAge: on ? 86400 : 0 });
      return { testMode: on, note: "Requests carrying nf_test_mode=1 now use mock payments, mail and email." };
    });
    // What the mock email provider "sent" — Cypress asserts on this.
    app.get<{ Querystring: { to?: string; limit?: string } }>("/v1/mock/outbox", async (req) => {
      const limit = Math.min(Number(req.query.limit ?? 20) || 20, 100);
      const rows = req.query.to
        ? await query<RowDataPacket & { id: number; to_email: string; subject: string; created_at: Date }>(
            "SELECT id, to_email, subject, created_at FROM mock_outbox WHERE to_email = ? ORDER BY id DESC LIMIT ?", [req.query.to, limit])
        : await query<RowDataPacket & { id: number; to_email: string; subject: string; created_at: Date }>(
            "SELECT id, to_email, subject, created_at FROM mock_outbox ORDER BY id DESC LIMIT ?", [limit]);
      return { emails: rows };
    });
    app.get<{ Params: { id: string } }>("/v1/mock/outbox/:id", async (req, reply) => {
      const row = await queryOne<RowDataPacket & { html: string }>("SELECT html FROM mock_outbox WHERE id = ?", [Number(req.params.id)]);
      if (!row) return reply.status(404).send(problem("not_found", 404, "No such mock email"));
      return reply.type("text/html").send(row.html);
    });
  }
}
