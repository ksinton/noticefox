"use client";
// Free protective-order kit (ARCHITECTURE.md §18.5). Safety choices:
// - Nothing is saved: plain React state, no sessionStorage, nothing kept on our side.
// - A "Leave this site" button replaces this page in history, so Back doesn't return here.
// - Which order fits is a lookup from the relationship chosen, never advice.
import { useEffect, useState } from "react";
import Link from "next/link";
import { US_STATES, RELATIONSHIPS, CONTACT_CHANNELS, PROTECTIVE_KIT_STATES, centsToUsd } from "@noticefox/shared";
import type { Incident, ProtectiveOrderInfo, ProtectiveKitRequest } from "@noticefox/shared";
import { getProtectiveOrders, postProtectiveKit } from "@/lib/api";

const REL_LABEL: Record<(typeof RELATIONSHIPS)[number], string> = {
  current_or_former_partner: "A current or former partner, spouse or date",
  family_or_household: "A family or household member",
  acquaintance_or_friend: "An acquaintance or former friend",
  neighbor: "A neighbor",
  coworker_or_former_coworker: "A coworker or former coworker",
  former_client_or_customer: "A former client or customer",
  stranger_or_other: "Someone else",
};
const CH_LABEL: Record<(typeof CONTACT_CHANNELS)[number], string> = {
  phone: "Phone call or voicemail", text: "Text or app message", email: "Email", social_media: "Social media",
  in_person: "In person", at_work: "At my workplace", through_others: "Through other people", mail: "Letter or package",
};

type Row = { date: string; time: string; channel: Incident["channel"] | ""; what: string; evidence: string };
const emptyRow = (): Row => ({ date: "", time: "", channel: "", what: "", evidence: "" });

function leaveSite() {
  window.location.replace("https://www.google.com/search?q=weather");
}

