"use client";
// Harassment / threats stop-contact letter (ARCHITECTURE.md §18.4).
// Safety first: the opening screen screens for danger and offers the hotline and a
// way out without sending anything. We inform; we never block on the answers.
// The letter is mailed from NoticeFox's address and never shows the sender's.
import { useEffect, useCallback, useState } from "react";
import Link from "next/link";
import { US_STATES, centsToUsd, RELATIONSHIPS, CONTACT_CHANNELS } from "@noticefox/shared";
import type { StopPersonalRequest } from "@noticefox/shared";
import { postStopPersonalQuote, postStopPersonalPreview, postCheckout } from "@/lib/api";
import { partyComplete, type PartyDraft } from "@/lib/store";
import { useStopPersonalWizard, SP_QUESTION_STEPS, SP_SEQUENCE } from "@/lib/stopPersonalStore";
import PreviewModal from "@/components/PreviewModal";
import LegalAcknowledgment from "@/components/LegalAcknowledgment";

const STEP_LABELS: Record<string, string> = { safety: "Safety", recipient: "Them", contact: "Contact", you: "You", checks: "Checks" };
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
  phone: "Phone calls or voicemails", text: "Texts or app messages", email: "Email",
  social_media: "Social media", in_person: "Showing up in person", at_work: "At my workplace",
  through_others: "Through other people", mail: "Letters or packages",
};

function Hotline() {
  return (
    <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900" data-testid="hotline">
      <p className="font-semibold">If you are in danger right now, call 911.</p>
      <p className="mt-1">For free, confidential help with safety planning, 24/7: National Domestic Violence Hotline,{" "}
        <a href="tel:18007997233" className="underline">1-800-799-7233</a>, or text START to 88788.</p>
    </div>
  );
}

