"use client";
// Landlord flow: state FIRST, and the moment a state is picked we fetch its
// rule and show — right away — what the landlord will get and, for states like
// California, exactly what they must do themselves to complete legal service.
import { useEffect, useCallback, useState } from "react";
import Link from "next/link";
import { US_STATES, centsToUsd } from "@noticefox/shared";
import { postQuote, postLandlordPreview, postFeedback, postCheckout } from "@/lib/api";
import { amountToCents, partyComplete, type PartyDraft } from "@/lib/store";
import {
  useLandlordWizard, LANDLORD_QUESTION_STEPS, LANDLORD_SEQUENCE, stateExtras,
} from "@/lib/landlordStore";
import PreviewModal from "@/components/PreviewModal";
import LegalAcknowledgment from "@/components/LegalAcknowledgment";

const STEP_LABELS: Record<string, string> = {
  state: "State", rent: "Rent", property: "Property",
  extras: "Details", tenant: "Tenant", landlord: "You",
};

export default function LandlordWizard() {
  const w = useLandlordWizard();
  const step = LANDLORD_SEQUENCE[w.idx]!;

  useEffect(() => {
    const h = history.state?.nfLIdx;
    if (typeof h === "number") {
      useLandlordWizard.getState().goto(h);
    } else {
      history.replaceState({ ...(history.state ?? {}), nfLIdx: useLandlordWizard.getState().idx }, "");
    }
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.nfLIdx;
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
    history.pushState({ ...(history.state ?? {}), nfLIdx: toIdx }, "");
    useLandlordWizard.getState().goto(toIdx);
  }, []);
  const next = () => advance(w.idx + 1);
  const back = () => history.back();

  async function pickState(code: string) {
    w.set({ stateCode: code, stateInfo: null, quoteError: null });
    if (!code) return;
    w.set({ loading: true });
    try {
      const info = await postQuote({ stateCode: code, noticeTypeSlug: "late_rent", firstParty: true });
      w.set({ stateInfo: info, loading: false });
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  function buildFacts(): import("@noticefox/shared").PayOrQuitRequest | null {
    const rentAmountCents = amountToCents(w.rentDollars);
    if (!rentAmountCents || !w.stateInfo) return null;
    return {
      noticeTypeSlug: "late_rent",
      stateCode: w.stateCode,
      rentAmountCents,
      rentPeriod: w.rentPeriod,
      propertyAddress: {
        addrLine1: w.propAddrLine1.trim(),
        ...(w.propAddrLine2.trim() ? { addrLine2: w.propAddrLine2.trim() } : {}),
        city: w.propCity.trim(), stateCode: w.stateCode, zip: w.propZip.trim(),
      },
      ...(w.propCounty.trim() ? { propertyCounty: w.propCounty.trim() } : {}),
      tenant: toParty(w.tenant),
      landlord: toParty(w.landlord),
      ...(w.landlordPhone.trim() ? { landlordPhone: w.landlordPhone.trim() } : {}),
      ...(w.paymentHours.trim() ? { paymentHours: w.paymentHours.trim() } : {}),
      ...(w.leaseNoticeDays ? { leaseNoticeDays: Number(w.leaseNoticeDays) } : {}),
      firstParty: true,
    };
  }

  async function getPreview() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const blob = await postLandlordPreview(facts);
      if (w.previewUrl) URL.revokeObjectURL(w.previewUrl);
      w.set({ previewUrl: URL.createObjectURL(blob), loading: false });
      if (w.stateInfo?.weSend === false && (w.featureRequest.trim() || w.donationCents > 0)) {
        void postFeedback({
          ...(w.feedbackEmail.trim() ? { email: w.feedbackEmail.trim() } : {}),
          stateCode: w.stateCode, context: "landlord_prepare_kit",
          message: w.featureRequest.trim() || "(donation intent only)",
          donationIntentCents: w.donationCents,
        });
      }
      advance(LANDLORD_SEQUENCE.indexOf("preview"));
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  // Preview -> checkout. Product comes from the state rule (kit / full service /
  // certified); the API re-derives price and refuses anything else.
  async function checkout() {
    const facts = buildFacts();
    if (!facts || !w.stateInfo) return;
    const productSlug = w.stateInfo.products[0]?.slug ?? "letter_evidence";
    const isKit = productSlug === "notice_prepare_kit";
    if (isKit && !w.feedbackEmail.trim()) {
      w.set({ quoteError: "Enter your email above so we know where to send your kit." });
      return;
    }
    w.set({ loading: true, quoteError: null });
    try {
      const res = await postCheckout({
        productSlug,
        draft: { kind: "landlord", facts },
        uplAcknowledged: true,
        ...(w.feedbackEmail.trim() ? { email: w.feedbackEmail.trim() } : {}),
        ...(isKit ? { donationCents: w.donationCents } : {}),
      });
      if (res.url) { window.location.assign(res.url); return; }
      window.location.assign(`/checkout/success?ref=${encodeURIComponent(res.ref)}`);
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  const extras = stateExtras(w.stateInfo);
  const extrasNeeded = extras.leaseDays || extras.caPayee;

  const stepValid: Record<string, boolean> = {
    state: !!w.stateCode && !!w.stateInfo,
    rent: amountToCents(w.rentDollars) !== null && w.rentPeriod.trim().length > 2,
    property: w.propAddrLine1.trim().length > 2 && w.propCity.trim().length > 1 &&
      /^\d{5}(-\d{4})?$/.test(w.propZip) && (!extras.county || w.propCounty.trim().length > 1),
    extras: !extrasNeeded ||
      ((!extras.caPayee || (w.landlordPhone.trim().length > 6 && w.paymentHours.trim().length > 2)) &&
       (!extras.leaseDays || w.leaseNoticeDays === "" || Number(w.leaseNoticeDays) >= 1)),
    tenant: partyComplete(w.tenant),
    landlord: partyComplete(w.landlord),
  };
  const questionIdx = LANDLORD_QUESTION_STEPS.indexOf(step as (typeof LANDLORD_QUESTION_STEPS)[number]);
  const clickableThrough = (() => {
    let n = 0;
    for (const s of LANDLORD_QUESTION_STEPS) { if (stepValid[s]) n++; else break; }
    return n;
  })();

  return (
    <main className="mx-auto max-w-2xl px-6 py-14" data-hydrated={hydrated ? "1" : undefined}>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox for landlords</p>
      <h1 className="mt-2 text-3xl font-extrabold">Serve it right.</h1>

      <ol className="mt-6 flex gap-2">
        {LANDLORD_QUESTION_STEPS.map((s, i) => {
          const complete = stepValid[s];
          const current = i === questionIdx;
          const clickable = i <= clickableThrough && !current;
          return (
            <li key={s} className="flex-1">
              <button onClick={() => clickable && advance(i)} disabled={!clickable}
                className={`w-full rounded-full py-1 text-center text-xs font-semibold ${
                  current ? "bg-fox-light text-fox-dark"
                  : !clickable ? "bg-slate-200 text-slate-400"
                  : complete ? "bg-fox text-white hover:bg-fox-dark cursor-pointer"
                  : "bg-slate-300 text-slate-600 hover:bg-fox-light cursor-pointer"}`}>
                {STEP_LABELS[s]}
              </button>
            </li>
          );
        })}
      </ol>

      <div id="wizard-panel" className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        {step === "state" && <StepState pickState={pickState} next={next} />}
        {step === "rent" && <StepRent next={next} back={back} />}
        {step === "property" && <StepProperty next={next} back={back} needCounty={extras.county} />}
        {step === "extras" && (extrasNeeded
          ? <StepExtras next={next} back={back} showLease={extras.leaseDays} showPayee={extras.caPayee} />
          : <AutoSkip next={next} />)}
        {step === "tenant" && <StepParty kind="tenant" next={next} back={back} />}
        {step === "landlord" && <StepParty kind="landlord" next={next} back={back} />}
        {step === "plan" && <Plan onPreview={getPreview} back={back} />}
        {step === "preview" && <Preview back={back} onCheckout={checkout} />}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Owed money on an invoice instead?{" "}
        <Link href="/wizard/invoice/" className="underline hover:text-fox">Switch to a demand letter</Link>
      </p>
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

function AutoSkip({ next }: { next: () => void }) {
  useEffect(() => { next(); }, [next]);
  return null;
}

function Nav({ canNext, onNext, onBack, nextLabel = "Continue" }: {
  canNext: boolean; onNext: () => void; onBack?: () => void; nextLabel?: string;
}) {
  const loading = useLandlordWizard((s) => s.loading);
  return (
    <div className="mt-8 flex justify-between">
      {onBack ? (
        <button onClick={onBack} className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Back</button>
      ) : <span />}
      <button onClick={() => { if (validatePanel()) onNext(); }} disabled={!canNext || loading}
        className="rounded-lg bg-fox px-6 py-2.5 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {loading ? "Working…" : nextLabel}
      </button>
    </div>
  );
}

/** Step 1: state — with the immediate honesty panel. */
function StepState({ pickState, next }: { pickState: (c: string) => void; next: () => void }) {
  const w = useLandlordWizard();
  const info = w.stateInfo;
  const noNotice = info && info.minNoticeDays === 0;
  return (
    <div>
      <h2 className="text-xl font-bold">Where is the rental property?</h2>
      <p className="mt-1 text-sm text-slate-500">Every state has its own notice rules — this decides everything that follows.</p>
      <select required value={w.stateCode} onChange={(e) => void pickState(e.target.value)}
        className="mt-5 w-full rounded-lg border border-slate-300 p-3">
        <option value="">Select the property’s state…</option>
        {US_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
      </select>

      {w.loading && <p className="mt-4 text-sm text-slate-500">Checking your state’s rules…</p>}
      {w.quoteError && <p className="mt-4 text-sm text-red-600">{w.quoteError}</p>}

      {info && (
        <div className="mt-5 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="font-semibold">{info.displayName ?? info.noticeType}</p>
            <p className="mt-1 text-slate-600">
              {noNotice
                ? "Your state does not require a notice before filing for nonpayment — but a formal certified demand is still the professional first move, and it creates the paper trail."
                : <>Your tenant gets <b>{info.minNoticeDays} {info.excludesWeekendsHolidays ? "business/court days" : "days"}</b> to
                  {info.cureRight === false ? " move out" : " pay or move out"} after the notice is served.
                  {info.statuteCite ? <> Governed by <i>{info.statuteCite}</i>.</> : null}</>}
            </p>
          </div>

          {info.weSend === false ? (
            <div className="rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm">
              <p className="font-bold text-amber-900">Heads up — {info.state} doesn’t allow this notice to be mailed.</p>
              <p className="mt-2 text-amber-900">
                In your state, mail alone is not valid legal service for this notice. Here’s how it works with NoticeFox:
              </p>
              <ul className="mt-2 space-y-1 text-amber-900">
                <li><b>What you’ll get:</b> the correctly written notice for your state, step-by-step service instructions, and a proof-of-service form for your records.</li>
                <li><b>What you’ll need to do:</b> deliver it the way your state requires — typically handing it to the tenant, or posting it on the door plus mailing a copy. Our instructions walk you through it.</li>
                <li><b>What it costs:</b> nothing. Because you complete the delivery yourself, the prep kit is free — if it saves your eviction case, we welcome a donation.</li>
              </ul>
              {info.reviewed === false && (
                <p className="mt-2 text-xs text-amber-800">This state’s template is in final legal review — you can preview it today; sending opens shortly.</p>
              )}
            </div>
          ) : info.multiStep ? (
            <div className="rounded-lg border-2 border-fox bg-fox/5 p-4 text-sm">
              <p className="font-bold text-fox-dark">
                {info.state} makes landlords work harder than almost any state — we automate every step.
              </p>
              <p className="mt-2 text-slate-700">
                Your state doesn’t accept one letter in one envelope. The law requires
                <b> two separate notices and four mailings</b>, on a legal clock, before you can file:
              </p>
              <ul className="mt-2 space-y-1 text-slate-700">
                <li>✓ <b>Notice #1, mailed twice</b> — regular AND certified mail the same day (both are required)</li>
                <li>✓ <b>We run the legal clock</b> — the cure period plus mail-time buffer, counted correctly</li>
                <li>✓ <b>We check with you first</b> — before the final notice goes out, we ask “did they pay?” If they paid, nothing more is sent. Ever.</li>
                <li>✓ <b>Notice #2, mailed twice</b> — the pre-filing notice your state requires, sent automatically when you confirm</li>
                <li>✓ <b>One court-ready evidence pack</b> covering every mailing, tracking number, and date</li>
              </ul>
              <p className="mt-3 font-semibold text-fox-dark">
                All of it — {info.products[0] ? centsToUsd(info.products[0].priceCents) : "$34.99"}, once.
                Doing it yourself means four post-office trips and a calendar mistake away from a dismissed case.
              </p>
              {info.reviewed === false && (
                <p className="mt-2 text-xs text-slate-500">This state’s templates are in final legal review — preview today; sending opens shortly.</p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">Good news — we can serve this one for you.</p>
              <p className="mt-1">Mail is valid legal service in {info.state}. We’ll generate the notice and send it certified with tracking — your delivery proof is built in.</p>
              {info.reviewed === false && (
                <p className="mt-2 text-xs text-emerald-800">This state’s template is in final legal review — you can preview it today; sending opens shortly.</p>
              )}
            </div>
          )}
        </div>
      )}
      <Nav canNext={!!info} onNext={next} nextLabel="Continue" />
    </div>
  );
}

function StepRent({ next, back }: { next: () => void; back: () => void }) {
  const w = useLandlordWizard();
  const cents = amountToCents(w.rentDollars);
  return (
    <div>
      <h2 className="text-xl font-bold">How much rent is owed?</h2>
      <div className="mt-5 flex items-center gap-2">
        <span className="text-2xl font-bold text-slate-400">$</span>
        <input inputMode="decimal" placeholder="1,850.00" required pattern="[0-9,]+(\.[0-9]{1,2})?" title="Enter a dollar amount like 1,850.00" value={w.rentDollars}
          onChange={(e) => w.set({ rentDollars: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3 text-lg" />
      </div>
      {w.stateCode === "CA" && (
        <p className="mt-2 text-xs text-amber-700">
          California: enter <b>base rent only</b> — including late fees or other charges makes the notice invalid.
        </p>
      )}
      <label className="mt-5 block text-sm font-semibold">For which rental period?</label>
      <input placeholder="August 2026" required minLength={3} title="e.g. August 2026" value={w.rentPeriod}
        onChange={(e) => w.set({ rentPeriod: e.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3" />
      <Nav canNext={cents !== null && w.rentPeriod.trim().length > 2} onNext={next} onBack={back} />
    </div>
  );
}

function StepProperty({ next, back, needCounty }: { next: () => void; back: () => void; needCounty: boolean }) {
  const w = useLandlordWizard();
  const valid = w.propAddrLine1.trim().length > 2 && w.propCity.trim().length > 1 &&
    /^\d{5}(-\d{4})?$/.test(w.propZip) && (!needCounty || w.propCounty.trim().length > 1);
  return (
    <div>
      <h2 className="text-xl font-bold">The rental property address</h2>
      <div className="mt-5 space-y-3">
        <input placeholder="Street address" required minLength={3} value={w.propAddrLine1}
          onChange={(e) => w.set({ propAddrLine1: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <input placeholder="Unit (optional)" value={w.propAddrLine2}
          onChange={(e) => w.set({ propAddrLine2: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3" />
        <div className="flex gap-3">
          <input placeholder="City" required minLength={2} value={w.propCity} onChange={(e) => w.set({ propCity: e.target.value })}
            className="w-2/3 rounded-lg border border-slate-300 p-3" />
          <input placeholder="ZIP" required pattern="\d{5}(-\d{4})?" inputMode="numeric" title="Enter a 5-digit ZIP code (or ZIP+4)" value={w.propZip} onChange={(e) => w.set({ propZip: e.target.value })}
            className="w-1/3 rounded-lg border border-slate-300 p-3" />
        </div>
        {needCounty && (
          <input placeholder="County (required on Florida notices)" required minLength={2} value={w.propCounty}
            onChange={(e) => w.set({ propCounty: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-3" />
        )}
      </div>
      <Nav canNext={valid} onNext={next} onBack={back} />
    </div>
  );
}

function StepExtras({ next, back, showLease, showPayee }: {
  next: () => void; back: () => void; showLease: boolean; showPayee: boolean;
}) {
  const w = useLandlordWizard();
  const payeeOk = !showPayee || (w.landlordPhone.trim().length > 6 && w.paymentHours.trim().length > 2);
  return (
    <div>
      <h2 className="text-xl font-bold">A couple of state-specific details</h2>
      {showLease && (
        <div className="mt-5">
          <label className="block text-sm font-semibold">
            Does your lease set its own notice period? <span className="font-normal text-slate-400">(Texas leases may shorten or lengthen the 3 days — leave blank to use the standard 3)</span>
          </label>
          <input inputMode="numeric" placeholder="3" pattern="[0-9]*" min={1} max={60} title="Number of days set by your lease" value={w.leaseNoticeDays}
            onChange={(e) => w.set({ leaseNoticeDays: e.target.value.replace(/\D/g, "") })}
            className="mt-2 w-24 rounded-lg border border-slate-300 p-3" />
        </div>
      )}
      {showPayee && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-slate-600">
            California requires the notice to say exactly where, when, and how the tenant can pay.
          </p>
          <input placeholder="Your phone number (appears on the notice)" type="tel" required pattern="[0-9()+.\-\s]{7,}" title="Enter a phone number with at least 7 digits" value={w.landlordPhone}
            onChange={(e) => w.set({ landlordPhone: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-3" />
          <input placeholder="Payment hours, e.g. Mon–Fri 9:00am–5:00pm" required minLength={3} value={w.paymentHours}
            onChange={(e) => w.set({ paymentHours: e.target.value })}
            className="w-full rounded-lg border border-slate-300 p-3" />
        </div>
      )}
      <Nav canNext={payeeOk} onNext={next} onBack={back} />
    </div>
  );
}

function StepParty({ kind, next, back }: { kind: "tenant" | "landlord"; next: () => void; back: () => void }) {
  const w = useLandlordWizard();
  const p = kind === "tenant" ? w.tenant : w.landlord;
  const set = kind === "tenant" ? w.setTenant : w.setLandlord;
  return (
    <div>
      <h2 className="text-xl font-bold">{kind === "tenant" ? "Your tenant" : "Your details (the landlord)"}</h2>
      {kind === "tenant" && (
        <p className="mt-1 text-sm text-slate-500">Usually served at the rental property address.</p>
      )}
      <div className="mt-5 space-y-3">
        <input placeholder={kind === "tenant" ? "Tenant’s full name(s)" : "Your name or company"}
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
      {kind === "tenant" && (
        <button onClick={() => set({
          addrLine1: w.propAddrLine1, addrLine2: w.propAddrLine2,
          city: w.propCity, stateCode: w.stateCode, zip: w.propZip,
        })} className="mt-3 text-sm text-fox underline">
          Use the rental property address
        </button>
      )}
      <Nav canNext={partyComplete(p)} onNext={next} onBack={back} />
    </div>
  );
}

function Plan({ onPreview, back }: { onPreview: () => void; back: () => void }) {
  const w = useLandlordWizard();
  const info = w.stateInfo;
  if (!info) return null;
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Your notice</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s what we’ll prepare.</h2>
      <div className="mt-5 space-y-3 text-sm">
        <Row label="Notice type" value={info.displayName ?? info.noticeType} />
        <Row label="Written for" value={`${info.state} rules`} />
        <Row label="Tenant’s time to respond"
          value={info.minNoticeDays === 0 ? "None required in your state"
            : `${info.minNoticeDays} ${info.excludesWeekendsHolidays ? "business/court days" : "days"}`} />
        {info.statuteCite && <Row label="Governing statute" value={info.statuteCite} />}
        <Row label="Delivery"
          value={info.weSend === false ? "You serve it (we provide instructions + proof-of-service form)" : "We mail it certified with tracking"} />
      </div>
      {info.weSend === false ? (
        <FreeKitPanel />
      ) : (
        <div className="mt-6 space-y-3">
          {info.products.map((p) => (
            <div key={p.slug} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">{p.name}</span>
                <span className="text-lg font-extrabold text-ink">{centsToUsd(p.priceCents)}</span>
              </div>
              {info.multiStep && p.slug === "notice_full_service" && (
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <li>✓ <b>Day 1:</b> Notice #1 mailed twice — regular + certified with tracking (your state requires both)</li>
                  <li>✓ <b>The legal clock, handled:</b> cure period + mail-time buffer counted for you — no calendar risk</li>
                  <li>✓ <b>The payment check:</b> before anything else is sent we ask you “did they pay?” — if yes, the sequence stops instantly and nothing more is mailed</li>
                  <li>✓ <b>Final step:</b> the pre-filing notice your state requires, mailed twice, automatically, only after you confirm</li>
                  <li>✓ <b>One evidence pack:</b> every letter, tracking number, and date in a single court-ready file</li>
                  <li className="text-slate-400">Four mailings, two documents, one price — versus four post-office trips and a deadline you can’t miss.</li>
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext onNext={onPreview} onBack={back} nextLabel="Preview my notice — free" />
      <p className="mt-4 text-xs text-slate-400">{info.disclaimer}</p>
    </div>
  );
}

function FreeKitPanel() {
  const w = useLandlordWizard();
  const amounts = [0, 500, 1000, 2000];
  return (
    <div className="mt-6 space-y-4">
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-emerald-900">Notice Prep Kit — you serve it</span>
          <span className="text-lg font-extrabold text-emerald-900">Free</span>
        </div>
        <p className="mt-1 text-xs text-emerald-800">
          The state-correct notice, step-by-step service instructions, and a proof-of-service form.
        </p>
      </div>
      <div>
        <p className="text-sm font-semibold">Chip in if it helps? <span className="font-normal text-slate-400">(optional)</span></p>
        <div className="mt-2 flex gap-2">
          {amounts.map((a) => (
            <button key={a} onClick={() => w.set({ donationCents: a })}
              className={`flex-1 rounded-lg border py-2 text-sm font-semibold ${
                w.donationCents === a ? "border-fox bg-fox/5" : "border-slate-200 hover:border-fox-light"}`}>
              {a === 0 ? "Not today" : centsToUsd(a)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold">What should NoticeFox build next for you? <span className="font-normal text-slate-400">(optional)</span></p>
        <textarea value={w.featureRequest} onChange={(e) => w.set({ featureRequest: e.target.value })}
          placeholder="e.g. serve it for me, remind me of my filing deadline, report to rent bureaus…"
          className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm" rows={2} />
        <input value={w.feedbackEmail} onChange={(e) => w.set({ feedbackEmail: e.target.value })}
          placeholder="Email (optional — so we can tell you when it exists)" type="email"
          className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm" />
      </div>
    </div>
  );
}

function Preview({ back, onCheckout }: { back: () => void; onCheckout: () => void }) {
  const w = useLandlordWizard();
  const isKit = w.stateInfo?.weSend === false;
  const product = w.stateInfo?.products[0];
  // The full-size modal opens itself the moment a freshly rendered PDF lands.
  // Required acknowledgment; checkout() is only reachable once it is ticked.
  const [ack, setAck] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { if (w.previewUrl) setZoomed(true); }, [w.previewUrl]);
  const label = isKit
    ? (w.donationCents > 0 ? `Email my free kit + chip in ${centsToUsd(w.donationCents)}` : "Email my free service kit")
    : w.stateInfo?.multiStep ? `Start full service — ${product ? centsToUsd(product.priceCents) : "$34.99"}`
    : `Send it certified — ${product ? centsToUsd(product.priceCents) : ""}`;
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Preview</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s your notice.</h2>
      <p className="mt-1 text-sm text-slate-500">
        No watermark — this is the finished notice. Download it and serve it yourself if you like,
        or let us handle the mailing and the proof.
      </p>
      {w.previewUrl && (
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <iframe src={w.previewUrl} title="Notice preview" tabIndex={-1}
            className="pointer-events-none h-[380px] w-full bg-slate-100" />
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
            <a href={w.previewUrl} download="noticefox-notice.pdf" data-testid="preview-download-inline"
              className="text-sm font-semibold text-fox hover:underline">Download PDF</a>
            <button type="button" onClick={() => setZoomed(true)} data-testid="preview-expand"
              className="text-sm font-semibold text-fox hover:underline">View full size</button>
          </div>
        </div>
      )}
      {isKit && (
        <label className="mt-5 block text-sm font-semibold">
          Where should we email your kit?
          <input value={w.feedbackEmail} onChange={(e) => w.set({ feedbackEmail: e.target.value })}
            type="email" required placeholder="you@example.com" data-testid="kit-email"
            className="mt-2 w-full rounded-lg border border-slate-300 p-3 text-sm font-normal" />
        </label>
      )}
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <LegalAcknowledgment checked={ack} onChange={setAck} />
      <button onClick={onCheckout} disabled={!ack || w.loading} data-testid="checkout"
        className="mt-6 w-full rounded-lg bg-fox py-3 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {w.loading ? "One moment…" : label}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">
        {isKit ? "Service instructions and a proof-of-service form arrive by email with your notice." : "Secure checkout. Nothing is mailed until payment clears."}
      </p>
      <button onClick={back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">
        Edit my answers
      </button>
      <PreviewModal open={zoomed} url={w.previewUrl} onClose={() => setZoomed(false)}
        title="Your notice" filename="noticefox-notice.pdf" />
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
