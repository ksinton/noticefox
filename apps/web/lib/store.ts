"use client";
// Wizard state — the ONE justified Zustand store (architecture §4).
// Steps are a named sequence per flow; browser Back/Forward is wired to the
// store via history.pushState/popstate in the wizard component.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { QuoteResponse, EscalationIntent, Party } from "@noticefox/shared";

export type StepId =
  | "state" | "amount" | "timeline" | "escalation" | "confirm"
  | "plan" | "recipient" | "sender" | "preview";

/** Question steps shown in the progress bar (plan/preview render full-panel). */
export const INVOICE_STEPS: StepId[] = ["state", "amount", "timeline", "escalation", "confirm"];
export const FULL_SEQUENCE: StepId[] = [...INVOICE_STEPS, "plan", "recipient", "sender", "preview"];

export interface PartyDraft {
  name: string; addrLine1: string; addrLine2: string;
  city: string; stateCode: string; zip: string;
}
const emptyParty: PartyDraft = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export interface WizardState {
  flow: "invoice" | "landlord";
  idx: number;                       // position in FULL_SEQUENCE
  noticeTypeSlug: string;
  stateCode: string;
  amountDollars: string;
  description: string;
  dueDate: string;
  invoiceRef: string;
  escalationIntent: EscalationIntent;
  escalationAttested: boolean;
  productSlug: string;
  firstPartyAttested: boolean;
  recipient: PartyDraft;
  sender: PartyDraft;
  quote: QuoteResponse | null;
  quoteError: string | null;
  previewUrl: string | null;         // blob: URL of rendered PDF
  loading: boolean;
  set: (patch: Partial<WizardState>) => void;
  setRecipient: (patch: Partial<PartyDraft>) => void;
  setSender: (patch: Partial<PartyDraft>) => void;
  goto: (idx: number) => void;
  reset: () => void;
}

const initial = {
  flow: "invoice" as const,
  idx: 0,
  noticeTypeSlug: "demand_letter_invoice",
  stateCode: "",
  amountDollars: "",
  description: "",
  dueDate: "",
  invoiceRef: "",
  escalationIntent: "none" as EscalationIntent,
  escalationAttested: false,
  productSlug: "letter_evidence",
  firstPartyAttested: false,
  recipient: { ...emptyParty },
  sender: { ...emptyParty },
  quote: null,
  quoteError: null,
  previewUrl: null,
  loading: false,
};

export const useWizard = create<WizardState>()(persist((set) => ({
  ...initial,
  set: (patch) => set(patch),
  setRecipient: (patch) => set((s) => ({ recipient: { ...s.recipient, ...patch } })),
  setSender: (patch) => set((s) => ({ sender: { ...s.sender, ...patch } })),
  goto: (idx) => set({ idx: Math.max(0, Math.min(idx, FULL_SEQUENCE.length - 1)) }),
  reset: () => set({ ...initial, recipient: { ...emptyParty }, sender: { ...emptyParty } }),
}), {
  name: "nf-wizard",
  storage: createJSONStorage(() =>
    typeof window === "undefined"
      ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      : window.sessionStorage
  ),
  // blob URLs and transient flags don't survive reloads — don't persist them
  partialize: (s) => {
    const { previewUrl, loading, quoteError, set, setRecipient, setSender, goto, reset, ...rest } = s;
    return rest;
  },
}));

export function amountToCents(dollars: string): number | null {
  const n = Number(dollars.replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

export function partyComplete(p: PartyDraft): boolean {
  return p.name.trim().length >= 2 && p.addrLine1.trim().length >= 3 &&
    p.city.trim().length >= 2 && p.stateCode.length === 2 && /^\d{5}(-\d{4})?$/.test(p.zip);
}
