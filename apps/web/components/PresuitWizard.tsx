"use client";
// Statutory pre-suit notices: California CLRA, Massachusetts 93A, Texas DTPA.
// The customer picks the law from a fixed list; we never choose it for them.
// Browser Back = previous step via history.pushState/popstate, like the other wizards.
import { useEffect, useCallback, useState } from "react";
import Link from "next/link";
import { US_STATES, centsToUsd, PRESUIT_TYPES, PRESUIT_STATE } from "@noticefox/shared";
import type { PresuitRequest, PresuitType } from "@noticefox/shared";
import { postPresuitQuote, postPresuitPreview, postCheckout } from "@/lib/api";
import { amountToCents, partyComplete, type PartyDraft } from "@/lib/store";
import { usePresuitWizard, PS_QUESTION_STEPS, PS_SEQUENCE, LAWS } from "@/lib/presuitStore";
import PreviewModal from "@/components/PreviewModal";
import LegalAcknowledgment from "@/components/LegalAcknowledgment";

const STEP_LABELS: Record<string, string> = { law: "Law", business: "Business", facts: "What happened", ask: "Your ask", you: "You" };

/** "" -> undefined, "0" -> 0, "12.50" -> 1250; invalid -> null. */
function optCents(d: string): number | undefined | null {
  if (!d.trim()) return undefined;
  if (/^\s*\$?0+(\.0+)?\s*$/.test(d)) return 0;
  return amountToCents(d);
}

