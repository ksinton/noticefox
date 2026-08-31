import { z } from "zod";
import { previewRequestSchema } from "./previews.js";
import { payOrQuitRequestSchema } from "./landlord.js";

/** POST /v1/checkout — the wizard hands over the complete draft plus the
 *  product it picked. Prices are NEVER trusted from the client: the API
 *  re-derives amount from lu_products and the state rule. */
export const checkoutDraftSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("invoice"), facts: previewRequestSchema }),
  z.object({ kind: z.literal("landlord"), facts: payOrQuitRequestSchema }),
]);
export type CheckoutDraft = z.infer<typeof checkoutDraftSchema>;

export const checkoutRequestSchema = z.object({
  productSlug: z.string().min(1).max(64),
  draft: checkoutDraftSchema,
  /** Required for free products (we need somewhere to send the kit);
   *  optional otherwise — Stripe collects it at checkout. */
  email: z.string().email().optional(),
  /** Prepare-kit states: optional pay-what-you-want. */
  donationCents: z.number().int().min(0).max(100_000).optional(),
});
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export const CHECKOUT_STATUSES = ["pending", "paid", "fulfilling", "fulfilled", "failed", "expired"] as const;
export type CheckoutStatus = (typeof CHECKOUT_STATUSES)[number];

export const checkoutResponseSchema = z.object({
  ref: z.string(),
  /** Where to send the browser next. null when nothing to pay (free kit). */
  url: z.string().nullable(),
  status: z.enum(CHECKOUT_STATUSES),
  testMode: z.boolean(),
});
export type CheckoutResponse = z.infer<typeof checkoutResponseSchema>;

export const checkoutStatusSchema = z.object({
  ref: z.string(),
  status: z.enum(CHECKOUT_STATUSES),
  productSlug: z.string(),
  amountCents: z.number().int(),
  letterId: z.number().int().nullable(),
  testMode: z.boolean(),
  email: z.string().nullable(),
  /** Plain-language line for the success page. */
  message: z.string(),
});
export type CheckoutStatusResponse = z.infer<typeof checkoutStatusSchema>;
