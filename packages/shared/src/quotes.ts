import { z } from "zod";

/** POST /v1/quotes — wizard answers in, verdict out. Shared by web forms,
 *  Fastify validation, and the MCP draft_notice tool. */
export const quoteRequestSchema = z.object({
  stateCode: z.string().length(2).toUpperCase(),
  noticeTypeSlug: z.string().min(1),
  amountCents: z.number().int().positive().max(50_000_00).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  firstParty: z.literal(true, {
    errorMap: () => ({ message: "NoticeFox only sends first-party notices (FDCPA)." }),
  }),
});
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export const quoteResponseSchema = z.object({
  noticeType: z.string(),
  state: z.string(),
  serviceMethod: z.string(),
  serviceMethodSlug: z.string(),
  weCanPerform: z.boolean(),
  minNoticeDays: z.number().int(),
  earliestActionDate: z.string().nullable(),
  statuteCite: z.string().nullable(),
  displayName: z.string().optional(),        // state-specific instrument name
  weSend: z.boolean().optional(),            // false = prepare-only (we generate + instructions)
  leaseCanModify: z.boolean().optional(),    // TX: lease may set a different period
  excludesWeekendsHolidays: z.boolean().optional(),
  cureRight: z.boolean().optional(),
  mailBufferDays: z.number().int().optional(),
  reviewed: z.boolean().optional(),
  multiStep: z.boolean().optional(),   // sequence: dual mailings / timed follow-up notice
  products: z.array(z.object({
    slug: z.string(), name: z.string(), priceCents: z.number().int(),
  })),
  disclaimer: z.string(),
});
export type QuoteResponse = z.infer<typeof quoteResponseSchema>;

export const DISCLAIMER =
  "NoticeFox is not a law firm and does not provide legal advice. " +
  "Documents are generated from templates using facts you provide.";
