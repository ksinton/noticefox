// AD1 Login — placeholder; magic link + TOTP + passkeys land in week 2.
export default function AdminLogin() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="w-96 rounded-xl border border-white/10 bg-white/5 p-8">
        <p className="text-sm font-bold uppercase tracking-widest text-fox-light">
          NoticeFox Admin
        </p>
        <h1 className="mt-2 text-2xl font-bold">Sign in</h1>
        <p className="mt-4 text-sm text-white/60">
          Magic-link + TOTP login arrives in the week-2 build. This deploy
          proves the pipeline.
        </p>
      </div>
    </main>
  );
}
