import { z } from "zod";
import { RELATIONSHIPS, CONTACT_CHANNELS } from "./stopPersonal.js";

/** States with researched protective-order rows (lu_protective_orders). */
export const PROTECTIVE_KIT_STATES = ["CA", "MA", "TX"] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-20");

/** One entry in the customer's incident log. Printed as a dated chronology;
 *  never stored by us. */
export const incidentSchema = z.object({
  date: isoDate,
  time: z.string().max(20).optional(),
  channel: z.enum(CONTACT_CHANNELS),
  what: z.string().trim().min(1, "Describe what happened").max(800),
  evidence: z.string().trim().max(200).optional(),
});
export type Incident = z.infer<typeof incidentSchema>;

/** Free protective-order kit (ARCHITECTURE.md §18.5). Prepare-only: we build a PDF
 *  from these answers and keep none of them. */
export const protectiveKitRequestSchema = z.object({
  stateCode: z.string().length(2).toUpperCase(),
  relationship: z.enum(RELATIONSHIPS),
  yourName: z.string().trim().max(120).optional(),
  theirName: z.string().trim().max(120).optional(),
  incidents: z.array(incidentSchema).max(60),
  /** A stop-contact letter they already sent (through us or not), as an exhibit. */
  stopLetter: z.object({
    mailedOn: isoDate,
    trackingNumber: z.string().trim().max(40).optional(),
    deliveredOn: isoDate.optional(),
  }).optional(),
});
export type ProtectiveKitRequest = z.infer<typeof protectiveKitRequestSchema>;

/** One court order that may fit, as shown in the kit page and PDF. */
export interface ProtectiveOrderInfo {
  orderType: string;
  displayName: string;
  /** "fits": the usual order for this relationship; "also": may also apply. */
  match: "fits" | "also";
  eligibility: string;
  filingFeeCents: number;
  feeNote: string | null;
  forms: string;
  formsUrl: string;
  infoUrl: string;
  whereToFile: string;
  whoServes: string;
  helpNote: string | null;
  statuteCite: string;
  priorNoticeCounts: boolean;
  reviewed: boolean;
}
