import Link from "next/link";
export const metadata = { title: "Checkout cancelled — NoticeFox" };
export default function Page() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">NoticeFox</p>
      <h1 className="mt-3 text-3xl font-extrabold">No charge — your answers are saved.</h1>
      <p className="mt-3 text-slate-600">Nothing was sent. Pick up where you left off whenever you’re ready.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/wizard/invoice" className="rounded-lg bg-fox px-5 py-2.5 font-semibold text-white hover:bg-fox-dark">Back to my letter</Link>
        <Link href="/wizard/landlord" className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold hover:border-fox">Back to my notice</Link>
      </div>
    </main>
  );
}
