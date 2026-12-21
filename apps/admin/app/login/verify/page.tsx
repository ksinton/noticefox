"use client";
// AD1 Login, steps 2 and 3: the emailed link opens here; enter the authenticator
// code (first sign-in: add NoticeFox to the authenticator app first).
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { adminApi } from "@/lib/api";
import Shell from "@/components/Shell";

export default function Verify() {
  const [challenge, setChallenge] = useState<string | null>(null);
  const [enrol, setEnrol] = useState<null | { secret: string; otpauthUrl: string }>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;        // the link is single-use: never spend it twice
    started.current = true;
    const token = new URLSearchParams(location.search).get("token");
    history.replaceState(null, "", "/login/verify/");   // keep the token out of history
    if (!token) { setErr("This page needs the link from your sign-in email."); return; }
    adminApi.verify(token).then(async (r) => {
      setChallenge(r.challenge); setEnrol(r.enrol);
      if (r.enrol) setQr(await QRCode.toDataURL(r.enrol.otpauthUrl, { margin: 1, width: 200 }));
    }).catch((e) => setErr((e as Error).message));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true); setErr(null);
    try { await adminApi.code(challenge, code); location.assign("/"); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <Shell>
      <p className="text-sm font-bold uppercase tracking-widest text-fox-light">NoticeFox Admin</p>
      <h1 className="mt-2 text-2xl font-bold">{enrol ? "Set up your authenticator" : "Enter your code"}</h1>
      {enrol && (
        <div className="mt-4 space-y-3 text-sm text-white/80" data-testid="enrol">
          <p>First sign-in: add NoticeFox to an authenticator app (Google Authenticator, 1Password, Authy…). Scan this code, or type the key by hand.</p>
          {qr && <img src={qr} alt="Authenticator QR code" className="rounded bg-white p-2" width={200} height={200} />}
          <p className="break-all font-mono text-xs" data-testid="totp-secret">{enrol.secret}</p>
        </div>
      )}
      {challenge && (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="6-digit code" data-testid="totp-code"
            className="w-full rounded-lg border border-white/20 bg-white/10 p-3 text-center text-xl tracking-[0.4em] text-white placeholder:text-base placeholder:tracking-normal placeholder:text-white/40" />
          <button disabled={busy || code.length !== 6} className="w-full rounded-lg bg-fox py-3 font-semibold hover:bg-fox-light hover:text-fox-dark disabled:opacity-50">
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
      )}
      {err && <p className="mt-4 text-sm text-red-300" data-testid="verify-error">{err} <a href="/" className="underline">Start again</a></p>}
    </Shell>
  );
}
