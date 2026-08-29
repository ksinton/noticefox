export default function HowItWorks() {
  const steps = [
    ["Answer five questions", "State, situation, who owes you, how much, since when."],
    ["See your verdict", "The exact notice type, the legally valid delivery method, and your deadline."],
    ["Preview everything", "Your letter and a sample evidence pack — before you pay a cent."],
    ["We send it certified", "$19.99 including the evidence pack: letter, USPS tracking, affidavit of mailing."],
  ] as const;
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-4xl font-extrabold">How NoticeFox works</h1>
      <ol className="mt-10 space-y-6">
        {steps.map(([t, d], i) => (
          <li key={t} className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-bold">
              <span className="mr-2 text-fox">{i + 1}.</span>{t}
            </p>
            <p className="mt-1 text-slate-600">{d}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
