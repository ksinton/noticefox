"use client";
// Harassment / threats stop-contact letter wizard state. Same patterns as the
// other wizards: sessionStorage persistence + pushState-driven steps.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { QuoteResponse, StopPersonalRequest } from "@noticefox/shared";
import type { PartyDraft } from "./store";

export type SPStepId = "safety" | "recipient" | "contact" | "you" | "checks" | "preview";
export const SP_QUESTION_STEPS: SPStepId[] = ["safety", "recipient", "contact", "you", "checks"];
export const SP_SEQUENCE: SPStepId[] = [...SP_QUESTION_STEPS, "preview"];

type Relationship = StopPersonalRequest["relationship"];
type Channel = StopPersonalRequest["channels"][number];
type YesNo = "" | "yes" | "no";
const emptyParty: PartyDraft = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export interface StopPersonalWizardState {
  idx: number;
  partner: YesNo; threatened: YesNo; weapons: YesNo;
  recipient: PartyDraft;
  sender: PartyDraft;
  acpSubstitute: boolean;
  relationship: Relationship | "";
  channels: Channel[];
  includeNextSteps: boolean;
  noOrderAgainstMe: boolean; noStopLetterFromRecipient: boolean; addressNotTracked: boolean;
  misuseWarningRead: boolean; truthful: boolean;
  quote: QuoteResponse | null;
  quoteError: string | null;
  previewUrl: string | null;
  loading: boolean;
  set: (patch: Partial<StopPersonalWizardState>) => void;
  setRecipient: (patch: Partial<PartyDraft>) => void;
  setSender: (patch: Partial<PartyDraft>) => void;
  goto: (idx: number) => void;
  reset: () => void;
}

const initial = {
  idx: 0, partner: "" as YesNo, threatened: "" as YesNo, weapons: "" as YesNo,
  recipient: { ...emptyParty }, sender: { ...emptyParty }, acpSubstitute: false,
  relationship: "" as Relationship | "", channels: [] as Channel[], includeNextSteps: true,
  noOrderAgainstMe: false, noStopLetterFromRecipient: false, addressNotTracked: false, misuseWarningRead: false, truthful: false,
  quote: null, quoteError: null, previewUrl: null, loading: false,
};

export const useStopPersonalWizard = create<StopPersonalWizardState>()(persist((set) => ({
  ...initial,
  set: (patch) => set(patch),
  setRecipient: (patch) => set((s) => ({ recipient: { ...s.recipient, ...patch } })),
  setSender: (patch) => set((s) => ({ sender: { ...s.sender, ...patch } })),
  goto: (idx) => set({ idx: Math.max(0, Math.min(idx, SP_SEQUENCE.length - 1)) }),
  reset: () => set({ ...initial, recipient: { ...emptyParty }, sender: { ...emptyParty } }),
}), {
  name: "nf-stop-personal-wizard",
  storage: createJSONStorage(() =>
    typeof window === "undefined"
      ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      : window.sessionStorage
  ),
  partialize: (s) => {
    const { previewUrl, loading, quoteError, set, setRecipient, setSender, goto, reset, ...rest } = s;
    return rest;
  },
}));