export default function StopPersonalWizard() {
  const w = useStopPersonalWizard();
  const step = SP_SEQUENCE[w.idx]!;

  useEffect(() => {
    const h = history.state?.nfSPIdx;
    if (typeof h === "number") useStopPersonalWizard.getState().goto(h);
    else history.replaceState({ ...(history.state ?? {}), nfSPIdx: useStopPersonalWizard.getState().idx }, "");
    const onPop = (e: PopStateEvent) => {
      const idx = e.state?.nfSPIdx;
      if (typeof idx === "number") useStopPersonalWizard.getState().goto(idx);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  const advance = useCallback((toIdx: number) => {
    history.pushState({ ...(history.state ?? {}), nfSPIdx: toIdx }, "");
    useStopPersonalWizard.getState().goto(toIdx);
  }, []);
  const next = () => advance(w.idx + 1);
  const back = () => history.back();

  const stepValid: Record<string, boolean> = {
    safety: !!w.partner && !!w.threatened && !!w.weapons,
    recipient: partyComplete(w.recipient),
    contact: !!w.relationship && w.channels.length > 0,
    you: partyComplete(w.sender),
    checks: w.noOrderAgainstMe && w.noStopLetterFromRecipient && w.addressNotTracked && w.misuseWarningRead && w.truthful,
  };

  function buildFacts(): StopPersonalRequest | null {
    if (!Object.values(stepValid).every(Boolean) || !w.relationship) return null;
    return {
      noticeTypeSlug: "stop_contact_personal",
      stateCode: w.sender.stateCode,
      recipient: toParty(w.recipient),
      sender: toParty(w.sender),
      senderAddressIsAcpSubstitute: w.acpSubstitute,
      relationship: w.relationship,
      channels: w.channels,
      includeNextSteps: w.includeNextSteps,
      safety: { threatenedViolence: w.threatened === "yes", weaponsAccess: w.weapons === "yes" },
      attest: { noOrderAgainstMe: true, noStopLetterFromRecipient: true, addressNotTracked: true, misuseWarningRead: true, truthful: true },
    };
  }

  async function getPreview() {
    const facts = buildFacts();
    if (!facts) return;
    w.set({ loading: true, quoteError: null });
    try {
      const quote = await postStopPersonalQuote(facts.stateCode);
      const blob = await postStopPersonalPreview(facts);
      if (w.previewUrl) URL.revokeObjectURL(w.previewUrl);
      w.set({ quote, previewUrl: URL.createObjectURL(blob), loading: false });
      advance(SP_SEQUENCE.indexOf("preview"));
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
      const res = await postCheckout({ productSlug: product.slug, draft: { kind: "stop_personal", facts }, uplAcknowledged: true });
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

  const questionIdx = SP_QUESTION_STEPS.indexOf(step as (typeof SP_QUESTION_STEPS)[number]);
  const clickableThrough = (() => {
    let n = 0;
    for (const s of SP_QUESTION_STEPS) { if (stepValid[s]) n++; else break; }
    return n;
  })();

  return (
    <main className="mx-auto max-w-2xl px-6 py-14" data-hydrated={hydrated ? "1" : undefined}>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Stop harassment</p>
      <h1 className="mt-2 text-3xl font-extrabold">Tell them to stop, on the record.</h1>

      <ol className="mt-6 flex gap-2">
        {SP_QUESTION_STEPS.map((s, i) => {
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
        {step === "safety" && <StepSafety next={next} valid={stepValid.safety!} />}
        {step === "recipient" && <StepParty kind="recipient" next={next} back={back} />}
        {step === "contact" && <StepContact next={next} back={back} valid={stepValid.contact!} />}
        {step === "you" && <StepParty kind="sender" next={next} back={back} />}
        {step === "checks" && <StepChecks next={getPreview} back={back} valid={stepValid.checks!} />}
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
  const loading = useStopPersonalWizard((s) => s.loading);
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

function YesNoRow({ label, value, onChange, testid }: { label: string; value: "" | "yes" | "no"; onChange: (v: "yes" | "no") => void; testid: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-3 text-sm">
      <span>{label}</span>
      <span className="flex shrink-0 gap-3">
        {(["yes", "no"] as const).map((v) => (
          <label key={v} className="flex cursor-pointer items-center gap-1">
            <input type="radio" name={testid} checked={value === v} onChange={() => onChange(v)} data-testid={`${testid}-${v}`} className="accent-fox" />
            {v === "yes" ? "Yes" : "No"}
          </label>
        ))}
      </span>
    </div>
  );
}

function StepSafety({ next, valid }: { next: () => void; valid: boolean }) {
  const w = useStopPersonalWizard();
  const risk = w.partner === "yes" || w.threatened === "yes" || w.weapons === "yes";
  return (
    <div>
      <h2 className="text-xl font-bold">First, your safety</h2>
      <p className="mt-1 text-sm text-slate-500">A few questions so we can tell you what to watch for. Your answers don’t stop you sending the letter.</p>
      <div className="mt-4">
        <YesNoRow label="Is this person a current or former partner?" value={w.partner} onChange={(v) => w.set({ partner: v })} testid="partner" />
        <YesNoRow label="Have they threatened to hurt you or someone close to you?" value={w.threatened} onChange={(v) => w.set({ threatened: v })} testid="threatened" />
        <YesNoRow label="Do they have access to weapons?" value={w.weapons} onChange={(v) => w.set({ weapons: v })} testid="weapons" />
      </div>
      {risk && (
        <div className="mt-5 text-sm text-slate-700" data-testid="risk-warning">
          <p className="font-semibold">Please read this before you send anything.</p>
          <p className="mt-1">When someone tries to end contact with an abusive person, the danger can go up. A letter can tell
            them you are taking action. You may want to talk to an advocate first, or go straight to a protective order without
            sending a letter.</p>
          <Hotline />
          <p className="mt-3 text-sm">
            <Link href="/protective-order-kit/" className="text-fox underline" data-testid="kit-link">Free protective order kit</Link>:
            which court order usually fits, the court’s forms, and a dated log of what has happened.</p>
        </div>
      )}
      <p className="mt-6 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-900" data-testid="benefit-line">
        For many people, a clear request in writing is what makes the contact stop, and if it doesn’t, the proof of delivery
        helps you get a protective order.</p>
      <h3 className="mt-6 font-semibold">What this letter is, and isn’t</h3>
      <ul className="mt-2 space-y-1 text-sm text-slate-700">
        <li>✓ A clear, dated, written request to stop all contact, mailed certified so you can prove they received it.</li>
        <li>✓ Sent from NoticeFox’s address. Your address is never on the letter or the envelope.</li>
        <li>✗ It is <b>not a court order</b> and does not protect you on its own.</li>
        <li>✗ It can’t ask for money or property back. That needs a separate letter.</li>
      </ul>
      <Nav canNext={valid} onNext={next} nextLabel={risk ? "I understand, continue" : "Continue"} />
    </div>
  );
}

function StepContact({ next, back, valid }: { next: () => void; back: () => void; valid: boolean }) {
  const w = useStopPersonalWizard();
  const toggle = (c: (typeof CONTACT_CHANNELS)[number]) =>
    w.set({ channels: w.channels.includes(c) ? w.channels.filter((x) => x !== c) : [...w.channels, c] });
  return (
    <div>
      <h2 className="text-xl font-bold">How do you know them, and how do they contact you?</h2>
      <label className="mt-5 block text-sm font-semibold">They are…
        <select required value={w.relationship} onChange={(e) => w.set({ relationship: e.target.value as typeof w.relationship })}
          data-testid="relationship" className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal">
          <option value="">Choose one</option>
          {RELATIONSHIPS.map((r) => <option key={r} value={r}>{REL_LABEL[r]}</option>)}
        </select>
      </label>
      <p className="mt-5 text-sm font-semibold">The letter tells them to stop all of these (pick every one that applies):</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
        {CONTACT_CHANNELS.map((c) => (
          <label key={c} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={w.channels.includes(c)} onChange={() => toggle(c)} data-testid={`ch-${c}`} className="accent-fox" />
            {CH_LABEL[c]}
          </label>
        ))}
      </div>
      <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={w.includeNextSteps} onChange={(e) => w.set({ includeNextSteps: e.target.checked })}
          data-testid="next-steps" className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
        <span>Include: “If you contact me again in any way, I intend to seek a protective order and to report the contact to
          law enforcement.” Untick this if you’d rather not say it.</span>
      </label>
      <Nav canNext={valid} onNext={next} onBack={back} />
    </div>
  );
}

function StepParty({ kind, next, back }: { kind: "recipient" | "sender"; next: () => void; back: () => void }) {
  const w = useStopPersonalWizard();
  const p = kind === "recipient" ? w.recipient : w.sender;
  const set = kind === "recipient" ? w.setRecipient : w.setSender;
  return (
    <div>
      <h2 className="text-xl font-bold">{kind === "recipient" ? "Who should stop contacting you?" : "Your details"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {kind === "recipient"
          ? "Their name and an address you already know for them."
          : "Your real name and home address. Only your name goes on the letter. We keep your address on file privately so this service can’t be used anonymously against someone."}
      </p>
      <div className="mt-5 space-y-3" data-testid={`party-${kind}`}>
        <input placeholder={kind === "recipient" ? "Their full name" : "Your full name"} required minLength={2}
          value={p.name} onChange={(e) => set({ name: e.target.value })} className="w-full rounded-lg border border-slate-300 p-3" />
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
      {kind === "sender" && (
        <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" checked={w.acpSubstitute} onChange={(e) => w.set({ acpSubstitute: e.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
          <span>This is my substitute address from my state’s address confidentiality program.</span>
        </label>
      )}
      <Nav canNext={partyComplete(p)} onNext={next} onBack={back} />
    </div>
  );
}

function StepChecks({ next, back, valid }: { next: () => void; back: () => void; valid: boolean }) {
  const w = useStopPersonalWizard();
  const box = (key: "noOrderAgainstMe" | "noStopLetterFromRecipient" | "addressNotTracked" | "misuseWarningRead" | "truthful", text: React.ReactNode) => (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" checked={w[key]} onChange={(e) => w.set({ [key]: e.target.checked } as Partial<typeof w>)}
        data-testid={`chk-${key}`} className="mt-0.5 h-4 w-4 shrink-0 accent-fox" />
      <span>{text}</span>
    </label>
  );
  return (
    <div>
      <h2 className="text-xl font-bold">A few checks before we prepare it</h2>
      <p className="mt-1 text-sm text-slate-500">These keep the service from being used against the people it’s meant to help.
        If any of them isn’t true, we can’t send this letter.</p>
      <div className="mt-5 space-y-3">
        {box("noOrderAgainstMe", "This person does not have a protective or restraining order against me.")}
        {box("noStopLetterFromRecipient", "This person has not asked me, in writing, to stop contacting them.")}
        {box("addressNotTracked", "I already knew this address. I did not find it by tracking, following or searching for them.")}
        {box("truthful", "This request is genuine and the details I gave are true.")}
      </div>
      <div className="mt-6 rounded-lg border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700" data-testid="misuse-warning">
        <p className="font-semibold">Warning about misuse</p>
        <p className="mt-1">NoticeFox keeps a record of who sent every letter, including your name and address. Using this service
          to harass, threaten or intimidate someone breaks our terms. If that happens we will refuse further letters, and we
          respond to lawful requests from courts and police.</p>
        <div className="mt-3">{box("misuseWarningRead", "I have read this warning.")}</div>
      </div>
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext={valid} onNext={next} onBack={back} nextLabel="Preview my letter — free" />
    </div>
  );
}

function Preview({ back, onCheckout }: { back: () => void; onCheckout: () => void }) {
  const w = useStopPersonalWizard();
  const product = w.quote?.products[0];
  const [ack, setAck] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => { if (w.previewUrl) setZoomed(true); }, [w.previewUrl]);
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Preview</p>
      <h2 className="mt-2 text-2xl font-extrabold">Here’s your letter.</h2>
      <p className="mt-1 text-sm text-slate-500">
        We mail it certified from NoticeFox’s address, so your address never appears, and keep the proof of delivery.
      </p>
      {w.previewUrl && (
        <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
          <iframe src={w.previewUrl} title="Letter preview" tabIndex={-1} className="pointer-events-none h-[380px] w-full bg-slate-100" />
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-3 py-2">
            <a href={w.previewUrl} download="noticefox-stop-contact.pdf" data-testid="preview-download-inline"
              className="text-sm font-semibold text-fox hover:underline">Download PDF</a>
            <button type="button" onClick={() => setZoomed(true)} data-testid="preview-expand"
              className="text-sm font-semibold text-fox hover:underline">View full size</button>
          </div>
        </div>
      )}
      {w.quoteError && <p className="mt-3 text-sm text-red-600" data-testid="checkout-error">{w.quoteError}</p>}
      <LegalAcknowledgment checked={ack} onChange={setAck} />
      <button onClick={onCheckout} disabled={!ack || w.loading || !product} data-testid="checkout"
        className="mt-6 w-full rounded-lg bg-fox py-3 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40">
        {w.loading ? "Taking you to checkout…" : `Send it certified — ${product ? centsToUsd(product.priceCents) : ""}`}
      </button>
      <p className="mt-2 text-center text-xs text-slate-500">Includes the evidence pack. Nothing is mailed until payment clears.</p>
      <button onClick={back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">Edit my answers</button>
      <Hotline />
      <PreviewModal open={zoomed} url={w.previewUrl} onClose={() => setZoomed(false)} title="Your stop-contact letter" filename="noticefox-stop-contact.pdf" />
    </div>
  );
}
