import { z } from "zod";
import { partySchema } from "./previews.js";

/** Facts for the consumer's "stop contacting me" letter to a debt collector
 *  (FDCPA § 1692c(c)). This is the CONSUMER side of the FDCPA and has nothing to
 *  do with the first-party business demand flow: the sender is the person the
 *  collector is chasing, writing about their own account. */
export const stopCollectorRequestSchema = z.object({
  noticeTypeSlug: z.literal("stop_contact_collector"),
  /** The consumer's state (where they live). Governs the rule row. */
  stateCode: z.string().length(2).toUpperCase(),
  collector: partySchema,
  consumer: partySchema,
  /** Account or reference number the collector used, so they can match it.
   *  Optional: someone who has only had phone calls may not have one. */
  accountRef: z.string().trim().max(60).optional(),
  originalCreditor: z.string().max(120).optional(),
  /** The sender confirms the collector is contacting them about a debt claimed
   *  against them, and that they are writing for themselves. */
  ownAccount: z.literal(true, {
    errorMap: () => ({ message: "This letter is only for a debt a collector says you owe" }),
  }),
});
export type StopCollectorRequest = z.infer<typeof stopCollectorRequestSchema>;
