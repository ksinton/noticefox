import Link from "next/link";
import AttorneyWaitlist from "@/components/AttorneyWaitlist";
export const metadata = { title: "Letters That Need a Lawyer — NoticeFox" };

// Attorney tier (ARCHITECTURE.md §18.7). Static page plus a waitlist until a partner
// firm is signed. We don't refer to a specific lawyer, take a fee, or read anyone's case.
export default function AttorneyLetters() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-2 text-3xl font-extrabold">Some letters need a lawyer</h1>
      <p className="mt-3 text-slate-600">Our letters are templates for situations where the law spells out what to say. These don’t
        work that way. A letter that gets them wrong can hurt your case or expose you to a counterclaim, so we don’t send them.</p>

      <ul className="mt-6 space-y-3 text-sm text-slate-700" data-testid="lawyer-matters">
        <li><b>Copyright or takedown notices</b>: someone copied your work, or says you copied theirs.</li>
        <li><b>Trademark</b>: a name, logo or brand that’s too close to yours.</li>
        <li><b>Defamation</b>: someone said or published false things about you, or says you did.</li>
        <li><b>Non-compete, non-solicitation or confidentiality agreements</b>.</li>
        <li><b>Anything already in court</b>, or where you’ve been served with papers.</li>
        <li><b>Criminal, immigration, divorce or custody matters</b>.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Where to get help now</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        <li>Your state bar’s <b>lawyer referral service</b> can connect you with a lawyer, often with a low-cost first consultation.</li>
        <li>If money is tight, <a href="https://www.lawhelp.org/" target="_blank" rel="noopener noreferrer" className="text-fox underline">LawHelp.org</a>{" "}
          lists free legal aid near you.</li>
        <li>For a debt collector, a harassing person or a business that wronged you, <Link href="/stop-contact/" className="text-fox underline">we
          can help</Link>.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">Join the waitlist</h2>
      <p className="mt-2 text-sm text-slate-600">We’re looking for law firms to send these letters at a fixed, upfront price. Leave your
        email and we’ll tell you when it’s ready in your state. We’ll only email you about this.</p>
      <AttorneyWaitlist />

      <p className="mt-10 text-xs text-slate-400">NoticeFox is not a law firm and does not provide legal advice. Joining the waitlist
        doesn’t make anyone your lawyer.</p>
    </main>
  );
}
