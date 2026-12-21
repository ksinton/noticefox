import { describe, it, expect } from "vitest";
import { hotp, verifyTotp, base32Encode, base32Decode, newTotpSecret, otpauthUrl } from "../src/services/totp.js";

// RFC 6238 Appendix B, SHA-1 seed "12345678901234567890" (last 6 digits of the 8-digit vectors).
const seed = Buffer.from("12345678901234567890");
const seedB32 = base32Encode(seed);

describe("TOTP (RFC 6238)", () => {
  it.each([
    [59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"],
  ])("t=%i gives %s", (t, code) => {
    expect(hotp(seed, BigInt(Math.floor(t / 30)))).toBe(code);
    expect(verifyTotp(seedB32, code, t * 1000)).toBe(Math.floor(t / 30));
  });
  it("accepts one step of clock drift either way, not two", () => {
    const t = 1111111109 * 1000;
    expect(verifyTotp(seedB32, "081804", t + 30_000)).not.toBeNull();
    expect(verifyTotp(seedB32, "081804", t - 30_000)).not.toBeNull();
    expect(verifyTotp(seedB32, "081804", t + 61_000)).toBeNull();
  });
  it("rejects malformed codes", () => {
    expect(verifyTotp(seedB32, "12345", 0)).toBeNull();
    expect(verifyTotp(seedB32, "abcdef", 0)).toBeNull();
  });
  it("base32 round-trips and new secrets are 160-bit", () => {
    expect(base32Decode(seedB32).equals(seed)).toBe(true);
    expect(base32Decode(newTotpSecret())).toHaveLength(20);
  });
  it("builds an otpauth URL an authenticator app can scan", () => {
    expect(otpauthUrl("ABC", "kim@example.com")).toBe(
      "otpauth://totp/NoticeFox%20Admin:kim%40example.com?secret=ABC&issuer=NoticeFox%20Admin&algorithm=SHA1&digits=6&period=30");
  });
});
