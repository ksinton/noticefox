// Admin login: magic link -> authenticator-app code -> 8-hour session cookie.
// ARCHITECTURE.md §11 and §14. Every step is single-use, hashed at rest, and
// rate-limited at the route; repeated wrong codes lock the account for 15 minutes.
import { createHmac, randomBytes } from "node:crypto";
import { queryOne, exec, type RowDataPacket } from "@noticefox/db";
import { encrypt, decrypt } from "./pii.js";
import { newTotpSecret, verifyTotp, otpauthUrl, totpStep } from "./totp.js";

export const ADMIN_SESSION_HOURS = 8;
const MAGIC_LINK_MINUTES = 15;
const CHALLENGE_MINUTES = 10;
const MAX_CODE_ATTEMPTS = 5;
const LOCK_AFTER_FAILURES = 10;
const LOCK_MINUTES = 15;

export const ADMIN_ACTION = { admin_login: 20, setting_change: 21, admin_totp_enrolled: 22 } as const;

let secret = "";
export function configureAdminAuth(o: { sessionSecret: string }): void { secret = o.sessionSecret; }

/** Tokens are stored only as an HMAC, so a database leak gives no usable link or session. */
export function hashToken(token: string): string {
  if (!secret) throw new Error("admin auth not configured");
  return createHmac("sha256", secret).update(token).digest("hex");
}
function newToken(): string { return randomBytes(32).toString("base64url"); }

export class AdminAuthError extends Error {
  constructor(public code: string, message: string, public status = 401) { super(message); }
}

interface AdminRow extends RowDataPacket {
  id: number; email: string; name: string; totp_secret: Buffer | null; totp_last_step: number | null;
  failed_logins: number; locked_until: Date | null; revoked_at: Date | null;
}

/** Step 1. Returns the raw token to email, or null if no such active admin (the
 *  route answers the same either way, so this can't be used to find admin emails). */
export async function createAdminMagicLink(email: string): Promise<{ token: string; adminEmail: string } | null> {
  const a = await queryOne<AdminRow>("SELECT * FROM admin_users WHERE email = ? AND revoked_at IS NULL", [email.trim().toLowerCase()]);
  if (!a) return null;
  const token = newToken();
  await exec("INSERT INTO admin_magic_links (admin_id, token_hash, expires_at) VALUES (?, ?, NOW(3) + INTERVAL ? MINUTE)",
    [a.id, hashToken(token), MAGIC_LINK_MINUTES]);
  return { token, adminEmail: a.email };
}

/** Step 2. Spends the magic link and opens a code challenge. First login also
 *  returns a new authenticator secret to enrol. */
export async function openChallenge(linkToken: string): Promise<{
  challenge: string; enrol: null | { secret: string; otpauthUrl: string };
}> {
  const res = await exec(
    "UPDATE admin_magic_links SET used_at = NOW(3) WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW(3)",
    [hashToken(linkToken)]);
  if (res.affectedRows !== 1) throw new AdminAuthError("link_invalid", "This sign-in link has expired or was already used. Ask for a new one.");
  const link = await queryOne<RowDataPacket & { admin_id: number }>("SELECT admin_id FROM admin_magic_links WHERE token_hash = ?", [hashToken(linkToken)]);
  const a = await queryOne<AdminRow>("SELECT * FROM admin_users WHERE id = ? AND revoked_at IS NULL", [link!.admin_id]);
  if (!a) throw new AdminAuthError("link_invalid", "This account is not active.");
  if (a.locked_until && a.locked_until > new Date()) throw new AdminAuthError("locked", "Too many wrong codes. Try again in 15 minutes.", 429);

  const challenge = newToken();
  let enrol: null | { secret: string; otpauthUrl: string } = null;
  let pending: Buffer | null = null;
  if (!a.totp_secret) {
    const s = newTotpSecret();
    pending = encrypt(s);
    enrol = { secret: s, otpauthUrl: otpauthUrl(s, a.email) };
  }
  await exec("INSERT INTO admin_login_challenges (admin_id, token_hash, pending_totp_secret, expires_at) VALUES (?, ?, ?, NOW(3) + INTERVAL ? MINUTE)",
    [a.id, hashToken(challenge), pending, CHALLENGE_MINUTES]);
  return { challenge, enrol };
}

interface ChallengeRow extends RowDataPacket {
  id: number; admin_id: number; pending_totp_secret: Buffer | null; attempts: number;
}

