import { z } from "zod";

/** Escalation intents the sender may attest to. Language is only included
 *  when `attested` is true — we never generate threats the user doesn't
 *  actually intend (UDAP / Rosenthal-safe). */
export const ESCALATION_INTENTS = ["none", "small_claims", "collection_referral", "both"] as const;
export type EscalationIntent = (typeof ESCALATION_INTENTS)[number];

export const partySchema = z.object({
  name: z.string().min(2).max(120),
  addrLine1: z.string().min(3).max(120),
  addrLine2: z.string().max(120).optional(),
  city: z.string().min(2).max(80),
  stateCode: z.string().length(2).toUpperCase(),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
});
export type Party = z.infer<typeof partySchema>;

export const previewRequestSchema = z.object({
  noticeTypeSlug: z.string().min(1),
  stateCode: z.string().length(2).toUpperCase(),   // recipient's state (governs rules)
  amountCents: z.number().int().positive().max(50_000_00),
  description: z.string().min(3).max(500),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  invoiceRef: z.string().max(60).optional(),
  sender: partySchema,
  recipient: partySchema,
  escalation: z.object({
    intent: z.enum(ESCALATION_INTENTS),
    attested: z.boolean(),
  }),
  firstParty: z.literal(true),
});
export type PreviewRequest = z.infer<typeof previewRequestSchema>;
