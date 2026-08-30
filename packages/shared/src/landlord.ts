import { z } from "zod";
import { partySchema } from "./previews.js";

/** Facts for a pay-or-quit / rent-demand notice. Superset across states;
 *  per-state required fields are enforced by the template layer. */
export const payOrQuitRequestSchema = z.object({
  noticeTypeSlug: z.literal("late_rent"),
  stateCode: z.string().length(2).toUpperCase(),
  rentAmountCents: z.number().int().positive().max(100_000_00),  // base rent due (CA: base only)
  rentPeriod: z.string().min(3).max(120),           // e.g. "August 2026"
  propertyAddress: partySchema.pick({ addrLine1: true, addrLine2: true, city: true, stateCode: true, zip: true })
    .extend({ addrLine2: z.string().max(120).optional() }),
  propertyCounty: z.string().max(80).optional(),    // FL form includes county
  tenant: partySchema,                              // recipient (served at property, usually)
  landlord: partySchema,                            // sender
  landlordPhone: z.string().min(7).max(32).optional(),   // CA: required
  paymentHours: z.string().max(120).optional(),          // CA: e.g. "Mon–Fri 9am–5pm"
  leaseNoticeDays: z.number().int().min(1).max(60).optional(), // TX: lease-modified period
  servedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), // default: today
  firstParty: z.literal(true),
});
export type PayOrQuitRequest = z.infer<typeof payOrQuitRequestSchema>;
