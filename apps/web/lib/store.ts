"use client";
// Wizard state — the ONE justified Zustand store (architecture §4).
// Survives step navigation; feeds the quote call, and later the letter draft.
import { create } from "zustand";
import type { QuoteResponse } from "@noticefox/shared";

export interface WizardState {
  step: number;
  noticeTypeSlug: string;
  stateCode: string;
  amountDollars: string;      // raw input; converted to cents at submit
  description: string;
  dueDate: string;            // YYYY-MM-DD
  invoiceRef: string;
  firstPartyAttested: boolean;
  quote: QuoteResponse | null;
  quoteError: string | null;
  loading: boolean;
  set: (patch: Partial<WizardState>) => void;
  next: () => void;
  back: () => void;
  reset: () => void;
}

const initial = {
  step: 1,
  noticeTypeSlug: "demand_letter_invoice",
  stateCode: "",
  amountDollars: "",
  description: "",
  dueDate: "",
  invoiceRef: "",
  firstPartyAttested: false,
  quote: null,
  quoteError: null,
  loading: false,
};

export const useWizard = create<WizardState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  next: () => set((s) => ({ step: Math.min(s.step + 1, 6) })),
  back: () => set((s) => ({ step: Math.max(s.step - 1, 1), quote: null, quoteError: null })),
  reset: () => set(initial),
}));

export function amountToCents(dollars: string): number | null {
  const n = Number(dollars.replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}
