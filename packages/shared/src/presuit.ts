import { z } from "zod";
import { partySchema } from "./previews.js";

/** The three statutory pre-suit notices we offer at launch. The customer picks one
 *  from this fixed list (by the state the transaction happened in); we never pick
 *  the law for them. */
export const PRESUIT_TYPES = ["presuit_ca_clra", "presuit_ma_93a", "presuit_tx_dtpa"] as const;
export type PresuitType = (typeof PRESUIT_TYPES)[number];

export const PRESUIT_STATE: Record<PresuitType, string> = {
  presuit_ca_clra: "CA", presuit_ma_93a: "MA", presuit_tx_dtpa: "TX",
};

const money = z.number().int().min(0).max(10_000_000_00);

export const presuitRequestSchema = z.object({
  noticeTypeSlug: z.enum(PRESUIT_TYPES),
  /** Always the state of the chosen law (CA, MA or TX). */
  stateCode: z.string().length(2).toUpperCase(),
  business: partySchema,
  consumer: partySchema,
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** What the business did, in the sender's own words. */
  whatHappened: z.string().min(20).max(3000),
  /** The harm it caused. */
  injury: z.string().min(10).max(2000),
  /** What the sender wants done (repair, replace, refund, other). */
  remedy: z.string().min(5).max(1500),
  /** Total money relief demanded (MA: "relief demanded"; CA: optional). */
  amountCents: money.optional(),
  /** Texas DTPA: the three amounts § 17.505(a) asks for. */
  economicDamagesCents: money.optional(),
  mentalAnguishCents: money.optional(),
  expensesCents: money.optional(),
  /** CA: the sender confirms the address is where the transaction happened or the
   *  business's principal place of business in California. */
  caAddressConfirmed: z.boolean().optional(),
  /** The sender confirms the facts are true and their own. */
  factsAttested: z.literal(true, {
    errorMap: () => ({ message: "Please confirm the facts in this notice are true and your own" }),
  }),
}).superRefine((v, ctx) => {
  if (v.stateCode !== PRESUIT_STATE[v.noticeTypeSlug]) {
    ctx.addIssue({ code: "custom", path: ["stateCode"], message: "State does not match the notice chosen" });
  }
  if (v.noticeTypeSlug === "presuit_ca_clra") {
    if (v.business.stateCode !== "CA") ctx.addIssue({ code: "custom", path: ["business", "stateCode"], message: "California law requires a California address for the business" });
    if (v.caAddressConfirmed !== true) ctx.addIssue({ code: "custom", path: ["caAddressConfirmed"], message: "Please confirm this is where the transaction happened or the business's main California office" });
  }
  if (v.noticeTypeSlug === "presuit_ma_93a" && v.amountCents === undefined) {
    ctx.addIssue({ code: "custom", path: ["amountCents"], message: "Chapter 93A demands state the relief you want, including any amount of money" });
  }
  if (v.noticeTypeSlug === "presuit_tx_dtpa" && v.economicDamagesCents === undefined) {
    ctx.addIssue({ code: "custom", path: ["economicDamagesCents"], message: "The Texas notice must state your economic damages (enter 0 if none)" });
  }
});
export type PresuitRequest = z.infer<typeof presuitRequestSchema>;
