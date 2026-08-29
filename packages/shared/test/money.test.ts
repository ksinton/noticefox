import { describe, it, expect } from "vitest";
import { centsToUsd, assertCents } from "../src/money.js";

describe("money", () => {
  it("formats cents", () => {
    expect(centsToUsd(1999)).toBe("$19.99");
    expect(centsToUsd(320000)).toBe("$3,200.00");
    expect(centsToUsd(50)).toBe("$0.50");
    expect(centsToUsd(-1050)).toBe("-$10.50");
    expect(centsToUsd(0)).toBe("$0.00");
  });
  it("rejects non-integer money", () => {
    expect(() => assertCents(19.99)).toThrow();
    expect(assertCents(1999)).toBe(1999);
  });
});
