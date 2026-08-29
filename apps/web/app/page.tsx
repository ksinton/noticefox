import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-4 text-5xl font-extrabold leading-tight">
        Someone owes you money?
        <br />
        <span className="text-fox">Send it certified.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-slate-600">
        NoticeFox turns “my client didn’t pay me” into a formal demand letter —
        correct for your state, sent by certified mail, with delivery proof a
        court will accept. Two minutes. $19.99.
      </p>
      <div className="mt-10 flex gap-4">
        <Link
          href="/wizard/invoice/"
          className="rounded-lg bg-fox px-6 py-3 font-semibold text-white hover:bg-fox-dark"
        >
          Start my letter — free preview
        </Link>
        <Link
          href="/how-it-works/"
          className="rounded-lg border border-slate-300 px-6 py-3 font-semibold hover:border-fox"
        >
          How it works
        </Link>
      </div>
      <p className="mt-16 text-xs text-slate-400">
        NoticeFox is not a law firm and does not provide legal advice.
      </p>
    </main>
  );
}
