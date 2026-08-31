// Payments provider: Stripe (real) or mock (our own checkout page marks paid).
import Stripe from "stripe";
import { withTx } from "../services/txlog.js";

export interface CheckoutRequest {
  ref: string;                   // our checkout_sessions.ref
  productName: string;
  amountCents: number;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
}
export interface CheckoutResult { url: string; providerSessionRef: string }
export interface PaidEvent { ref: string; providerSessionRef: string; providerPaymentRef: string | null; email: string | null; amountCents: number }

export interface PaymentsProvider {
  readonly name: "stripe" | "mock";
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  /** Parse + verify a webhook; returns a PaidEvent for completed checkouts, else null. */
  parseWebhook(rawBody: string, signature: string | undefined): Promise<PaidEvent | null>;
  refund(providerPaymentRef: string, amountCents: number, idempotencyKey: string): Promise<{ id: string }>;
}

export class StripePaymentsProvider implements PaymentsProvider {
  readonly name = "stripe" as const;
  private stripe: Stripe;
  constructor(secretKey: string, private webhookSecret: string) {
    this.stripe = new Stripe(secretKey);
  }
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    return withTx("payment.checkout", { provider: "stripe", ref: req.ref, amountCents: req.amountCents }, async () => {
      const s = await this.stripe.checkout.sessions.create({
        mode: "payment",
        client_reference_id: req.ref,
        customer_email: req.customerEmail,
        line_items: [{
          quantity: 1,
          price_data: { currency: "usd", unit_amount: req.amountCents, product_data: { name: req.productName } },
        }],
        success_url: req.successUrl,
        cancel_url: req.cancelUrl,
        metadata: { nf_ref: req.ref },
      }, { idempotencyKey: `checkout_${req.ref}` });
      return { url: s.url!, providerSessionRef: s.id };
    });
  }
  async parseWebhook(rawBody: string, signature: string | undefined): Promise<PaidEvent | null> {
    if (!signature) throw new Error("missing stripe-signature");
    const event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    if (event.type !== "checkout.session.completed") return null;
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== "paid") return null;
    return {
      ref: s.client_reference_id ?? (s.metadata?.nf_ref as string),
      providerSessionRef: s.id,
      providerPaymentRef: typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id ?? null,
      email: s.customer_details?.email ?? s.customer_email ?? null,
      amountCents: s.amount_total ?? 0,
    };
  }
  refund(providerPaymentRef: string, amountCents: number, idempotencyKey: string): Promise<{ id: string }> {
    return withTx("payment.refund", { provider: "stripe", providerPaymentRef, amountCents }, async () => {
      const r = await this.stripe.refunds.create({ payment_intent: providerPaymentRef, amount: amountCents }, { idempotencyKey });
      return { id: r.id };
    });
  }
}

/** Mock: checkout URL points at OUR /v1/mock/checkout/:ref page, which marks
 *  the session paid and redirects to successUrl — the redirect flow is real. */
export class MockPaymentsProvider implements PaymentsProvider {
  readonly name = "mock" as const;
  constructor(private apiOrigin: string) {}
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    return withTx("payment.checkout", { provider: "mock", ref: req.ref, amountCents: req.amountCents }, async () => ({
      url: `${this.apiOrigin}/v1/mock/checkout/${encodeURIComponent(req.ref)}`,
      providerSessionRef: `mock_cs_${req.ref}`,
    }));
  }
  async parseWebhook(): Promise<PaidEvent | null> { return null; }  // mock pays inline, no webhook
  refund(providerPaymentRef: string, amountCents: number): Promise<{ id: string }> {
    return withTx("payment.refund", { provider: "mock", providerPaymentRef, amountCents }, async () => ({ id: `mock_re_${Date.now()}` }));
  }
}
