"use client";
// The unpaid-invoice flow. Entered from /wizard/invoice/ (no "situation"
// question — the landing page already answered it). Browser Back = previous
// step via history.pushState/popstate.
import { useEffect, useCallback, useState } from "react";
import Link from "next/link";
import { US_STATES, centsToUsd } from "@noticefox/shared";
import type { EscalationIntent } from "@noticefox/shared";
import { postQuote, postPreview, postCheckout } from "@/lib/api";
import {
  useWizard, amountToCents, partyComplete,
  INVOICE_STEPS, FULL_SEQUENCE, type PartyDraft,
} from "@/lib/store";
import PreviewModal from "@/components/PreviewModal";
import LegalAcknowledgment from "@/components/LegalAcknowledgment";

const STEP_LABELS: Record<string, string> = {
  state: "State", amount: "Amount", timeline: "Timeline",
  escalation: "Next steps", confirm: "Confirm",
};

export default function InvoiceWizard() {
  const w = useWizard();
  const step = FULL_SEQUENCE[w.idx]!;

  // ----- history integration: Back button = previous step -----
  useEffect(() => {
    // Establish or restore step from history state. Next may fully reload the
    // document on Back for entries it didn't create; the store persists in
    // sessionStorage, and the step index rides in history.state.
    const h = history.state?.nfIdx;
    if (typeof h === "number") {
      useWizard.getState().goto(h);
    } else {
      history.replaceState({ ...(history.state ?? {}), nfIdx: useWizard.getState().idx }, "");
    }
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.nfIdx;
      if (typeof idx === "number") w.goto(idx);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // E2E hook: React has attached handlers (Next dev hydrates after "load").
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  const advance = useCallback((toIdx: number) => {
    history.pushState({ ...(history.state ?? {}), nfIdx: toIdx }, "");
    useWizard.getState().goto(toIdx);
  }, []);
  const next = () => advance(w.idx + 1);
  const back = () => history.back();

  async function loadLetterPlan() {
    const amountCents = amountToCents(w.amountDollars);
    w.set({ loading: true, quoteError: null });
    try {
      const quote = await postQuote({
        stateCode: w.stateCode,
        noticeTypeSlug: w.noticeTypeSlug,
        ...(amountCents ? { amountCents } : {}),
        ...(w.dueDate ? { dueDate: w.dueDate } : {}),
        firstParty: true,
      });
      w.set({ quote, loading: false });
      advance(FULL_SEQUENCE.indexOf("plan"));
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  function buildFacts(): import("@noticefox/shared").PreviewRequest | null {
    const amountCents = amountToCents(w.amountDollars);
    if (!amountCents) return null;
    return {
      noticeTypeSlug: w.noticeTypeSlug,
      stateCode: w.stateCode,
      amountCents,
      description: w.description,
      dueDate: w.dueDate,
      ...(w.invoiceRef ? { invoiceRef: w.invoiceRef } : {}),
      sender: toParty(w.sender),
      recipient: toParty(w.recipient),
      escalation: { intent: w.escalationIntent, attested: w.escalationAttested },
      firstParty: true,
    };
  }

  async function getPreview() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const blob = await postPreview(facts);
      if (w.previewUrl) URL.revokeObjectURL(w.previewUrl);
      w.set({ previewUrl: URL.createObjectURL(blob), loading: false });
      advance(FULL_SEQUENCE.indexOf("preview"));
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  // Preview -> checkout. The API re-prices from the rule; we only say which product.
  async function checkout() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const res = await postCheckout({ productSlug: w.productSlug, draft: { kind: "invoice", facts }, uplAcknowledged: true });
      if (res.url) { window.location.assign(res.url); return; }
      window.location.assign(`/checkout/success?ref=${encodeURIComponent(res.ref)}`);
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  // Landing on the letter-plan screen without a quote (deep link, back-nav,
  // reload): fetch it automatically — no button, it just loads.
  useEffect(() => {
    if (step === "plan" && !w.quote && !w.loading && w.stateCode && w.firstPartyAttested) {
      void loadLetterPlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const questionIdx = INVOICE_STEPS.indexOf(step as (typeof INVOICE_STEPS)[number]);

  // A question step is "valid" when its answer is complete. A chip is clickable
  // (backward OR forward) when every step before it is valid — you can jump
  // ahead as long as nothing earlier is missing.
  const stepValid: Record<string, boolean> = {
    state: !!w.stateCode,
    amount: amountToCents(w.amountDollars) !== null && w.description.trim().length > 2,
    timeline: !!w.dueDate,
    escalation: w.escalationIntent === "none" || w.escalationAttested,
    confirm: w.firstPartyAttested,
  };
  const clickableThrough = (() => {
    let n = 0;
    for (const s of INVOICE_STEPS) { if (stepValid[s]) n++; else break; }
    return n; // chips 0..n are clickable (n = first incomplete step, also allowed)
  })();

  return (
    <main className="mx-auto max-w-2xl px-6 py-14" data-hydrated={hydrated ? "1" : undefined}>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-2 text-3xl font-extrabold">Let’s get you paid.</h1>

      <ol className="mt-6 flex gap-2">
        {INVOICE_STEPS.map((s, i) => {
          const complete = stepValid[s];
          const current = i === questionIdx;
          const clickable = i <= clickableThrough && !current;
          return (
            <li key={s} className="flex-1">
              <button
                onClick={() => clickable && advance(i)}
                disabled={!clickable}
                title={clickable ? `Go to ${STEP_LABELS[s]}` : undefined}
                className={`w-full rounded-full py-1 text-center text-xs font-semibold ${
                  current ? "bg-fox-light text-fox-dark"
                  : !clickable ? "bg-slate-200 text-slate-400"
                  : complete ? "bg-fox text-white hover:bg-fox-dark cursor-pointer"
                  : "bg-slate-300 text-slate-600 hover:bg-fox-light cursor-pointer"}`}
              >
                {STEP_LABELS[s]}
              </button>
            </li>
          );
        })}
      </ol>

      <div id="wizard-panel" className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        {step === "state" && <StepState next={next} />}
        {step === "amount" && <StepAmount next={next} back={back} />}
        {step === "timeline" && <StepTimeline next={next} back={back} />}
        {step === "escalation" && <StepEscalation next={next} back={back} />}
        {step === "confirm" && <StepConfirm onSubmit={loadLetterPlan} back={back} />}
        {step === "plan" && <LetterPlan next={next} back={back} />}
        {step === "recipient" && <StepParty kind="recipient" next={next} back={back} />}
        {step === "sender" && <StepParty kind="sender" next={getPreview} back={back} />}
        {step === "preview" && <Preview back={back} onCheckout={checkout} />}
      </div>

      {questionIdx >= 0 && (
        <p className="mt-4 text-xs text-slate-400">
          Not an unpaid invoice?{" "}
          <Link href="/wizard/landlord/" className="underline hover:text-fox">
            Switch to a landlord notice
          </Link>
        </p>
      )}
      <p className="mt-6 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice.
      </p>
    </main>
  );
}


/** Native HTML5 constraint validation across the current step's fields.
 *  Shows the browser's own message on the first invalid field. */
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

function NavButtons({ canNext, onNext, onBack, nextLabel = "Continue" }: {
  canNext: boolean; onNext: () => void; onBack?: () => void; nextLabel?: string;
}) {
  const loading = useWizard((s) => s.loading);
  return (
    <div className="mt-8 flex justify-between">
      {onBack ? (
        <button onClick={onBack} className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">
          Back
        </button>
      ) : <span />}
      <button onClick={() => { if (validatePanel()) onNext(); }} disabled={!canNext || loading}
        className="rounded-lg bg-fox px-6 py-2.5 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {loading ? "Working…" : nextLabel}
      </button>
    </div>
  );
}

function StepState({ next }: { next: () => void }) {
  const w = useWizard();
  return (
    <div>
      <div className="mb-6 rounded-lg bg-fox/5 border border-fox/20 p-4">
        <p className="text-sm font-semibold text-fox-dark">Here’s what we’re about to do:</p>
        <p className="mt-1 text-sm text-slate-700">
          We’ll prepare and mail an <b>official certified letter</b> for you that:
        </p>
        <ul className="mt-2 space-y-1 text-sm text-slate-700">
          <li>✓ <b>Counts as legal proof</b> it was sent and delivered</li>
          <li>✓ Shows them you’re <b>taking this seriously</b></li>
          <li>✓ Spells out <b>what happens next</b> if they still don’t pay</li>
        </ul>
        <p className="mt-2 text-xs text-slate-500">
          A few quick questions — you’ll see your letter free before paying anything.
        </p>
      </div>
      <h2 className="text-xl font-bold">Where does the other party live or do business?</h2>
      <p className="mt-1 text-sm text-slate-500">Their state decides the rules your letter must follow.</p>
      <select required value={w.stateCode} onChange={(e) => w.set({ stateCode: e.target.value })}
        className="mt-5 w-full rounded-lg border border-slate-300 p-3">
        <option value="">Select a state…</option>
        {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
      </select>
      <NavButtons canNext={!!w.stateCode} onNext={next} />
    </div>
  );
}

function StepAmount({ next, back }: { next: () => void; back: () => void }) {
  const w = useWizard();
  const cents = amountToCents(w.amountDollars);
  return (
    <div>
      <h2 className="text-xl font-bold">How much are you owed?</h2>
      <div className="mt-5 flex items-center gap-2">
        <span className="text-2xl font-bold text-slate-400">$</span>
        <input inputMode="decimal" placeholder="3,200.00" required pattern="[0-9,]+(\.[0-9]{1,2})?" title="Enter a dollar amount like 3,200.00" value={w.amountDollars}
          onChange={(e) => w.set({ amountDollars: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3 text-lg" />
      </div>
      <label className="mt-5 block text-sm font-semibold">What was it for?</label>
      <input placeholder="Website design work, March invoice" required minLength={3} title="Tell us what the money was for" value={w.description}
        onChange={(e) => w.set({ description: e.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3" />
      {w.amountDollars && cents === null && <p className="mt-2 text-sm text-red-600">Enter a valid dollar amount.</p>}
      <NavButtons canNext={cents !== null && w.description.trim().length > 2} onNext={next} onBack={back} />
    </div>
  );
}

function StepTimeline({ next, back }: { next: () => void; back: () => void }) {
  const w = useWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">When was payment due?</h2>
      <input type="date" required value={w.dueDate} onChange={(e) => w.set({ dueDate: e.target.value })}
        className="mt-5 w-full rounded-lg border border-slate-300 p-3" />
      <label className="mt-5 block text-sm font-semibold">
        Invoice or reference number <span className="font-normal text-slate-400">(optional)</span>
      </label>
      <input placeholder="INV-0042" value={w.invoiceRef} onChange={(e) => w.set({ invoiceRef: e.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3" />
      <NavButtons canNext={!!w.dueDate} onNext={next} onBack={back} />
    </div>
  );
}

function StepEscalation({ next, back }: { next: () => void; back: () => void }) {
  const w = useWizard();
  const options: Array<{ value: EscalationIntent; title: string; sub: string }> = [
    { value: "none", title: "Just the demand for now", sub: "A firm letter with no escalation language" },
    { value: "small_claims", title: "Mention small claims court", sub: "You intend to file if they don’t pay" },
    { value: "collection_referral", title: "Mention a collection agency", sub: "You intend to refer the account to a licensed agency" },
    { value: "both", title: "Mention both", sub: "Small claims and collection referral" },
  ];
  const needsAttest = w.escalationIntent !== "none";
  return (
    <div>
      <h2 className="text-xl font-bold">If they still don’t pay — what happens next?</h2>
      <p className="mt-1 text-sm text-slate-500">
        Your letter may only state consequences you genuinely intend. That keeps it legal — and more credible.
      </p>
      <div className="mt-5 space-y-3">
        {options.map((o) => {
          const selected = w.escalationIntent === o.value;
          return (
            <label key={o.value}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 ${
                selected ? "border-fox bg-slate-50" : "border-slate-200 bg-slate-50/50 hover:border-fox-light"}`}>
              <input type="radio" name="escalation" checked={selected}
                onChange={() => w.set({ escalationIntent: o.value, escalationAttested: false })}
                className="mt-1 h-5 w-5 accent-fox" />
              <span>
                <span className="block font-semibold text-ink">{o.title}</span>
                <span className="block text-sm text-slate-500">{o.sub}</span>
              </span>
            </label>
          );
        })}
      </div>
      {needsAttest && (
        <label className="mt-5 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
          <input type="checkbox" checked={w.escalationAttested}
            onChange={(e) => w.set({ escalationAttested: e.target.checked })}
            className="mt-1 h-5 w-5 accent-fox" />
          <span className="text-sm">
            I genuinely intend to take this step if the debt isn’t paid. I understand the letter
            will say I <i>intend</i> to pursue it — never that credit reporting is guaranteed.
          </span>
        </label>
      )}
      <NavButtons canNext={!needsAttest || w.escalationAttested} onNext={next} onBack={back} />
    </div>
  );
}

function StepConfirm({ onSubmit, back }: { onSubmit: () => void; back: () => void }) {
  const w = useWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">One legal requirement</h2>
      <p className="mt-2 text-sm text-slate-600">
        NoticeFox can only send notices about debts owed <b>directly to you or your business</b>.
        Collecting for someone else is regulated debt collection, which we don’t do.
      </p>
      <label className="mt-5 flex items-start gap-3 rounded-lg border border-slate-200 p-4">
        <input type="checkbox" checked={w.firstPartyAttested}
          onChange={(e) => w.set({ firstPartyAttested: e.target.checked })}
          className="mt-1 h-5 w-5 accent-fox" />
        <span className="text-sm">This money is owed directly to me or my own business.</span>
      </label>
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <NavButtons canNext={w.firstPartyAttested} onNext={onSubmit} onBack={back} nextLabel="Continue" />
    </div>
  );
}

function LetterPlan({ next, back }: { next: () => void; back: () => void }) {
  const w = useWizard();
  const q = w.quote;
  if (!q) {
    return (
      <div className="py-10 text-center text-slate-500">
        {w.quoteError ? (
          <>
            <p className="text-red-600">{w.quoteError}</p>
            <button onClick={back} className="mt-4 rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Back</button>
          </>
        ) : "Putting your letter together…"}
      </div>
    );
  }
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Your letter</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s what we’ll send.</h2>
      <div className="mt-5 space-y-3 text-sm">
        <Row label="Letter type" value={q.noticeType} />
        <Row label="Written for" value={`${q.state} rules`} />
        <Row label="How it’s delivered" value={q.serviceMethod} />
        {q.statuteCite && <Row label="Governing statute" value={q.statuteCite} />}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Certified delivery means the postal record itself is proof they received it.
      </p>
      <p className="mt-6 text-sm font-semibold">Choose your option:</p>
      <div className="mt-2 space-y-3">
        {q.products.map((p) => {
          const selected = w.productSlug === p.slug;
          return (
            <label key={p.slug}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg border p-4 ${
                selected ? "border-fox bg-slate-50" : "border-slate-200 bg-slate-50/50 hover:border-fox-light"}`}>
              <span className="flex items-start gap-3">
                <input type="radio" name="product" checked={selected}
                  onChange={() => w.set({ productSlug: p.slug })}
                  className="mt-1 h-5 w-5 accent-fox" />
                <span>
                  <span className="block font-semibold text-ink">{p.name}</span>
                  {p.slug === "letter_evidence" && (
                    <span className="block text-xs text-slate-500">
                      Letter + USPS tracking + affidavit of mailing — what you hand a judge
                    </span>
                  )}
                  {p.slug === "letter_certified" && (
                    <span className="block text-xs text-slate-500">
                      Certified delivery with tracking — no evidence pack
                    </span>
                  )}
                </span>
              </span>
              <span className="text-lg font-extrabold text-ink">{centsToUsd(p.priceCents)}</span>
            </label>
          );
        })}
      </div>
      <NavButtons canNext={!!w.productSlug} onNext={next} onBack={back} nextLabel="Preview my letter — free" />
      <p className="mt-4 text-xs text-slate-400">{q.disclaimer}</p>
    </div>
  );
}

function StepParty({ kind, next, back }: { kind: "recipient" | "sender"; next: () => void; back: () => void }) {
  const w = useWizard();
  const p = kind === "recipient" ? w.recipient : w.sender;
  const set = kind === "recipient" ? w.setRecipient : w.setSender;
  const title = kind === "recipient" ? "Who owes you?" : "Your details (the sender)";
  return (
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-5 space-y-3">
        <input placeholder={kind === "recipient" ? "Their name or business name" : "Your full name or business name"}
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
          <input placeholder="ZIP" required pattern="\d{5}(-\d{4})?" inputMode="numeric" title="Enter a 5-digit ZIP code (or ZIP+4)" value={p.zip} onChange={(e) => set({ zip: e.target.value })}
            className="w-1/4 rounded-lg border border-slate-300 p-3" />
        </div>
      </div>
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <NavButtons canNext={partyComplete(p)} onNext={next} onBack={back}
        nextLabel={kind === "sender" ? "Render my preview" : "Continue"} />
    </div>
  );
}

function Preview({ back, onCheckout }: { back: () => void; onCheckout: () => void }) {
  const w = useWizard();
  const product = w.quote?.products.find((p) => p.slug === w.productSlug) ?? w.quote?.products[0];
  // The full-size modal opens itself the moment a freshly rendered PDF lands.
  // Required acknowledgment; checkout() is only reachable once it is ticked.
  const [ack, setAck] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { if (w.previewUrl) setZoomed(true); }, [w.previewUrl]);
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Preview</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s your letter.</h2>
      <p className="mt-1 text-sm text-slate-500">
        No watermark — this is the finished letter. Download it and send it yourself if you like,
        or let us mail it certified and prove it was delivered.
      </p>
      {w.previewUrl && (
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <iframe src={w.previewUrl} title="Letter preview" tabIndex={-1}
            className="pointer-events-none h-[380px] w-full bg-slate-100" />
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
            <a href={w.previewUrl} download="noticefox-demand-letter.pdf" data-testid="preview-download-inline"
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
      <p className="mt-2 text-center text-xs text-slate-500">Secure checkout. Nothing is mailed until payment clears.</p>
      <button onClick={back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">
        Edit my answers
      </button>
      <PreviewModal open={zoomed} url={w.previewUrl} onClose={() => setZoomed(false)}
        title="Your demand letter" filename="noticefox-demand-letter.pdf" />
    </div>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 border-b border-slate-100 pb-2">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}
