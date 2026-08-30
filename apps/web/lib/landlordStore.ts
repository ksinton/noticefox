"use client";
// Landlord wizard state — separate store from the invoice flow, same patterns:
// sessionStorage persistence + pushState-driven steps.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { QuoteResponse } from "@noticefox/shared";
import type { PartyDraft } from "./store";

export type LStepId =
  | "state" | "rent" | "property" | "extras" | "tenant" | "landlord" | "plan" | "preview";

export const LANDLORD_QUESTION_STEPS: LStepId[] = ["state", "rent", "property", "extras", "tenant", "landlord"];
export const LANDLORD_SEQUENCE: LStepId[] = [...LANDLORD_QUESTION_STEPS, "plan", "preview"];

const emptyParty: PartyDraft = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export interface LandlordWizardState {
  idx: number;
  stateCode: string;
  rentDollars: string;
  rentPeriod: string;
  propAddrLine1: string;
  propAddrLine2: string;
  propCity: string;
  propZip: string;
  propCounty: string;          // FL form includes county
  leaseNoticeDays: string;     // TX: lease-modified period ("" = statutory default)
  landlordPhone: string;       // CA required
  paymentHours: string;        // CA required
  tenant: PartyDraft;
  landlord: PartyDraft;
  stateInfo: QuoteResponse | null;   // fetched when a state is picked — powers the early warning
  donationCents: number;             // prepare-only states: optional pay-what-you-want
  featureRequest: string;            // prepare-only states: what should we build?
  feedbackEmail: string;
  quoteError: string | null;
  previewUrl: string | null;
  loading: boolean;
  set: (patch: Partial<LandlordWizardState>) => void;
  setTenant: (patch: Partial<PartyDraft>) => void;
  setLandlord: (patch: Partial<PartyDraft>) => void;
  goto: (idx: number) => void;
  reset: () => void;
}

const initial = {
  idx: 0, stateCode: "", rentDollars: "", rentPeriod: "",
  propAddrLine1: "", propAddrLine2: "", propCity: "", propZip: "", propCounty: "",
  leaseNoticeDays: "", landlordPhone: "", paymentHours: "",
  tenant: { ...emptyParty }, landlord: { ...emptyParty },
  stateInfo: null, donationCents: 0, featureRequest: "", feedbackEmail: "",
  quoteError: null, previewUrl: null, loading: false,
};

export const useLandlordWizard = create<LandlordWizardState>()(persist((set) => ({
  ...initial,
  set: (patch) => set(patch),
  setTenant: (patch) => set((s) => ({ tenant: { ...s.tenant, ...patch } })),
  setLandlord: (patch) => set((s) => ({ landlord: { ...s.landlord, ...patch } })),
  goto: (idx) => set({ idx: Math.max(0, Math.min(idx, LANDLORD_SEQUENCE.length - 1)) }),
  reset: () => set({ ...initial, tenant: { ...emptyParty }, landlord: { ...emptyParty } }),
}), {
  name: "nf-landlord-wizard",
  storage: createJSONStorage(() =>
    typeof window === "undefined"
      ? { getItem: () => null, setItem: () => {}, removeItem: () => {} }
      : window.sessionStorage
  ),
  partialize: (s) => {
    const { previewUrl, loading, quoteError, set, setTenant, setLandlord, goto, reset, ...rest } = s;
    return rest;
  },
}));

/** Which extra questions a state needs (drives the "extras" step). */
export function stateExtras(info: QuoteResponse | null): { leaseDays: boolean; caPayee: boolean; county: boolean } {
  return {
    leaseDays: !!info?.leaseCanModify,
    caPayee: false || (info ? /1161/.test(info.statuteCite ?? "") : false),
    county: info ? /83\.56/.test(info.statuteCite ?? "") : false,
  };
}