/** Step 3. Checks the authenticator code; on success returns a new session token. */
export async function completeChallenge(challengeToken: string, code: string, nowMs = Date.now()): Promise<{ sessionToken: string; adminId: number; enrolled: boolean }> {
  const c = await queryOne<ChallengeRow>(
    "SELECT id, admin_id, pending_totp_secret, attempts FROM admin_login_challenges WHERE token_hash = ? AND completed_at IS NULL AND expires_at > NOW(3)",
    [hashToken(challengeToken)]);
  if (!c) throw new AdminAuthError("challenge_invalid", "This sign-in has expired. Ask for a new link.");
  if (c.attempts >= MAX_CODE_ATTEMPTS) throw new AdminAuthError("challenge_invalid", "Too many wrong codes. Ask for a new link.");
  const a = await queryOne<AdminRow>("SELECT * FROM admin_users WHERE id = ? AND revoked_at IS NULL", [c.admin_id]);
  if (!a) throw new AdminAuthError("challenge_invalid", "This account is not active.");
  if (a.locked_until && a.locked_until > new Date(nowMs)) throw new AdminAuthError("locked", "Too many wrong codes. Try again in 15 minutes.", 429);

  const enrolling = !a.totp_secret;
  const secretB32 = decrypt((enrolling ? c.pending_totp_secret : a.totp_secret)!);
  const step = verifyTotp(secretB32, code.trim(), nowMs);
  if (step === null || (a.totp_last_step !== null && step <= a.totp_last_step)) {
    await exec("UPDATE admin_login_challenges SET attempts = attempts + 1 WHERE id = ?", [c.id]);
    await exec(
      // MariaDB applies SET assignments left to right, so failed_logins below is already incremented.
      `UPDATE admin_users SET failed_logins = failed_logins + 1,
         locked_until = IF(failed_logins >= ?, NOW(3) + INTERVAL ? MINUTE, locked_until) WHERE id = ?`,
      [LOCK_AFTER_FAILURES, LOCK_MINUTES, a.id]);
    throw new AdminAuthError("bad_code", "That code didn't match. Check the time on your phone and try the newest code.");
  }

  const done = await exec("UPDATE admin_login_challenges SET completed_at = NOW(3) WHERE id = ? AND completed_at IS NULL", [c.id]);
  if (done.affectedRows !== 1) throw new AdminAuthError("challenge_invalid", "This sign-in was already used.");
  if (enrolling) {
    await exec("UPDATE admin_users SET totp_secret = ? WHERE id = ? AND totp_secret IS NULL", [c.pending_totp_secret, a.id]);
  }
  await exec("UPDATE admin_users SET totp_last_step = ?, failed_logins = 0, locked_until = NULL WHERE id = ?", [step, a.id]);

  const sessionToken = newToken();
  await exec("INSERT INTO admin_sessions (admin_id, token_hash, expires_at) VALUES (?, ?, NOW(3) + INTERVAL ? HOUR)",
    [a.id, hashToken(sessionToken), ADMIN_SESSION_HOURS]);
  await audit(a.id, ADMIN_ACTION.admin_login, "admin_users", a.id, "signed in", null);
  if (enrolling) await audit(a.id, ADMIN_ACTION.admin_totp_enrolled, "admin_users", a.id, "first sign-in: authenticator enrolled", null);
  return { sessionToken, adminId: a.id, enrolled: enrolling };
}

export interface AdminSession { adminId: number; email: string; name: string }

export async function sessionFromToken(token: string | undefined): Promise<AdminSession | null> {
  if (!token) return null;
  const r = await queryOne<RowDataPacket & { id: number; email: string; name: string }>(
    `SELECT u.id, u.email, u.name FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_id
      WHERE s.token_hash = ? AND s.expires_at > NOW(3) AND s.revoked_at IS NULL AND u.revoked_at IS NULL`,
    [hashToken(token)]);
  return r ? { adminId: r.id, email: r.email, name: r.name } : null;
}

export async function revokeSession(token: string | undefined): Promise<void> {
  if (token) await exec("UPDATE admin_sessions SET revoked_at = NOW(3) WHERE token_hash = ? AND revoked_at IS NULL", [hashToken(token)]);
}

/** Append-only audit row. Every admin mutation calls this with a reason. */
export async function audit(adminId: number, actionId: number, entity: string, entityId: number | null, reason: string, payload: unknown): Promise<void> {
  await exec("INSERT INTO admin_audit (admin_id, action_id, entity, entity_id, reason, payload_json) VALUES (?, ?, ?, ?, ?, ?)",
    [adminId, actionId, entity, entityId, reason, payload === null ? null : JSON.stringify(payload)]);
}

export { totpStep };
