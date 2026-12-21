"use client";
import { useState } from "react";
import { US_STATES } from "@noticefox/shared";
import { postAttorneyWaitlist } from "@/lib/api";

export const ATTORNEY_MATTERS = {
  copyright: "Copyright or takedown",
  trademark: "Trademark",
  defamation: "Defamation",
  noncompete: "Non-compete or confidentiality",
  in_court: "Something already in court",
  other: "Something else",
} as const;

export default function AttorneyWaitlist() {
  const [email, setEmail] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [matter, setMatter] = useState<keyof typeof ATTORNEY_MATTERS | "">("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!matter) return;
    setBusy(true); setError(null);
    try {
      await postAttorneyWaitlist({ email: email.trim(), stateCode, matter });
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return <p className="mt-5 rounded-lg bg-emerald-50 p-4 text-sm font-semibold text-emerald-900" data-testid="waitlist-done">
      You’re on the list. We’ll email you when lawyer letters are ready in your state.</p>;
  }
  const input = "mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal";
  return (
    <form onSubmit={submit} className="mt-5 space-y-4" data-testid="waitlist-form">
      <label className="block text-sm font-semibold">Email
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254}
          data-testid="waitlist-email" className={input} /></label>
      <label className="block text-sm font-semibold">Your state
        <select required value={stateCode} onChange={(e) => setStateCode(e.target.value)} data-testid="waitlist-state" className={input}>
          <option value="">Choose your state</option>
          {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select></label>
      <label className="block text-sm font-semibold">What kind of letter
        <select required value={matter} onChange={(e) => setMatter(e.target.value as typeof matter)} data-testid="waitlist-matter" className={input}>
          <option value="">Choose one</option>
          {Object.entries(ATTORNEY_MATTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></label>
      <p className="text-xs text-slate-500">Please don’t send details of your situation here. We don’t read cases or give advice.</p>
      {error && <p className="text-sm text-red-600" data-testid="waitlist-error">{error}</p>}
      <button type="submit" disabled={busy} data-testid="waitlist-submit"
        className="w-full rounded-lg bg-fox px-6 py-3 font-bold text-white disabled:opacity-40">{busy ? "Adding you…" : "Join the waitlist"}</button>
    </form>
  );
}
