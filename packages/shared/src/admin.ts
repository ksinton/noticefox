import { z } from "zod";
import { partySchema } from "./previews.js";

/** Notice Fox's own mailing address, used as the return address on harassment
 *  letters so the sender's address is never revealed. Edited in admin Settings. */
export const returnAddressSchema = partySchema;
export type ReturnAddress = z.infer<typeof returnAddressSchema>;

export const adminMagicLinkRequestSchema = z.object({ email: z.string().email() });
export const adminVerifyRequestSchema = z.object({ token: z.string().min(20).max(200) });
export const adminCodeRequestSchema = z.object({
  challenge: z.string().min(20).max(200),
  code: z.string().regex(/^\s*\d{6}\s*$/, "Enter the 6-digit code from your authenticator app"),
});

/** Every admin change carries a reason (written to admin_audit). */
export const returnAddressUpdateSchema = z.object({
  address: returnAddressSchema,
  reason: z.string().min(3).max(500),
});