export default function PresuitWizard() {
  const w = usePresuitWizard();
  const step = PS_SEQUENCE[w.idx]!;

  useEffect(() => {
    const h = history.state?.nfPSIdx;
    if (typeof h === "number") usePresuitWizard.getState().goto(h);
    else history.replaceState({ ...(history.state ?? {}), nfPSIdx: usePresuitWizard.getState().idx }, "");
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.nfPSIdx;
      if (typeof idx === "number") usePresuitWizard.getState().goto(idx);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  const advance = useCallback((toIdx: number) => {
    history.pushState({ ...(history.state ?? {}), nfPSIdx: toIdx }, "");
    usePresuitWizard.getState().goto(toIdx);
  }, []);
  const next = () => advance(w.idx + 1);
  const back = () => history.back();

  const law = w.law || null;
  const amounts = {
    amount: optCents(w.amountDollars), economic: optCents(w.economicDollars),
    anguish: optCents(w.mentalAnguishDollars), expenses: optCents(w.expensesDollars),
  };
  const askValid = !!law && w.remedy.trim().length >= 5 &&
    Object.values(amounts).every((v) => v !== null) &&
    (law !== "presuit_ma_93a" || amounts.amount !== undefined) &&
    (law !== "presuit_tx_dtpa" || amounts.economic !== undefined);
  const stepValid: Record<string, boolean> = {
    law: !!law,
    business: partyComplete(w.business) && (law !== "presuit_ca_clra" || (w.business.stateCode === "CA" && w.caAddressConfirmed)),
    facts: /^\d{4}-\d{2}-\d{2}$/.test(w.transactionDate) && w.whatHappened.trim().length >= 20 && w.injury.trim().length >= 10,
    ask: askValid,
    you: partyComplete(w.consumer) && w.factsAttested,
  };

  function buildFacts(): PresuitRequest | null {
    if (!law || !Object.values(stepValid).every(Boolean)) return null;
    const n = (v: number | undefined | null) => (v === null ? undefined : v);
    return {
      noticeTypeSlug: law,
      stateCode: PRESUIT_STATE[law],
      business: toParty(w.business),
      consumer: toParty(w.consumer),
      transactionDate: w.transactionDate,
      whatHappened: w.whatHappened.trim(),
      injury: w.injury.trim(),
      remedy: w.remedy.trim(),
      ...(n(amounts.amount) !== undefined ? { amountCents: n(amounts.amount) } : {}),
      ...(law === "presuit_tx_dtpa" ? {
        economicDamagesCents: n(amounts.economic) ?? 0,
        mentalAnguishCents: n(amounts.anguish) ?? 0,
        expensesCents: n(amounts.expenses) ?? 0,
      } : {}),
      ...(law === "presuit_ca_clra" ? { caAddressConfirmed: w.caAddressConfirmed } : {}),
      factsAttested: true,
    };
  }

  async function getPreview() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const quote = await postPresuitQuote(facts.stateCode, facts.noticeTypeSlug);
      const blob = await postPresuitPreview(facts);
      if (w.previewUrl) URL.revokeObjectURL(w.previewUrl);
      w.set({ quote, previewUrl: URL.createObjectURL(blob), loading: false });
      advance(PS_SEQUENCE.indexOf("preview"));
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  async function checkout() {
    const facts = buildFacts();
    const product = w.quote?.products[0];
    if (!facts || !product) return;
    w.set({ loading: true, quoteError: null });
    try {
      const res = await postCheckout({ productSlug: product.slug, draft: { kind: "presuit", facts }, uplAcknowledged: true });
      if (res.url) { window.location.assign(res.url); return; }
      window.location.assign(`/checkout/success?ref=${encodeURIComponent(res.ref)}`);
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  useEffect(() => {
    if (step === "preview" && !w.previewUrl && !w.loading) void getPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const questionIdx = PS_QUESTION_STEPS.indexOf(step as (typeof PS_QUESTION_STEPS)[number]);
  const clickableThrough = (() => {
    let n = 0;
    for (const s of PS_QUESTION_STEPS) { if (stepValid[s]) n++; else break; }
    return n;
  })();

  return (
    <main className="mx-auto max-w-2xl px-6 py-14" data-hydrated={hydrated ? "1" : undefined}>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Notice before you sue</p>
      <h1 className="mt-2 text-3xl font-extrabold">Give the notice the law requires.</h1>

      <ol className="mt-6 flex gap-2">
        {PS_QUESTION_STEPS.map((s, i) => {
          const current = i === questionIdx;
          const clickable = i <= clickableThrough && !current;
          return (
            <li key={s} className="flex-1">
              <button onClick={() => clickable && advance(i)} disabled={!clickable}
                className={`w-full rounded-full py-1 text-center text-xs font-semibold ${
                  current ? "bg-fox-light text-fox-dark"
                  : !clickable ? "bg-slate-200 text-slate-400"
                  : stepValid[s] ? "bg-fox text-white hover:bg-fox-dark cursor-pointer"
                  : "bg-slate-300 text-slate-600 hover:bg-fox-light cursor-pointer"}`}>
                {STEP_LABELS[s]}
              </button>
            </li>
          );
        })}
      </ol>

      <div id="wizard-panel" className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        {step === "law" && <StepLaw next={next} />}
        {step === "business" && <StepParty kind="business" next={next} back={back} valid={stepValid.business!} />}
        {step === "facts" && <StepFacts next={next} back={back} valid={stepValid.facts!} />}
        {step === "ask" && <StepAsk next={next} back={back} valid={stepValid.ask!} />}
        {step === "you" && <StepParty kind="consumer" next={getPreview} back={back} valid={stepValid.you!} />}
        {step === "preview" && <Preview back={back} onCheckout={checkout} />}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Need a different letter? <Link href="/stop-contact/" className="underline hover:text-fox">See all letters</Link>
      </p>
      <p className="mt-6 text-xs text-slate-400">NoticeFox is not a law firm and does not provide legal advice.</p>
    </main>
  );
}

function validatePanel(): boolean {
  const panel = document.getElementById("wizard-panel");
  if (!panel) return true;
  const fields = panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea");
  for (const f of fields) {
    if (!f.checkValidity()) { f.reportValidity(); return false; }
  }
  return true;
}

function toParty(p: PartyDraft) {
  return {
    name: p.name.trim(), addrLine1: p.addrLine1.trim(),
    ...(p.addrLine2.trim() ? { addrLine2: p.addrLine2.trim() } : {}),
    city: p.city.trim(), stateCode: p.stateCode, zip: p.zip.trim(),
  };
}

function Nav({ canNext, onNext, onBack, nextLabel = "Continue" }: {
  canNext: boolean; onNext: () => void; onBack?: () => void; nextLabel?: string;
}) {
  const loading = usePresuitWizard((s) => s.loading);
  return (
    <div className="mt-8 flex justify-between">
      {onBack ? (
        <button onClick={onBack} className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Back</button>
      ) : <span />}
      <button onClick={() => { if (validatePanel()) onNext(); }} disabled={!canNext || loading} data-testid="next"
        className="rounded-lg bg-fox px-6 py-2.5 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {loading ? "Working…" : nextLabel}
      </button>
    </div>
  );
}

function StepLaw({ next }: { next: () => void }) {
  const w = usePresuitWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">Which state’s law is your notice under?</h2>
      <p className="mt-1 text-sm text-slate-500">
        Pick the law yourself. We can’t tell you which one applies to your situation; if you’re not sure, a consumer
        attorney or your state’s consumer protection office can.
      </p>
      <div className="mt-5 space-y-3">
        {PRESUIT_TYPES.map((t: PresuitType) => (
          <label key={t} className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${w.law === t ? "border-fox bg-fox-light/30" : "border-slate-200"}`}>
            <input type="radio" name="law" checked={w.law === t} onChange={() => w.set({ law: t })}
              data-testid={`law-${t}`} className="mt-1 accent-fox" />
            <span>
              <span className="block font-semibold">{LAWS[t].title}</span>
              <span className="block text-sm text-slate-600">{LAWS[t].blurb}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">Other states: not offered yet.</p>
      <Nav canNext={!!w.law} onNext={next} />
    </div>
  );
}

function StepFacts({ next, back, valid }: { next: () => void; back: () => void; valid: boolean }) {
  const w = usePresuitWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">What happened?</h2>
      <p className="mt-1 text-sm text-slate-500">
        Describe the facts in your own words: what the business said or did, and when. Stick to what happened rather
        than labels like “scam” or “fraud”.
      </p>
      <div className="mt-5 space-y-4">
        <label className="block text-sm font-semibold">Date you dealt with the business
          <span className="mt-0.5 block text-xs font-normal text-slate-500">
            For example the day you bought something in a store or online, visited their location, signed up for a service, or
            called them. If it went on over time, use the most important date and give the others below.
            {w.law === "presuit_ma_93a"
              ? " Massachusetts’ law doesn’t require that you bought anything."
              : w.law
                ? ` ${w.law === "presuit_ca_clra" ? "California’s" : "Texas’s"} law protects people who bought, leased or tried to buy or lease goods or services, so it may not cover a dealing with no purchase in mind.`
                : ""}
          </span>
          <input type="date" required value={w.transactionDate} onChange={(e) => w.set({ transactionDate: e.target.value })}
            data-testid="transaction-date" className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">What the business did
          <textarea required minLength={20} maxLength={3000} rows={6} value={w.whatHappened}
            onChange={(e) => w.set({ whatHappened: e.target.value })} data-testid="what-happened"
            placeholder="For example: On March 3 I bought a used car that the salesperson said had never been in an accident. The vehicle history report I got on March 20 shows…"
            className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">How it affected you
          <textarea required minLength={10} maxLength={2000} rows={4} value={w.injury}
            onChange={(e) => w.set({ injury: e.target.value })} data-testid="injury"
            placeholder="For example: I paid $2,400 more than the car is worth and have paid $650 for repairs."
            className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" />
        </label>
      </div>
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext={valid} onNext={next} onBack={back} />
    </div>
  );
}

function StepAsk({ next, back, valid }: { next: () => void; back: () => void; valid: boolean }) {
  const w = usePresuitWizard();
  const money = (label: string, value: string, key: "amountDollars" | "economicDollars" | "mentalAnguishDollars" | "expensesDollars", required = false, testid?: string) => (
    <label className="block text-sm font-semibold">{label}
      <input inputMode="decimal" required={required} placeholder={required ? "$0.00" : "$0.00 (optional)"} value={value}
        onChange={(e) => w.set({ [key]: e.target.value } as Partial<typeof w>)} data-testid={testid}
        className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" />
    </label>
  );
  return (
    <div>
      <h2 className="text-xl font-bold">What do you want them to do?</h2>
      <p className="mt-1 text-sm text-slate-500">
        {w.law === "presuit_ca_clra" && "California’s notice must demand that the business correct, repair, replace or otherwise fix the problem. Say how."}
        {w.law === "presuit_ma_93a" && "A Chapter 93A demand must state the relief you want, including the amount of money."}
        {w.law === "presuit_tx_dtpa" && "The Texas notice must state your economic damages, any damages for mental anguish, and your expenses including attorneys’ fees. Enter 0 for any that don’t apply."}
      </p>
      <div className="mt-5 space-y-4">
        <label className="block text-sm font-semibold">What you’re asking for
          <textarea required minLength={5} maxLength={1500} rows={3} value={w.remedy}
            onChange={(e) => w.set({ remedy: e.target.value })} data-testid="remedy"
            placeholder="For example: refund the $2,400 difference and pay for the $650 of repairs"
            className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" />
        </label>
        {w.law === "presuit_ca_clra" && money("Amount of money, if any", w.amountDollars, "amountDollars")}
        {w.law === "presuit_ma_93a" && money("Amount of money you seek", w.amountDollars, "amountDollars", true, "amount")}
        {w.law === "presuit_tx_dtpa" && (<>
          {money("Economic damages", w.economicDollars, "economicDollars", true, "economic")}
          {money("Damages for mental anguish", w.mentalAnguishDollars, "mentalAnguishDollars")}
          {money("Expenses, including attorneys’ fees", w.expensesDollars, "expensesDollars")}
        </>)}
      </div>
      <Nav canNext={valid} onNext={next} onBack={back} />
    </div>
  );
}

function StepParty({ kind, next, back, valid }: { kind: "business" | "consumer"; next: () => void; back: () => void; valid: boolean }) {
  const w = usePresuitWizard();
  const p = kind === "business" ? w.business : w.consumer;
  const set = kind === "business" ? w.setBusiness : w.setConsumer;
  return (
    <div>
      <h2 className="text-xl font-bold">{kind === "business" ? "The business" : "Your details"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {kind === "business"
          ? (w.law === "presuit_ca_clra"
            ? "California requires the notice to go to the place where the transaction happened, or to the business’s main office in California."
            : "Use the business’s mailing address, ideally its main office.")
          : "Your name and address go at the top of the notice."}
      </p>
      <div className="mt-5 space-y-3" data-testid={`party-${kind}`}>
        <input placeholder={kind === "business" ? "Business name" : "Your full name"} required minLength={2}
          value={p.name} onChange={(e) => set({ name: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Street address" required minLength={3} value={p.addrLine1}
          onChange={(e) => set({ addrLine1: e.target.value })} className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Apt, suite, unit (optional)" value={p.addrLine2}
          onChange={(e) => set({ addrLine2: e.target.value })} className="w-full rounded-lg border border-slate-300 p-3" />
        <div className="flex gap-3">
          <input placeholder="City" required minLength={2} value={p.city} onChange={(e) => set({ city: e.target.value })}
            className="w-1/2 rounded-lg border border-slate-300 p-3" />
          <select required value={p.stateCode} onChange={(e) => set({ stateCode: e.target.value })}
            className="w-1/4 rounded-lg border border-slate-300 p-3">
            <option value="">State</option>
            {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.code}</option>)}
          </select>
          <input placeholder="ZIP" required pattern="\d{5}(-\d{4})?" inputMode="numeric" title="Enter a 5-digit ZIP code (or ZIP+4)"
            value={p.zip} onChange={(e) => set({ zip: e.target.value })} className="w-1/4 rounded-lg border border-slate-300 p-3" />
        </div>
      </div>
      {kind === "business" && w.law === "presuit_ca_clra" && (
        <>
          {w.business.stateCode && w.business.stateCode !== "CA" && (
            <p className="mt-3 text-sm text-red-600">This notice must go to a California address.</p>
          )}
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={w.caAddressConfirmed} onChange={(e) => w.set({ caAddressConfirmed: e.target.checked })}
              data-testid="ca-address" className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
            <span>This is where the transaction happened, or the business’s main place of business in California.</span>
          </label>
        </>
      )}
      {kind === "consumer" && (
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" checked={w.factsAttested} onChange={(e) => w.set({ factsAttested: e.target.checked })}
            data-testid="facts-attested" className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
          <span>The facts in this notice are true, they are my own, and I’m sending it for myself.</span>
        </label>
      )}
      {w.quoteError && kind === "consumer" && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext={valid} onNext={next} onBack={back} nextLabel={kind === "consumer" ? "Preview my notice — free" : "Continue"} />
    </div>
  );
}

function Preview({ back, onCheckout }: { back: () => void; onCheckout: () => void }) {
  const w = usePresuitWizard();
  const product = w.quote?.products[0];
  const [ack, setAck] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { if (w.previewUrl) setZoomed(true); }, [w.previewUrl]);
  const days = w.law ? LAWS[w.law].days : 30;
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Preview</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s your notice.</h2>
      <p className="mt-1 text-sm text-slate-500">
        We mail it certified, keep the proof, and email you when the {days}-day waiting period should be over.
      </p>
      {w.previewUrl && (
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <iframe src={w.previewUrl} title="Letter preview" tabIndex={-1} className="pointer-events-none h-[380px] w-full bg-slate-100" />
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
            <a href={w.previewUrl} download="noticefox-presuit-notice.pdf" data-testid="preview-download-inline"
              className="text-sm font-semibold text-fox hover:underline">Download PDF</a>
            <button type="button" onClick={() => setZoomed(true)} data-testid="preview-expand"
              className="text-sm font-semibold text-fox hover:underline">View full size</button>
          </div>
        </div>
      )}
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <LegalAcknowledgment checked={ack} onChange={setAck} />
      <button onClick={onCheckout} disabled={!ack || w.loading || !product} data-testid="checkout"
        className="mt-6 w-full rounded-lg bg-fox py-3 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {w.loading ? "Taking you to checkout…" : `Send it certified — ${product ? centsToUsd(product.priceCents) : ""}`}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">Includes the evidence pack and the deadline reminder. Nothing is mailed until payment clears.</p>
      <button onClick={back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">Edit my answers</button>
      <PreviewModal open={zoomed} url={w.previewUrl} onClose={() => setZoomed(false)} title="Your pre-suit notice" filename="noticefox-presuit-notice.pdf" />
    </div>
  );
}
