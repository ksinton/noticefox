// Adds an admin who can sign in to the admin console. Run from the repo root:
//   pnpm --filter @noticefox/api admin:create you@example.com "Your Name"
// Their first sign-in (email link) walks them through adding an authenticator app.
// Kept as a script, not a migration, so no admin email is ever committed.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exec, queryOne, closePool, type RowDataPacket } from "@noticefox/db";

try { process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), "../../../.env")); } catch { /* env from the shell */ }

const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ").trim();
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name) {
  console.error('Usage: pnpm --filter @noticefox/api admin:create you@example.com "Your Name"');
  process.exit(1);
}
const e = email.trim().toLowerCase();
const existing = await queryOne<RowDataPacket & { id: number; revoked_at: Date | null }>("SELECT id, revoked_at FROM admin_users WHERE email = ?", [e]);
if (existing && !existing.revoked_at) {
  console.log(`${e} is already an admin (id ${existing.id}).`);
} else if (existing) {
  await exec("UPDATE admin_users SET revoked_at = NULL, name = ? WHERE id = ?", [name, existing.id]);
  console.log(`Re-enabled admin ${e} (id ${existing.id}).`);
} else {
  const r = await exec("INSERT INTO admin_users (email, name) VALUES (?, ?)", [e, name]);
  console.log(`Created admin ${e} (id ${r.insertId}). Sign in at the admin console with this email.`);
}
await closePool();
