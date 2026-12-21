import Link from "next/link";
export const metadata = { title: "Stop-Contact Letters — NoticeFox" };

// The fixed list of letter types (ARCHITECTURE.md §18.1). The customer picks the
// type; nothing here reads their story and picks a legal theory for them.
export default function StopContactChooser() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-2 text-3xl font-extrabold">What do you need to send?</h1>
      <p className="mt-2 text-slate-600">Pick the letter that matches your situation. We mail it certified and keep the proof.</p>
      <div className="mt-8 space-y-4">
        <Link href="/wizard/stop-collector/" data-testid="choose-stop-collector"
          className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">A debt collector</p>
          <p className="text-sm text-slate-500">Your written request to stop contacting you, under the Fair Debt Collection Practices Act</p>
        </Link>
        <Link href="/stop-contact/unknown-caller/" data-testid="choose-unknown-caller"
          className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">Collection calls, and I don’t know who’s calling</p>
          <p className="text-sm text-slate-500">Free: what to say to stop the calls now, and how to get the address for a stop letter</p>
        </Link>
        <Link href="/wizard/stop-harassment/" data-testid="choose-stop-personal"
          className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">Someone harassing or threatening me</p>
          <p className="text-sm text-slate-500">A written request to stop all contact, mailed certified from our address so yours stays private</p>
        </Link>
        <Link href="/wizard/presuit/" data-testid="choose-presuit"
          className="block rounded-xl border border-slate-200 bg-white p-6 hover:border-fox">
          <p className="text-lg font-bold">A business that wronged me (CA, MA, TX)</p>
          <p className="text-sm text-slate-500">The written notice California, Massachusetts and Texas consumer laws require before you can sue, with a deadline reminder</p>
        </Link>
      </div>
      <p className="mt-6 text-sm text-slate-600">Need a court order instead? Our{" "}
        <Link href="/protective-order-kit/" data-testid="choose-protective-kit" className="text-fox underline">free protective order kit</Link>{" "}
        points you to the right court forms and builds a dated log of what has happened.</p>
      <p className="mt-8 text-xs text-slate-400">
        Copyright, trademark, defamation or non-compete matters need a lawyer; we don’t send those letters.{" "}
        <Link href="/attorney-letters/" data-testid="attorney-link" className="underline">Where to get help</Link>.
        NoticeFox is not a law firm and does not provide legal advice.
      </p>
    </main>
  );
}
