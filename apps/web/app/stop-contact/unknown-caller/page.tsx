import Link from "next/link";
export const metadata = { title: "Stop Debt Collector Calls When You Don’t Know Who’s Calling — NoticeFox" };

// For people getting collection calls who don't know the agency or its address yet.
// Free guidance that leads back to the certified stop letter once they have an address.
// Sources (checked 2026-12-21): 12 CFR 1006.14(h) (a collector must not use a medium
// the person asked it not to use; CFPB's own example is "stop calling");
// 12 CFR 1006.34 (validation notice, incl. the collector's name and mailing address,
// within 5 days of the first communication); FTC Do Not Call FAQ (debt collection calls
// are not covered by the Registry).
export default function UnknownCaller() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-14">
      <p className="text-sm font-bold uppercase tracking-widest text-fox">Debt collector calls</p>
      <h1 className="mt-2 text-3xl font-extrabold">Getting calls and don’t know who they are?</h1>
      <p className="mt-3 text-slate-600">A stop letter needs a mailing address, so you can’t send one yet. Here’s how to stop
        the calls now and get the address.</p>

      <h2 className="mt-8 text-xl font-bold">1. On the next call, say this</h2>
      <blockquote className="mt-3 rounded-lg border-l-4 border-fox bg-white p-4 text-slate-800" data-testid="call-script">
        “Stop calling me. Contact me only in writing. What is your company’s name and mailing address, and what account is this
        about?”
      </blockquote>
      <p className="mt-3 text-sm text-slate-700">Under federal debt collection rules, once you tell a debt collector not to contact
        you a certain way, such as by phone, it has to stop using that way. Write down the date, the time, the number that called
        and what they said.</p>

      <h2 className="mt-8 text-xl font-bold">2. Watch your mail</h2>
      <p className="mt-2 text-sm text-slate-700">A debt collector has to send you a written notice within 5 days of first contacting
        you. It shows the company’s name and mailing address and the account. That’s the address for your stop letter.</p>

      <h2 className="mt-8 text-xl font-bold">3. Send the stop letter</h2>
      <p className="mt-2 text-sm text-slate-700">This is the strongest step. A spoken request stops one way of contacting you and is
        hard to prove. A written stop request under the Fair Debt Collection Practices Act makes them stop <b>all</b> contact, and
        certified mail proves they got it.</p>
      <Link href="/wizard/stop-collector/" data-testid="start-collector-letter"
        className="mt-4 inline-block rounded-lg bg-fox px-6 py-3 font-bold text-white">I have their address: start my letter</Link>

      <h2 className="mt-10 text-xl font-bold">If they won’t say who they are</h2>
      <p className="mt-2 text-sm text-slate-700">A real debt collector has to identify itself. If a caller won’t give a company name
        and address, it may be a scam: don’t pay and don’t confirm personal details. You can report it to the{" "}
        <a href="https://www.consumerfinance.gov/complaint/" target="_blank" rel="noopener noreferrer" className="text-fox underline">Consumer
        Financial Protection Bureau</a> and the{" "}
        <a href="https://reportfraud.ftc.gov/" target="_blank" rel="noopener noreferrer" className="text-fox underline">FTC</a>.</p>

      <h2 className="mt-8 text-xl font-bold">What about the Do Not Call Registry?</h2>
      <p className="mt-2 text-sm text-slate-700" data-testid="dnc-note">It’s free and worth doing, but it only stops sales calls.
        Debt collection calls are allowed even if your number is on it. Sign up at{" "}
        <a href="https://www.donotcall.gov/" target="_blank" rel="noopener noreferrer" className="text-fox underline">DoNotCall.gov</a>{" "}
        or call 1-888-382-1222 from the phone you want to register.</p>

      <p className="mt-10 text-xs text-slate-400">NoticeFox is not a law firm and does not provide legal advice.</p>
    </main>
  );
}
