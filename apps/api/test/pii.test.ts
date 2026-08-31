import { describe, it, expect, beforeAll } from "vitest";
import { configurePii, encrypt, decrypt, encryptJson, decryptJson } from "../src/services/pii.js";

beforeAll(() => configurePii("unit-test-key-please-ignore"));

describe("pii", () => {
  it("round-trips strings with a fresh IV each time", () => {
    const a = encrypt("Jane Tenant"), b = encrypt("Jane Tenant");
    expect(a.equals(b)).toBe(false);          // random IV
    expect(decrypt(a)).toBe("Jane Tenant");
    expect(decrypt(b)).toBe("Jane Tenant");
  });
  it("detects tampering", () => {
    const c = encrypt("secret");
    c[c.length - 1] = (c[c.length - 1]! ^ 0xff);
    expect(() => decrypt(c)).toThrow();
  });
  it("wraps JSON for JSON columns and reads legacy plain rows", () => {
    const stored = encryptJson({ kind: "invoice", amountCents: 1999 });
    expect(JSON.parse(stored)).toHaveProperty("enc");
    expect(decryptJson<{ amountCents: number }>(stored).amountCents).toBe(1999);
    expect(decryptJson<{ x: number }>(JSON.stringify({ x: 1 })).x).toBe(1);
  });
});
