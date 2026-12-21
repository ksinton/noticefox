"use client";
// Debt-collector stop letter (FDCPA § 1692c(c)), consumer side. Kept apart from
// the business demand-letter flow on purpose: different sender, different law.
// Browser Back = previous step via history.pushState/popstate, like the other wizards.
import { useEffect, useCallback, useState } from "react";
import Link from "next/link";
import { US_STATES, centsToUsd } from "@noticefox/shared";
import type { StopCollectorRequest } from "@noticefox/shared";
import { postStopCollectorQuote, postStopCollectorPreview, postCheckout } from "@/lib/api";
import { partyComplete, type PartyDraft } from "@/lib/store";
import { useStopCollectorWizard, SC_QUESTION_STEPS, SC_SEQUENCE } from "@/lib/stopCollectorStore";
import PreviewModal from "@/components/PreviewModal";
import LegalAcknowledgment from "@/components/LegalAcknowledgment";

const STEP_LABELS: Record<string, string> = {
  about: "About", collector: "Collector", account: "Account", you: "You",
};

export default function CollectorStopWizard() {
  const w = useStopCollectorWizard();
  const step = SC_SEQUENCE[w.idx]!;

  useEffect(() => {
    const h = history.state?.nfSCIdx;
    if (typeof h === "number") useStopCollectorWizard.getState().goto(h);
    else history.replaceState({ ...(history.state ?? {}), nfSCIdx: useStopCollectorWizard.getState().idx }, "");
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.nfSCIdx;
      if (typeof idx === "number") useStopCollectorWizard.getState().goto(idx);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  const advance = useCallback((toIdx: number) => {
    history.pushState({ ...(history.state ?? {}), nfSCIdx: toIdx }, "");
    useStopCollectorWizard.getState().goto(toIdx);
  }, []);
  const next = () => advance(w.idx + 1);
  const back = () => history.back();

  function buildFacts(): StopCollectorRequest | null {
    if (!w.ownAccount || !partyComplete(w.collector) || !partyComplete(w.consumer)) return null;
    return {
      noticeTypeSlug: "stop_contact_collector",
      stateCode: w.consumer.stateCode,
      collector: toParty(w.collector),
      consumer: toParty(w.consumer),
      accountRef: w.accountRef.trim() || undefined,
      ...(w.originalCreditor.trim() ? { originalCreditor: w.originalCreditor.trim() } : {}),
      ownAccount: true,
    };
  }

  // "You" -> preview: price for the consumer's state, then the PDF.
  async function getPreview() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const quote = await postStopCollectorQuote(facts.stateCode);
      const blob = await postStopCollectorPreview(facts);
      if (w.previewUrl) URL.revokeObjectURL(w.previewUrl);
      w.set({ quote, previewUrl: URL.createObjectURL(blob), loading: false });
      advance(SC_SEQUENCE.indexOf("preview"));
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
      const res = await postCheckout({ productSlug: product.slug, draft: { kind: "stop_collector", facts }, uplAcknowledged: true });
      if (res.url) { window.location.assign(res.url); return; }
      window.location.assign(`/checkout/success?ref=${encodeURIComponent(res.ref)}`);
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  // Reload on the preview step: the PDF blob URL does not survive; rebuild it.
  useEffect(() => {
    if (step === "preview" && !w.previewUrl && !w.loading) void getPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const stepValid: Record<string, boolean> = {
    about: w.ownAccount,
    collector: partyComplete(w.collector),
    account: true,
    you: partyComplete(w.consumer),
  };
  const questionIdx = SC_QUESTION_STEPS.indexOf(step as (typeof SC_QUESTION_STEPS)[number]);
  const clickableThrough = (() => {
    let n = 0;
    for (const s of SC_QUESTION_STEPS) { if (stepValid[s]) n++; else break; }
    return n;
  })();

  return (
    <main className="mx-auto max-w-2xl px-6 py-14" data-hydrated={hydrated ? "1" : undefined}>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Stop a debt collector</p>
      <h1 className="mt-2 text-3xl font-extrabold">Tell them to stop, in writing.</h1>

      <ol className="mt-6 flex gap-2">
        {SC_QUESTION_STEPS.map((s, i) => {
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
        {step === "about" && <StepAbout next={next} />}
        {step === "collector" && <StepParty kind="collector" next={next} back={back} />}
        {step === "account" && <StepAccount next={next} back={back} />}
        {step === "you" && <StepParty kind="consumer" next={getPreview} back={back} />}
        {step === "preview" && <Preview back={back} onCheckout={checkout} />}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Need a different letter? <Link href="/stop-contact/" className="underline hover:text-fox">See all stop-contact letters</Link>
      </p>
      <p className="mt-6 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice.
      </p>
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
  const loading = useStopCollectorWizard((s) => s.loading);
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

/** Step 1: what the letter does and does not do, plus the "my own account" attestation. */
function StepAbout({ next }: { next: () => void }) {
  const w = useStopCollectorWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">What this letter does</h2>
      <ul className="mt-4 space-y-2 text-sm text-slate-700">
        <li>✓ Under federal law (the Fair Debt Collection Practices Act), once a debt collector
          gets your written request to stop, it must stop contacting you, with a few narrow exceptions.</li>
        <li>✓ We mail it certified and keep the proof that they received it.</li>
      </ul>
      <h3 className="mt-5 font-semibold">What it doesn’t do</h3>
      <ul className="mt-2 space-y-2 text-sm text-slate-700">
        <li>✗ It doesn’t make the debt go away. The collector or the creditor can still sue you.</li>
        <li>✗ It doesn’t dispute the debt. If you think the debt isn’t yours or the amount is wrong,
          that’s a different request.</li>
        <li>✗ It covers debt collectors. It may not stop the original lender collecting its own debt.</li>
      </ul>
      <p className="mt-4 text-xs text-slate-500">
        The Consumer Financial Protection Bureau publishes free sample letters too. What you pay us for
        is the certified mailing and the proof of delivery.
      </p>
      <label className="mt-6 flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={w.ownAccount} onChange={(e) => w.set({ ownAccount: e.target.checked })}
          data-testid="own-account" className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
        <span>A debt collector is contacting me about a debt they say <b>I</b> owe, and I’m writing this letter for myself.</span>
      </label>
      <Nav canNext={w.ownAccount} onNext={next} />
    </div>
  );
}

function StepAccount({ next, back }: { next: () => void; back: () => void }) {
  const w = useStopCollectorWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">Which account is this about?</h2>
      <p className="mt-1 text-sm text-slate-500">Copy the account or reference number from their letter or message, so they can match it.
        If they have only called you, ask the caller for it. No number? Leave it blank: the letter will cover any debt they are
        trying to collect from you.</p>
      <div className="mt-5 space-y-3">
        <input placeholder="Account or reference number (optional)" maxLength={60} value={w.accountRef}
          onChange={(e) => w.set({ accountRef: e.target.value })} data-testid="account-ref"
          className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Original creditor, if you know it (optional)" maxLength={120} value={w.originalCreditor}
          onChange={(e) => w.set({ originalCreditor: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
      </div>
      <Nav canNext onNext={next} onBack={back} />
    </div>
  );
}

function StepParty({ kind, next, back }: { kind: "collector" | "consumer"; next: () => void; back: () => void }) {
  const w = useStopCollectorWizard();
  const p = kind === "collector" ? w.collector : w.consumer;
  const set = kind === "collector" ? w.setCollector : w.setConsumer;
  return (
    <div>
      <h2 className="text-xl font-bold">{kind === "collector" ? "The debt collector" : "Your details"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {kind === "collector"
          ? "Use the mailing address from their most recent letter, or the one the caller gave you."
          : "This goes on the letter so the collector can match it to your account."}
      </p>
      {kind === "collector" && (
        <p className="mt-2 text-sm">
          <Link href="/stop-contact/unknown-caller/" className="text-fox underline" data-testid="unknown-caller-link">Only getting
            calls and don’t know who they are?</Link> Here’s how to stop the calls and get their address.
        </p>
      )}
      <div className="mt-5 space-y-3" data-testid={`party-${kind}`}>
        <input placeholder={kind === "collector" ? "Collection agency name" : "Your full name"} required minLength={2}
          value={p.name} onChange={(e) => set({ name: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Street address" required minLength={3} value={p.addrLine1}
          onChange={(e) => set({ addrLine1: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Apt, suite, unit (optional)" value={p.addrLine2}
          onChange={(e) => set({ addrLine2: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <div className="flex gap-3">
          <input placeholder="City" required minLength={2} value={p.city} onChange={(e) => set({ city: e.target.value })}
            className="w-1/2 rounded-lg border border-slate-300 p-3" />
          <select required value={p.stateCode} onChange={(e) => set({ stateCode: e.target.value })}
            className="w-1/4 rounded-lg border border-slate-300 p-3">
            <option value="">State</option>
            {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.code}</option>)}
          </select>
          <input placeholder="ZIP" required pattern="\d{5}(-\d{4})?" inputMode="numeric" title="Enter a 5-digit ZIP code (or ZIP+4)"
            value={p.zip} onChange={(e) => set({ zip: e.target.value })}
            className="w-1/4 rounded-lg border border-slate-300 p-3" />
        </div>
      </div>
      {w.quoteError && kind === "consumer" && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext={partyComplete(p)} onNext={next} onBack={back}
        nextLabel={kind === "consumer" ? "Preview my letter — free" : "Continue"} />
    </div>
  );
}

function Preview({ back, onCheckout }: { back: () => void; onCheckout: () => void }) {
  const w = useStopCollectorWizard();
  const product = w.quote?.products[0];
  const [ack, setAck] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { if (w.previewUrl) setZoomed(true); }, [w.previewUrl]);
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Preview</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s your letter.</h2>
      <p className="mt-1 text-sm text-slate-500">
        Download it and send it yourself if you like, or let us mail it certified and keep the proof
        that the collector received it.
      </p>
      {w.previewUrl && (
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <iframe src={w.previewUrl} title="Letter preview" tabIndex={-1}
            className="pointer-events-none h-[380px] w-full bg-slate-100" />
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
            <a href={w.previewUrl} download="noticefox-stop-letter.pdf" data-testid="preview-download-inline"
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
      <p className="mt-2 text-center text-xs text-slate-500">Includes the evidence pack. Nothing is mailed until payment clears.</p>
      <button onClick={back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">
        Edit my answers
      </button>
      <PreviewModal open={zoomed} url={w.previewUrl} onClose={() => setZoomed(false)}
        title="Your stop-contact letter" filename="noticefox-stop-letter.pdf" />
    </div>
  );
}
