"use client";
// Post-payment landing. Polls /v1/checkout/:ref/status until the letter is
// fulfilled (or failed), then clears the wizard so a refresh can't re-buy.
import { useEffect, useState } from "react";
import Link from "next/link";
import { centsToUsd } from "@noticefox/shared";
import type { CheckoutStatusResponse } from "@noticefox/shared";
import { getCheckoutStatus } from "@/lib/api";

export default function CheckoutSuccess() {
  const [status, setStatus] = useState<CheckoutStatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ref, setRef] = useState<string>("");

  useEffect(() => {
    const r = new URLSearchParams(window.location.search).get("ref") ?? "";
    setRef(r);
    if (!r) { setError("Missing order reference."); return; }
    let stop = false;
    let attempts = 0;
    const tick = async () => {
      if (stop) return;
      try {
        const s = await getCheckoutStatus(r);
        setStatus(s);
        if (s.status === "fulfilled" || s.status === "failed") {
          try { sessionStorage.removeItem("nf-wizard"); sessionStorage.removeItem("nf-landlord-wizard"); } catch { /* ignore */ }
          return;
        }
      } catch (e) { setError((e as Error).message); }
      if (++attempts < 60) setTimeout(tick, 1500);
    };
    void tick();
    return () => { stop = true; };
  }, []);

  const done = status?.status === "fulfilled";
  const failed = status?.status === "failed";
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      {status?.testMode && (
        <p className="mt-4 rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900" data-testid="test-mode-banner">
          Test mode — no card was charged and nothing was physically mailed.
        </p>
      )}
      <h1 className="mt-3 text-3xl font-extrabold" data-testid="success-title">
        {done ? "Done. It’s on its way." : failed ? "Something went wrong." : "Payment received — preparing your letter…"}
      </h1>
      <p className="mt-3 text-slate-600" data-testid="status-message">{status?.message ?? (error ?? "One moment…")}</p>
      {!done && !failed && !error && (
        <div className="mt-6 h-2 w-full overflow-hidden rounded bg-slate-200">
          <div className="h-2 w-1/3 animate-pulse rounded bg-fox" />
        </div>
      )}
      {status && (
        <dl className="mt-8 space-y-2 text-sm">
          <div className="flex justify-between border-b border-slate-100 pb-2"><dt className="text-slate-500">Order</dt><dd className="font-mono">{ref}</dd></div>
          <div className="flex justify-between border-b border-slate-100 pb-2"><dt className="text-slate-500">Amount</dt><dd className="font-semibold">{centsToUsd(status.amountCents)}</dd></div>
          {status.email && <div className="flex justify-between border-b border-slate-100 pb-2"><dt className="text-slate-500">Receipt to</dt><dd>{status.email}</dd></div>}
          {status.letterId && <div className="flex justify-between border-b border-slate-100 pb-2"><dt className="text-slate-500">Letter</dt><dd>#{status.letterId}</dd></div>}
        </dl>
      )}
      {done && (
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <p className="font-semibold">What happens next</p>
          <p className="mt-2 text-slate-600">
            Your receipt and a copy of the exact document are in your inbox. Keep them — together with the tracking record they are your proof.
            Most people hear back within a few days of the letter being signed for.
          </p>
        </div>
      )}
      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Home</Link>
        <Link href="/wizard" className="rounded-lg bg-fox px-5 py-2.5 font-semibold text-white hover:bg-fox-dark">Send another</Link>
      </div>
    </main>
  );
}
