import Link from "next/link";
export const metadata = { title: "Start a Letter — NoticeFox" };

export default function WizardChooser() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-2 text-3xl font-extrabold">What do you need to send?</h1>
      <div className="mt-8 space-y-4">
        <Link href="/wizard/invoice/" className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">Someone owes me money</p>
          <p className="text-sm text-slate-500">Demand letter for an unpaid invoice — sent certified with court-ready proof</p>
        </Link>
        <Link href="/wizard/landlord/" className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">I’m a landlord with a tenant issue</p>
          <p className="text-sm text-slate-500">Pay-or-quit and rent-demand notices, correct for all 50 states + DC</p>
        </Link>
        <Link href="/stop-contact/" className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">I want someone to stop contacting me</p>
          <p className="text-sm text-slate-500">A written stop request to a debt collector, sent certified with proof</p>
        </Link>
      </div>
    </main>
  );
}
