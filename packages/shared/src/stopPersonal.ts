import { z } from "zod";
import { partySchema } from "./previews.js";

export const RELATIONSHIPS = [
  "current_or_former_partner", "family_or_household", "acquaintance_or_friend", "neighbor",
  "coworker_or_former_coworker", "former_client_or_customer", "stranger_or_other",
] as const;
export const CONTACT_CHANNELS = ["phone", "text", "email", "social_media", "in_person", "at_work", "through_others", "mail"] as const;

const yes = (message: string) => z.literal(true, { errorMap: () => ({ message }) });

/** Facts for the harassment / threats stop-contact letter. The letter body uses
 *  only the two names and the chosen contact channels: no free text, no money, no
 *  sender address. The sender's address is kept (encrypted) for our records only. */
export const stopPersonalRequestSchema = z.object({
  noticeTypeSlug: z.literal("stop_contact_personal"),
  /** The sender's state. */
  stateCode: z.string().length(2).toUpperCase(),
  recipient: partySchema,
  /** The sender's real name and home address (or their address-confidentiality
   *  program substitute address). Never printed on the letter. */
  sender: partySchema,
  senderAddressIsAcpSubstitute: z.boolean().default(false),
  relationship: z.enum(RELATIONSHIPS),
  channels: z.array(z.enum(CONTACT_CHANNELS)).min(1).max(CONTACT_CHANNELS.length),
  /** Include "If you contact me again, I intend to seek a protective order and to
   *  report the contact to law enforcement." The sender may leave it out. */
  includeNextSteps: z.boolean(),
  /** Safety screen answers. We inform; these never block the letter. */
  safety: z.object({ threatenedViolence: z.boolean(), weaponsAccess: z.boolean() }),
  /** Refusal checks (ARCHITECTURE.md §18.4) and the misuse warning. */
  attest: z.object({
    noOrderAgainstMe: yes("We can't send this letter if the recipient has a protective or restraining order against you"),
    noStopLetterFromRecipient: yes("We can't send this letter if the recipient has asked you, in writing, to stop contacting them"),
    addressNotTracked: yes("We can't send this letter to an address found by tracking or searching for the person"),
    misuseWarningRead: yes("Please confirm you have read the warning about misuse"),
    truthful: yes("Please confirm this request is genuine and the details are true"),
  }),
});
export type StopPersonalRequest = z.infer<typeof stopPersonalRequestSchema>;
