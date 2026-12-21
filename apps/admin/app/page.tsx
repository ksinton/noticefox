"use client";
// AD1 Login (step 1: email a sign-in link) and, once signed in, the console home.
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/api";
import Shell from "@/components/Shell";

export default function AdminHome() {
  const [me, setMe] = useState<{ email: string; name: string } | null | undefined>(undefined);
  useEffect(() => { adminApi.me().then(setMe).catch(() => setMe(null)); }, []);

  if (me === undefined) return <Shell><p className="text-white/60">Loading…</p></Shell>;
  if (me === null) return <Login />;
  return (
    <Shell>
      <p className="text-sm text-white/60">Signed in as {me.email}</p>
      <h1 className="mt-2 text-2xl font-bold">Admin console</h1>
      <ul className="mt-6 space-y-2">
        <li><a href="/settings/" className="text-fox-light underline" data-testid="nav-settings">Settings: return address</a></li>
      </ul>
      <button onClick={() => adminApi.logout().finally(() => location.reload())}
        className="mt-8 rounded-lg border border-white/20 px-4 py-2 text-sm hover:border-white/50">Sign out</button>
    </Shell>
  );
}

function Login() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { setMsg((await adminApi.requestLink(email)).message); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <Shell>
      <p className="text-sm font-bold uppercase tracking-widest text-fox-light">NoticeFox Admin</p>
      <h1 className="mt-2 text-2xl font-bold">Sign in</h1>
      {msg ? <p className="mt-4 text-sm text-white/80" data-testid="link-sent">{msg}</p> : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
            data-testid="admin-email" className="w-full rounded-lg border border-white/20 bg-white/10 p-3 text-white placeholder:text-white/40" />
          <button disabled={busy} className="w-full rounded-lg bg-fox py-3 font-semibold hover:bg-fox-light hover:text-fox-dark disabled:opacity-50">
            {busy ? "Sending…" : "Email me a sign-in link"}
          </button>
          {err && <p className="text-sm text-red-300">{err}</p>}
        </form>
      )}
    </Shell>
  );
}
