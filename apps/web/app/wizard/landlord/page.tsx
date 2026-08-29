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
        <p className="mt-4 text-slate-600">
          Launching first: <b>Texas, Florida, California, New York, Illinois.</b>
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
