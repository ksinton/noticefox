// Field-level PII encryption (architecture §9): AES-256-GCM, key derived from
// PII_ENC_KEY. Stored layout: iv(12) | tag(16) | ciphertext. Plain strings in,
// Buffers out — parties.name/addr/email and letters.facts_json use this.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

let key: Buffer | null = null;
export function configurePii(secret: string): void {
  key = createHash("sha256").update(secret).digest();
}
function k(): Buffer {
  if (!key) {
    const s = process.env.PII_ENC_KEY;
    if (!s) throw new Error("PII encryption not configured — call configurePii(env.PII_ENC_KEY)");
    configurePii(s);
  }
  return key!;
}

export function encrypt(plain: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]);
}

export function decrypt(blob: Buffer): string {
  const iv = blob.subarray(0, 12), tag = blob.subarray(12, 28), ct = blob.subarray(28);
  const d = createDecipheriv("aes-256-gcm", k(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
}

/** JSON columns can't hold raw bytes: wrap as {enc: base64}. */
export function encryptJson(value: unknown): string {
  return JSON.stringify({ enc: encrypt(JSON.stringify(value)).toString("base64") });
}
export function decryptJson<T>(stored: string | object): T {
  const o = (typeof stored === "string" ? JSON.parse(stored) : stored) as { enc?: string };
  if (!o.enc) return o as T;   // legacy/plain rows
  return JSON.parse(decrypt(Buffer.from(o.enc, "base64"))) as T;
}
