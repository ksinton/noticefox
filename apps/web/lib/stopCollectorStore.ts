"use client";
// Debt-collector stop letter wizard state. Same patterns as the other wizards:
// sessionStorage persistence + pushState-driven steps.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { QuoteResponse } from "@noticefox/shared";
import type { PartyDraft } from "./store";

export type SCStepId = "about" | "collector" | "account" | "you" | "preview";
export const SC_QUESTION_STEPS: SCStepId[] = ["about", "collector", "account", "you"];
export const SC_SEQUENCE: SCStepId[] = [...SC_QUESTION_STEPS, "preview"];

const emptyParty: PartyDraft = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export interface StopCollectorWizardState {
  idx: number;
  ownAccount: boolean;
  collector: PartyDraft;
  consumer: PartyDraft;
  accountRef: string;
  originalCreditor: string;
  quote: QuoteResponse | null;
  quoteError: string | null;
  previewUrl: string | null;
  loading: boolean;
  set: (patch: Partial<StopCollectorWizardState>) => void;
  setCollector: (patch: Partial<PartyDraft>) => void;
  setConsumer: (patch: Partial<PartyDraft>) => void;
  goto: (idx: number) => void;
  reset: () => void;
}

const initial = {
  idx: 0, ownAccount: false, collector: { ...emptyParty }, consumer: { ...emptyParty },
  accountRef: "", originalCreditor: "", quote: null, quoteError: null, previewUrl: null, loading: false,
};

export const useStopCollectorWizard = create<StopCollectorWizardState>()(persist((set) => ({
  ...initial,
  set: (patch) => set(patch),
  setCollector: (patch) => set((s) => ({ collector: { ...s.collector, ...patch } })),
  setConsumer: (patch) => set((s) => ({ consumer: { ...s.consumer, ...patch } })),
  goto: (idx) => set({ idx: Math.max(0, Math.min(idx, SC_SEQUENCE.length - 1)) }),
  reset: () => set({ ...initial, collector: { ...emptyParty }, consumer: { ...emptyParty } }),
}), {
  name: "nf-stop-collector-wizard",
  storage: createJSONStorage(() =>
    typeof window === "undefined"
      ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      : window.sessionStorage
  ),
  partialize: (s) => {
    const { previewUrl, loading, quoteError, set, setCollector, setConsumer, goto, reset, ...rest } = s;
    return rest;
  },
}));
