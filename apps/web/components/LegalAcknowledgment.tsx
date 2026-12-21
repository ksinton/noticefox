"use client";
// Required on every order (docs/ARCHITECTURE.md §18.2). The checkout button stays
// disabled until this is ticked; the API also refuses an order without it.
import { UPL_ACK_TEXT } from "@noticefox/shared";

export default function LegalAcknowledgment({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        data-testid="upl-ack" className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
      <span>{UPL_ACK_TEXT}</span>
    </label>
  );
}
