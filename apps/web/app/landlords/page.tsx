import Link from "next/link";
export const metadata = {
  title: "Landlord Notices, Served Right — NoticeFox",
  description: "State-correct tenant notices sent certified with proof of mailing. Notice to vacate, pay-or-quit — procedurally correct, or your eviction can be dismissed.",
};

export default function LandlordsLanding() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">For landlords</p>
      <h1 className="mt-4 text-5xl font-extrabold leading-tight">
        Serve it wrong,<br /><span className="text-fox">lose the eviction.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-slate-600">
        Every state prescribes exactly what a tenant notice must say, how many days it must give,
        and how it must be delivered. NoticeFox generates the notice your state requires and sends
        it with proof — so procedure is never the reason you lose.
      </p>
      <ul className="mt-8 max-w-xl space-y-3 text-slate-700">
        <li>✓ The correct notice type and timing for your state</li>
        <li>✓ Valid delivery method — including when certified mail alone isn’t enough</li>
        <li>✓ Evidence pack for court: notice, tracking, affidavit of mailing</li>
      </ul>
      <div className="mt-10">
        <Link href="/wizard/landlord/" className="rounded-lg bg-fox px-8 py-4 text-lg font-semibold text-white hover:bg-fox-dark">
          See when your state opens
        </Link>
      </div>
      <p className="mt-14 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice.
        <Link href="/get-paid/" className="ml-2 underline">Owed money instead?</Link>
      </p>
    </main>
  );
}