export default function ProtectiveKit() {
  const [stateCode, setStateCode] = useState("");
  const [relationship, setRelationship] = useState<(typeof RELATIONSHIPS)[number] | "">("");
  const [orders, setOrders] = useState<ProtectiveOrderInfo[] | null>(null);
  const [yourName, setYourName] = useState("");
  const [theirName, setTheirName] = useState("");
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [sentLetter, setSentLetter] = useState(false);
  const [letter, setLetter] = useState({ mailedOn: "", trackingNumber: "", deliveredOn: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    setOrders(null);
    if (!stateCode || !relationship) return;
    let live = true;
    getProtectiveOrders(stateCode, relationship).then((r) => { if (live) setOrders(r.orders); }).catch(() => { if (live) setOrders([]); });
    return () => { live = false; };
  }, [stateCode, relationship]);

  const supported = (PROTECTIVE_KIT_STATES as readonly string[]).includes(stateCode);
  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const filled = rows.filter((r) => r.date || r.what || r.channel);
  const rowsOk = filled.every((r) => r.date && r.channel && r.what.trim());

  async function download(e: React.FormEvent) {
    e.preventDefault();
    if (!relationship || !stateCode) return;
    setBusy(true); setError(null);
    const body: ProtectiveKitRequest = {
      stateCode, relationship,
      yourName: yourName.trim() || undefined,
      theirName: theirName.trim() || undefined,
      incidents: filled.map((r) => ({
        date: r.date, time: r.time.trim() || undefined, channel: r.channel as Incident["channel"],
        what: r.what.trim(), evidence: r.evidence.trim() || undefined,
      })),
      stopLetter: sentLetter && letter.mailedOn ? {
        mailedOn: letter.mailedOn,
        trackingNumber: letter.trackingNumber.trim() || undefined,
        deliveredOn: letter.deliveredOn || undefined,
      } : undefined,
    };
    try {
      const blob = await postProtectiveKit(body);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "protective-order-kit.pdf";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal";
  return (
    <main className="mx-auto max-w-2xl px-6 py-10" data-hydrated={hydrated ? "" : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-fox">Free</p>
          <h1 className="mt-1 text-3xl font-extrabold">Protective order kit</h1>
        </div>
        <button type="button" onClick={leaveSite} data-testid="leave-site"
          className="shrink-0 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white">Leave this site</button>
      </div>
      <p className="mt-3 text-slate-600">Find the court order that usually fits your situation, with links to the court’s own forms,
        and turn what has happened into a dated log you can attach to the forms or give to the police. Free. We don’t save
        anything you type here.</p>
      <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="hotline">
        <p className="font-semibold">If you are in danger right now, call 911.</p>
        <p className="mt-1">For free, confidential help, 24/7: National Domestic Violence Hotline,{" "}
          <a href="tel:18007997233" className="underline">1-800-799-7233</a>, or text START to 88788. An advocate can also help you
          fill in the court forms.</p>
      </div>

      <form onSubmit={download} className="mt-8 space-y-8">
        <section>
          <h2 className="text-xl font-bold">1. Your state and who it is</h2>
          <label className="mt-4 block text-sm font-semibold">State where you live
            <select required value={stateCode} onChange={(e) => setStateCode(e.target.value)} data-testid="kit-state" className={input}>
              <option value="">Choose your state</option>
              {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label className="mt-4 block text-sm font-semibold">The person is…
            <select required value={relationship} onChange={(e) => setRelationship(e.target.value as typeof relationship)}
              data-testid="kit-relationship" className={input}>
              <option value="">Choose one</option>
              {RELATIONSHIPS.map((r) => <option key={r} value={r}>{REL_LABEL[r]}</option>)}
            </select>
          </label>
          {stateCode && !supported && (
            <p className="mt-4 text-sm text-slate-700" data-testid="kit-unsupported">We have court details for California,
              Massachusetts and Texas so far. You can still make your log below; your local court’s self-help center or the
              hotline can tell you which order to ask for.</p>
          )}
          {orders && orders.length > 0 && (
            <div className="mt-5 space-y-3" data-testid="kit-orders">
              {orders.map((o) => (
                <div key={o.orderType} className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
                  <p className="font-bold">{o.displayName}{" "}
                    <span className="ml-1 rounded border border-slate-300 px-1.5 py-0.5 text-xs font-normal">
                      {o.match === "fits" ? "Usual order for this" : "May also apply"}</span></p>
                  <p className="mt-1 text-slate-600">{o.eligibility}</p>
                  <p className="mt-1">Cost: {o.feeNote ?? (o.filingFeeCents === 0 ? "No filing fee." : centsToUsd(o.filingFeeCents))}</p>
                  <p className="mt-1"><a href={o.formsUrl} target="_blank" rel="noopener noreferrer" className="text-fox underline">Court forms</a>
                    {" · "}<a href={o.infoUrl} target="_blank" rel="noopener noreferrer" className="text-fox underline">Court guide</a></p>
                </div>
              ))}
              <p className="text-xs text-slate-500">This list comes from the relationship you chose. It isn’t legal advice; the
                court’s self-help center can tell you which order to ask for.</p>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-xl font-bold">2. Names (optional)</h2>
          <p className="mt-1 text-sm text-slate-500">Printed on the log and the police statement. Leave blank to write them in by hand.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Your name
              <input value={yourName} onChange={(e) => setYourName(e.target.value)} maxLength={120} data-testid="kit-your-name" className={input} /></label>
            <label className="text-sm font-semibold">Their name
              <input value={theirName} onChange={(e) => setTheirName(e.target.value)} maxLength={120} data-testid="kit-their-name" className={input} /></label>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold">3. What has happened</h2>
          <p className="mt-1 text-sm text-slate-500">One row per contact, with the date. Write what was said or done, word for word
            if you can. You can leave this empty and fill in the printed log by hand.</p>
          <div className="mt-4 space-y-4">
            {rows.map((r, i) => (
              <div key={i} className="rounded-lg border border-slate-200 bg-white p-4" data-testid={`incident-${i}`}>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-semibold">Date
                    <input type="date" value={r.date} onChange={(e) => setRow(i, { date: e.target.value })} required={!!(r.what || r.channel)}
                      data-testid={`incident-date-${i}`} className={input} /></label>
                  <label className="text-sm font-semibold">Time (optional)
                    <input value={r.time} onChange={(e) => setRow(i, { time: e.target.value })} maxLength={20} placeholder="about 9 pm"
                      className={input} /></label>
                  <label className="text-sm font-semibold">How
                    <select value={r.channel} onChange={(e) => setRow(i, { channel: e.target.value as Row["channel"] })} required={!!(r.date || r.what)}
                      data-testid={`incident-channel-${i}`} className={input}>
                      <option value="">Choose</option>
                      {CONTACT_CHANNELS.map((c) => <option key={c} value={c}>{CH_LABEL[c]}</option>)}
                    </select></label>
                </div>
                <label className="mt-3 block text-sm font-semibold">What happened
                  <textarea value={r.what} onChange={(e) => setRow(i, { what: e.target.value })} maxLength={800} rows={3} required={!!(r.date || r.channel)}
                    data-testid={`incident-what-${i}`} className={input} /></label>
                <label className="mt-3 block text-sm font-semibold">Evidence you have (optional)
                  <input value={r.evidence} onChange={(e) => setRow(i, { evidence: e.target.value })} maxLength={200}
                    placeholder="Screenshot, voicemail, witness…" className={input} /></label>
                {rows.length > 1 && (
                  <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                    className="mt-2 text-sm text-slate-500 underline">Remove</button>
                )}
              </div>
            ))}
          </div>
          {rows.length < 60 && (
            <button type="button" onClick={() => setRows((rs) => [...rs, emptyRow()])} data-testid="add-incident"
              className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">+ Add another</button>
          )}
        </section>

        <section>
          <h2 className="text-xl font-bold">4. A stop-contact letter (optional)</h2>
          <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={sentLetter} onChange={(e) => setSentLetter(e.target.checked)} data-testid="kit-sent-letter"
              className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
            <span>I already sent them a written request to stop contacting me. Add it to the log as an exhibit.</span>
          </label>
          {sentLetter && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-semibold">Date mailed
                <input type="date" required value={letter.mailedOn} onChange={(e) => setLetter({ ...letter, mailedOn: e.target.value })}
                  data-testid="kit-letter-mailed" className={input} /></label>
              <label className="text-sm font-semibold">Tracking number
                <input value={letter.trackingNumber} onChange={(e) => setLetter({ ...letter, trackingNumber: e.target.value })} maxLength={40}
                  className={input} /></label>
              <label className="text-sm font-semibold">Date delivered
                <input type="date" value={letter.deliveredOn} onChange={(e) => setLetter({ ...letter, deliveredOn: e.target.value })}
                  className={input} /></label>
            </div>
          )}
          {!sentLetter && (
            <p className="mt-2 text-sm text-slate-500">Haven’t sent one? <Link href="/wizard/stop-harassment/" className="text-fox underline">We
              can mail one certified from our address</Link>. You don’t need a letter to ask for a court order.</p>
          )}
        </section>

        {error && <p className="text-sm text-red-600" data-testid="kit-error">{error}</p>}
        <button type="submit" disabled={busy || !stateCode || !relationship || !rowsOk} data-testid="kit-download"
          className="w-full rounded-lg bg-fox px-6 py-4 text-lg font-bold text-white disabled:opacity-40">
          {busy ? "Preparing your kit…" : "Download my kit (free PDF)"}
        </button>
        <p className="text-xs text-slate-500">NoticeFox is not a law firm and does not give legal advice. We don’t keep a copy of
          your kit or anything you typed. Save the PDF somewhere the other person can’t see it.</p>
      </form>
    </main>
  );
}
