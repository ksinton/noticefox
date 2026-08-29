"use client";
// W1 Wizard + W2 Verdict panel. Five steps, no account required.
// State lives in the Zustand store; the only API call is the final quote.
import { US_STATES, centsToUsd } from "@noticefox/shared";
import { postQuote } from "@/lib/api";
import { useWizard, amountToCents } from "@/lib/store";

const STEPS = ["Situation", "State", "Amount", "Timeline", "Confirm"] as const;

export default function Wizard() {
  const w = useWizard();

  async function getVerdict() {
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
      w.set({ quote, step: 6, loading: false });
    } catch (e) {
      w.set({ quoteError: (e as Error).message, loading: false });
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-2 text-3xl font-extrabold">Let’s get you paid.</h1>

      {w.step <= 5 && (
        <ol className="mt-6 flex gap-2">
          {STEPS.map((label, i) => (
            <li
              key={label}
              className={`flex-1 rounded-full py-1 text-center text-xs font-semibold ${
                i + 1 < w.step ? "bg-fox text-white"
                : i + 1 === w.step ? "bg-fox-light text-fox-dark"
                : "bg-slate-200 text-slate-500"
              }`}
            >
              {label}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        {w.step === 1 && <StepSituation />}
        {w.step === 2 && <StepState />}
        {w.step === 3 && <StepAmount />}
        {w.step === 4 && <StepTimeline />}
        {w.step === 5 && <StepConfirm onSubmit={getVerdict} />}
        {w.step === 6 && <Verdict />}
      </div>

      <p className="mt-8 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice.
      </p>
    </main>
  );
}

function Nav({ canNext, onNext, nextLabel = "Continue" }: { canNext: boolean; onNext?: () => void; nextLabel?: string }) {
  const w = useWizard();
  return (
    <div className="mt-8 flex justify-between">
      {w.step > 1 ? (
        <button onClick={w.back} className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">
          Back
        </button>
      ) : <span />}
      <button
        onClick={onNext ?? w.next}
        disabled={!canNext || w.loading}
        className="rounded-lg bg-fox px-6 py-2.5 font-semibold text-white enabled:hover:bg-fox-dark disabled:opacity-40"
      >
        {w.loading ? "Checking…" : nextLabel}
      </button>
    </div>
  );
}

function StepSituation() {
  const w = useWizard();
  const options = [
    { slug: "demand_letter_invoice", title: "Someone owes me money", sub: "Unpaid invoice, freelance work, services rendered", live: true },
    { slug: "notice_to_vacate", title: "I need a tenant to move out", sub: "Notice to vacate — coming soon", live: false },
    { slug: "late_rent", title: "My tenant is late on rent", sub: "Pay-or-quit notice — coming soon", live: false },
  ];
  return (
    <div>
      <h2 className="text-xl font-bold">What’s the situation?</h2>
      <div className="mt-5 space-y-3">
        {options.map((o) => (
          <button
            key={o.slug}
            disabled={!o.live}
            onClick={() => w.set({ noticeTypeSlug: o.slug })}
            className={`w-full rounded-lg border p-4 text-left disabled:opacity-40 ${
              w.noticeTypeSlug === o.slug ? "border-fox bg-fox/5" : "border-slate-200 hover:border-fox-light"
            }`}
          >
            <p className="font-semibold">{o.title}</p>
            <p className="text-sm text-slate-500">{o.sub}</p>
          </button>
        ))}
      </div>
      <Nav canNext={!!w.noticeTypeSlug} />
    </div>
  );
}

function StepState() {
  const w = useWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">Where does the other party live or do business?</h2>
      <p className="mt-1 text-sm text-slate-500">Their state decides the rules your notice must follow.</p>
      <select
        value={w.stateCode}
        onChange={(e) => w.set({ stateCode: e.target.value })}
        className="mt-5 w-full rounded-lg border border-slate-300 p-3"
      >
        <option value="">Select a state…</option>
        {US_STATES.map((s) => (
          <option key={s.code} value={s.code}>{s.name}</option>
        ))}
      </select>
      <Nav canNext={!!w.stateCode} />
    </div>
  );
}

function StepAmount() {
  const w = useWizard();
  const cents = amountToCents(w.amountDollars);
  return (
    <div>
      <h2 className="text-xl font-bold">How much are you owed?</h2>
      <div className="mt-5 flex items-center gap-2">
        <span className="text-2xl font-bold text-slate-400">$</span>
        <input
          inputMode="decimal"
          placeholder="3,200.00"
          value={w.amountDollars}
          onChange={(e) => w.set({ amountDollars: e.target.value })}
          className="w-full rounded-lg border border-slate-300 p-3 text-lg"
        />
      </div>
      <label className="mt-5 block text-sm font-semibold">What was it for?</label>
      <input
        placeholder="Website design work, March invoice"
        value={w.description}
        onChange={(e) => w.set({ description: e.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3"
      />
      {w.amountDollars && cents === null && (
        <p className="mt-2 text-sm text-red-600">Enter a valid dollar amount.</p>
      )}
      <Nav canNext={cents !== null && w.description.trim().length > 2} />
    </div>
  );
}

function StepTimeline() {
  const w = useWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">When was payment due?</h2>
      <input
        type="date"
        value={w.dueDate}
        onChange={(e) => w.set({ dueDate: e.target.value })}
        className="mt-5 w-full rounded-lg border border-slate-300 p-3"
      />
      <label className="mt-5 block text-sm font-semibold">Invoice or reference number <span className="font-normal text-slate-400">(optional)</span></label>
      <input
        placeholder="INV-0042"
        value={w.invoiceRef}
        onChange={(e) => w.set({ invoiceRef: e.target.value })}
        className="mt-2 w-full rounded-lg border border-slate-300 p-3"
      />
      <Nav canNext={!!w.dueDate} />
    </div>
  );
}

function StepConfirm({ onSubmit }: { onSubmit: () => void }) {
  const w = useWizard();
  return (
    <div>
      <h2 className="text-xl font-bold">One legal requirement</h2>
      <p className="mt-2 text-sm text-slate-600">
        NoticeFox can only send notices about debts owed <b>directly to you or your business</b>.
        Collecting on behalf of someone else is regulated debt collection, which we don’t do.
      </p>
      <label className="mt-5 flex items-start gap-3 rounded-lg border border-slate-200 p-4">
        <input
          type="checkbox"
          checked={w.firstPartyAttested}
          onChange={(e) => w.set({ firstPartyAttested: e.target.checked })}
          className="mt-1 h-5 w-5 accent-fox"
        />
        <span className="text-sm">
          This money is owed directly to me or my own business — I’m not collecting for a third party.
        </span>
      </label>
      {w.quoteError && <p className="mt-3 text-sm text-red-600">{w.quoteError}</p>}
      <Nav canNext={w.firstPartyAttested} onNext={onSubmit} nextLabel="Get my verdict — free" />
    </div>
  );
}

function Verdict() {
  const w = useWizard();
  const q = w.quote;
  if (!q) return null;
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Your verdict</p>
      <h2 className="mt-2 text-2xl font-extrabold">{q.noticeType}</h2>
      <div className="mt-5 space-y-3 text-sm">
        <Row label="State rules applied" value={q.state} />
        <Row label="Valid delivery method" value={q.serviceMethod} />
        {q.minNoticeDays > 0 && q.earliestActionDate && (
          <Row label="Earliest legal next step" value={`${q.earliestActionDate} (${q.minNoticeDays}-day notice period)`} />
        )}
        {q.statuteCite && <Row label="Governing statute" value={q.statuteCite} />}
      </div>

      <div className="mt-6 rounded-lg bg-fox-dark p-5 text-white">
        {q.products.map((p, i) => (
          <div key={p.slug} className={`flex items-center justify-between ${i > 0 ? "mt-3 border-t border-white/10 pt-3" : ""}`}>
            <div>
              <p className="font-semibold">{p.name}</p>
              {p.slug === "letter_evidence" && (
                <p className="text-xs text-fox-light">Letter + USPS tracking + affidavit of mailing — what you hand a judge</p>
              )}
            </div>
            <p className="text-lg font-extrabold">{centsToUsd(p.priceCents)}</p>
          </div>
        ))}
      </div>

      <button
        disabled
        title="Preview arrives in the next build"
        className="mt-6 w-full rounded-lg bg-fox py-3 font-semibold text-white opacity-50"
      >
        Preview my letter (next build)
      </button>
      <button onClick={w.back} className="mt-3 w-full rounded-lg border border-slate-300 py-2.5 font-semibold hover:border-fox">
        Edit my answers
      </button>
      <p className="mt-4 text-xs text-slate-400">{q.disclaimer}</p>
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
