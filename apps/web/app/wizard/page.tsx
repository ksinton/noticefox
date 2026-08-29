"use client";
// W1 Wizard — placeholder shell; steps land in week 1 build-out.
import { useState } from "react";

export default function Wizard() {
  const [step] = useState(1);
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-extrabold">Let’s get you paid.</h1>
      <p className="mt-3 text-slate-600">
        Five quick questions. No account needed until you decide to send.
      </p>
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        <p className="text-sm font-semibold text-fox">Step {step} of 5</p>
        <p className="mt-4 text-slate-500">Wizard steps arrive here next.</p>
      </div>
    </main>
  );
}
