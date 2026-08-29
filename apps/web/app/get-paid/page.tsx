import Link from "next/link";
export const metadata = {
  title: "Get Paid: Send a Certified Demand Letter Online — NoticeFox",
  description: "Turn an unpaid invoice into a formal demand letter — correct for your state, sent certified mail, with delivery proof a court will accept. $19.99.",
};

export default function GetPaidLanding() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">For freelancers & small business</p>
      <h1 className="mt-4 text-5xl font-extrabold leading-tight">
        Your invoice is 60 days late.<br /><span className="text-fox">Make it their problem.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-slate-600">
        A formal demand letter, sent by certified mail with tracked delivery and an affidavit of
        mailing, tells a non-paying client one thing: you’re prepared to go further. Most disputes
        settle right here — for $19.99, not a $600 attorney letter.
      </p>
      <ul className="mt-8 max-w-xl space-y-3 text-slate-700">
        <li>✓ Written for your situation, correct for the recipient’s state</li>
        <li>✓ Certified mail + electronic return receipt — delivery is a matter of record</li>
        <li>✓ Court-ready evidence pack if you ever need small claims</li>
      </ul>
      <div className="mt-10">
        <Link href="/wizard/invoice/" className="rounded-lg bg-fox px-8 py-4 text-lg font-semibold text-white hover:bg-fox-dark">
          Start my letter — free preview
        </Link>
      </div>
      <p className="mt-14 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice. First-party debts only.
        <Link href="/landlords/" className="ml-2 underline">Landlord?</Link>
      </p>
    </main>
  );
}
