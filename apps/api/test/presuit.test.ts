import { describe, it, expect } from "vitest";
import { renderPresuitHtml } from "../src/services/presuitTemplate.js";
import { presuitWaitOverDate } from "../src/services/fulfillment.js";
import { presuitRequestSchema, type PresuitRequest } from "@noticefox/shared";

const consumer = { name: "Pat Consumer", addrLine1: "1 Main St", city: "Boston", stateCode: "MA", zip: "02108" };
const base = {
  consumer,
  transactionDate: "2026-11-02",
  whatHappened: "The dealer told me the car had never been in an accident. The history report shows two accidents.",
  injury: "I paid $2,400 more than the car is worth.",
  remedy: "refund the $2,400 difference",
  factsAttested: true as const,
};
const ma: PresuitRequest = { ...base, noticeTypeSlug: "presuit_ma_93a", stateCode: "MA",
  business: { name: "Shiny Motors <LLC>", addrLine1: "9 Oak Ave", city: "Quincy", stateCode: "MA", zip: "02169" }, amountCents: 240000 };
const ca: PresuitRequest = { ...base, noticeTypeSlug: "presuit_ca_clra", stateCode: "CA", consumer: { ...consumer, stateCode: "CA", zip: "94105" },
  business: { name: "Shiny Motors", addrLine1: "9 Oak Ave", city: "Oakland", stateCode: "CA", zip: "94607" }, caAddressConfirmed: true };
const tx: PresuitRequest = { ...base, noticeTypeSlug: "presuit_tx_dtpa", stateCode: "TX",
  business: { name: "Shiny Motors", addrLine1: "9 Oak Ave", city: "Austin", stateCode: "TX", zip: "78701" },
  economicDamagesCents: 240000, mentalAnguishCents: 0, expensesCents: 15000 };

const render = (r: PresuitRequest, waitDays: number) => renderPresuitHtml(r, { reviewed: true, waitDays }, { todayISO: "2026-12-20" });

describe("pre-suit templates carry each statute's required elements", () => {
  it("CA CLRA: cites § 1782(a) and § 1770, demands correct/repair/replace, 30 days", () => {
    const h = render(ca, 30);
    expect(h).toContain("section 1782(a)");
    expect(h).toContain("section 1770");
    expect(h).toMatch(/correct, repair, replace or otherwise rectify/);
    expect(h).toContain("within 30 days");
  });
  it("MA 93A: identifies the claimant, the act, the injury and the relief with the amount", () => {
    const h = render(ma, 30);
    expect(h).toContain("Chapter 93A");
    expect(h).toContain("Pat Consumer");
    expect(h).toMatch(/unfair or deceptive acts or practices/);
    expect(h).toContain("The injury I suffered");
    expect(h).toContain("$2,400.00");
    expect(h).toContain("mailing or delivery of this demand");
  });
  it("TX DTPA: lists economic, mental-anguish and expenses amounts with a total, 60 days", () => {
    const h = render(tx, 60);
    expect(h).toContain("17.505(a)");
    expect(h).toContain("Economic damages");
    expect(h).toContain("Damages for mental anguish");
    expect(h).toMatch(/attorneys' fees/);
    expect(h).toContain("$2,550.00");
    expect(h).toContain("within 60 days");
  });
  it("escapes user text and never adds threat language", () => {
    const h = render(ma, 30);
    expect(h).toContain("Shiny Motors &lt;LLC&gt;");
    expect(h).not.toMatch(/police|criminal|prosecut|arrest|immigration|expose/i);
  });
  it("shows the DRAFT banner until reviewed", () => {
    expect(renderPresuitHtml(ma, { reviewed: false, waitDays: 30 })).toMatch(/DRAFT — PENDING ATTORNEY REVIEW/);
  });
});

describe("presuitRequestSchema", () => {
  it("accepts valid CA, MA and TX notices", () => {
    for (const r of [ca, ma, tx]) expect(presuitRequestSchema.safeParse(r).success).toBe(true);
  });
  it("CA requires a California business address and the address confirmation", () => {
    expect(presuitRequestSchema.safeParse({ ...ca, business: { ...ca.business, stateCode: "NV" } }).success).toBe(false);
    expect(presuitRequestSchema.safeParse({ ...ca, caAddressConfirmed: false }).success).toBe(false);
  });
  it("MA requires an amount; TX requires economic damages", () => {
    const { amountCents: _a, ...maNoAmount } = ma;
    expect(presuitRequestSchema.safeParse(maNoAmount).success).toBe(false);
    const { economicDamagesCents: _e, ...txNoEcon } = tx;
    expect(presuitRequestSchema.safeParse(txNoEcon).success).toBe(false);
  });
  it("the state must match the chosen law", () => {
    expect(presuitRequestSchema.safeParse({ ...ma, stateCode: "TX" }).success).toBe(false);
  });
});

describe("deadline tracker date", () => {
  it("adds the waiting period and the mail buffer to the mailing date", () => {
    expect(presuitWaitOverDate(new Date("2026-12-20T22:00:00Z"), 30, 5).toISOString()).toBe("2027-01-24T15:00:00.000Z");
    expect(presuitWaitOverDate(new Date("2026-12-20T01:00:00Z"), 60, 5).toISOString()).toBe("2027-02-23T15:00:00.000Z");
  });
});
