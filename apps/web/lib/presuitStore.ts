"use client";
// Pre-suit notice wizard state (CA CLRA, MA 93A, TX DTPA). Same patterns as the
// other wizards: sessionStorage persistence + pushState-driven steps.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { QuoteResponse, PresuitType } from "@noticefox/shared";
import type { PartyDraft } from "./store";

export type PSStepId = "law" | "business" | "facts" | "ask" | "you" | "preview";
export const PS_QUESTION_STEPS: PSStepId[] = ["law", "business", "facts", "ask", "you"];
export const PS_SEQUENCE: PSStepId[] = [...PS_QUESTION_STEPS, "preview"];

const emptyParty: PartyDraft = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export interface PresuitWizardState {
  idx: number;
  law: PresuitType | "";
  business: PartyDraft;
  consumer: PartyDraft;
  caAddressConfirmed: boolean;
  transactionDate: string;
  whatHappened: string;
  injury: string;
  remedy: string;
  amountDollars: string;
  economicDollars: string;
  mentalAnguishDollars: string;
  expensesDollars: string;
  factsAttested: boolean;
  quote: QuoteResponse | null;
  quoteError: string | null;
  previewUrl: string | null;
  loading: boolean;
  set: (patch: Partial<PresuitWizardState>) => void;
  setBusiness: (patch: Partial<PartyDraft>) => void;
  setConsumer: (patch: Partial<PartyDraft>) => void;
  goto: (idx: number) => void;
  reset: () => void;
}

const initial = {
  idx: 0, law: "" as const, business: { ...emptyParty }, consumer: { ...emptyParty }, caAddressConfirmed: false,
  transactionDate: "", whatHappened: "", injury: "", remedy: "",
  amountDollars: "", economicDollars: "", mentalAnguishDollars: "", expensesDollars: "", factsAttested: false,
  quote: null, quoteError: null, previewUrl: null, loading: false,
};

export const usePresuitWizard = create<PresuitWizardState>()(persist((set) => ({
  ...initial,
  set: (patch) => set(patch),
  setBusiness: (patch) => set((s) => ({ business: { ...s.business, ...patch } })),
  setConsumer: (patch) => set((s) => ({ consumer: { ...s.consumer, ...patch } })),
  goto: (idx) => set({ idx: Math.max(0, Math.min(idx, PS_SEQUENCE.length - 1)) }),
  reset: () => set({ ...initial, business: { ...emptyParty }, consumer: { ...emptyParty } }),
}), {
  name: "nf-presuit-wizard",
  storage: createJSONStorage(() =>
    typeof window === "undefined"
      ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      : window.sessionStorage
  ),
  partialize: (s) => {
    const { previewUrl, loading, quoteError, set, setBusiness, setConsumer, goto, reset, ...rest } = s;
    return rest;
  },
}));

/** Plain-language facts about each law, shown on the first step. Facts, not advice. */
export const LAWS: Record<PresuitType, { state: string; title: string; days: number; blurb: string }> = {
  presuit_ca_clra: {
    state: "CA", title: "California — Consumers Legal Remedies Act", days: 30,
    blurb: "Before suing for damages under the CLRA, a consumer must give the business 30 days' written notice by certified or registered mail, sent to where the transaction happened or to the business's main office in California.",
  },
  presuit_ma_93a: {
    state: "MA", title: "Massachusetts — Chapter 93A", days: 30,
    blurb: "Before suing under Chapter 93A, a consumer must send a written demand for relief at least 30 days ahead, describing the unfair or deceptive act and the injury.",
  },
  presuit_tx_dtpa: {
    state: "TX", title: "Texas — Deceptive Trade Practices Act", days: 60,
    blurb: "Before suing for damages under the DTPA, a consumer must give the business written notice at least 60 days ahead, with the specific complaint and the amounts claimed.",
  },
};
