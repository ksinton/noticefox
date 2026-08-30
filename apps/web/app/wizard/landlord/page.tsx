import Link from "next/link";
export const metadata = { title: "Landlord Notices — NoticeFox" };

// Gated: landlord notices are statutory instruments; this flow opens once the
// first five states' rules are researched and loaded into the compliance library.
export default function LandlordWizard() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox for landlords</p>
      <h1 className="mt-2 text-3xl font-extrabold">Landlord notices are almost ready.</h1>
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8">
        <p className="text-slate-600">
          Notices to vacate and pay-or-quit notices are governed by strict state-specific rules —
          content, timing, and delivery method. We’re loading those rules state by state so every
          notice we send is procedurally correct, because a botched notice can void an eviction.
        </p>
        <div className="mt-5 space-y-2 text-sm">
          {[
            ["Texas", "3-Day Notice to Vacate", "Full service — we generate and mail it certified"],
            ["Florida", "3-Day Notice (statutory form)", "Full service — we generate and mail it certified"],
            ["Illinois", "5-Day Notice", "Full service — certified mail with return receipt is valid service"],
            ["California", "3-Day Pay Rent or Quit", "Prepare & guide — CA law requires in-person or post-and-mail service; we generate the notice, service instructions, and proof-of-service form"],
            ["New York", "14-Day Rent Demand", "Prepare & guide — NY law requires personal/substituted/conspicuous service; we generate the demand, instructions, and affidavit"],
          ].map(([st, doc, mode]) => (
            <div key={st} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <p className="font-semibold">{st} — {doc}</p>
              <p className="text-slate-500">{mode}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          The notice content and deadlines above are live in our rules engine now; the
          landlord wizard opens shortly.
        </p>
        <a href="mailto:kimsinton@gmail.com?subject=NoticeFox%20landlord%20waitlist"
          className="mt-6 inline-block rounded-lg bg-fox px-6 py-3 font-semibold text-white hover:bg-fox-dark">
          Join the waitlist
        </a>
      </div>
      <p className="mt-4 text-xs text-slate-400">
        Have an unpaid invoice instead?{" "}
        <Link href="/wizard/invoice/" className="underline hover:text-fox">Switch to a demand letter</Link>
      </p>
    </main>
  );
}
