"use client";
// AD17 Settings: the return address printed on harassment letters, so the
// sender's own address is never revealed (ARCHITECTURE.md §18.4). Every change
// needs a reason, is audited, and emails the owner.
import { useEffect, useState } from "react";
import { US_STATES, type ReturnAddress } from "@noticefox/shared";
import { adminApi } from "@/lib/api";

const empty: ReturnAddress = { name: "", addrLine1: "", addrLine2: "", city: "", stateCode: "", zip: "" };

export default function Settings() {
  const [addr, setAddr] = useState<ReturnAddress>(empty);
  const [saved, setSaved] = useState<ReturnAddress | null>(null);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "saving" | "signed_out">("loading");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    adminApi.getReturnAddress()
      .then((r) => { if (r.address) { setAddr({ ...empty, ...r.address }); setSaved(r.address); } setState("ready"); })
      .catch((e) => setState((e as { status?: number }).status === 401 ? "signed_out" : "ready"));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("saving"); setMsg(null);
    const clean: ReturnAddress = {
      name: addr.name.trim(), addrLine1: addr.addrLine1.trim(),
      ...(addr.addrLine2?.trim() ? { addrLine2: addr.addrLine2.trim() } : {}),
      city: addr.city.trim(), stateCode: addr.stateCode, zip: addr.zip.trim(),
    };
    try {
      const r = await adminApi.setReturnAddress(clean, reason.trim());
      setSaved(r.address); setReason(""); setMsg({ ok: true, text: "Saved. The owner has been emailed about the change." });
    } catch (x) { setMsg({ ok: false, text: (x as Error).message }); }
    setState("ready");
  }

  if (state === "signed_out") {
    return <main className="p-10"><p>Please <a href="/" className="text-fox-light underline">sign in</a>.</p></main>;
  }
  const set = (p: Partial<ReturnAddress>) => setAddr((a) => ({ ...a, ...p }));
  const field = "w-full rounded-lg border border-white/20 bg-white/10 p-3 text-white placeholder:text-white/40";
  return (
    <main className="mx-auto max-w-xl p-10">
      <a href="/" className="text-sm text-fox-light underline">← Admin home</a>
      <h1 className="mt-4 text-2xl font-bold">Return address</h1>
      <p className="mt-2 text-sm text-white/70">
        Printed as the sender address on harassment and threats letters, so the customer’s own address is never shown.
        Returned mail comes here. Harassment letters can’t be mailed until this is set.
      </p>
      {saved === null && state === "ready" && <p className="mt-3 text-sm text-amber-300" data-testid="not-set">Not set yet.</p>}
      <form onSubmit={save} className="mt-6 space-y-3" data-testid="return-address-form">
        <input placeholder="Name (e.g. Notice Fox)" required minLength={2} value={addr.name} onChange={(e) => set({ name: e.target.value })} className={field} />
        <input placeholder="Street address" required minLength={3} value={addr.addrLine1} onChange={(e) => set({ addrLine1: e.target.value })} className={field} />
        <input placeholder="Unit, suite (optional)" value={addr.addrLine2 ?? ""} onChange={(e) => set({ addrLine2: e.target.value })} className={field} />
        <div className="flex gap-3">
          <input placeholder="City" required minLength={2} value={addr.city} onChange={(e) => set({ city: e.target.value })} className={`${field} w-1/2`} />
          <select required value={addr.stateCode} onChange={(e) => set({ stateCode: e.target.value })} className={`${field} w-1/4`}>
            <option value="">State</option>
            {US_STATES.map((s) => <option key={s.code} value={s.code} className="text-black">{s.code}</option>)}
          </select>
          <input placeholder="ZIP" required pattern="\d{5}(-\d{4})?" value={addr.zip} onChange={(e) => set({ zip: e.target.value })} className={`${field} w-1/4`} />
        </div>
        <input placeholder="Reason for the change (kept in the audit log)" required minLength={3} value={reason}
          onChange={(e) => setReason(e.target.value)} className={field} data-testid="reason" />
        <button disabled={state !== "ready"} className="w-full rounded-lg bg-fox py-3 font-semibold hover:bg-fox-light hover:text-fox-dark disabled:opacity-50">
          {state === "saving" ? "Saving…" : "Save return address"}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? "text-green-300" : "text-red-300"}`} data-testid="save-msg">{msg.text}</p>}
      </form>
    </main>
  );
}
