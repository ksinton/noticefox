import { describe, it, expect } from "vitest";
import { renderProtectiveKitHtml } from "../src/services/protectiveKit.js";
import { protectiveKitRequestSchema, type ProtectiveKitRequest, type ProtectiveOrderInfo } from "@noticefox/shared";

const order: ProtectiveOrderInfo = {
  orderType: "civil_harassment", displayName: "Civil Harassment Restraining Order", match: "fits",
  eligibility: "For harassment by a neighbor.", filingFeeCents: 43500, feeNote: "About $435.", forms: "CH-100",
  formsUrl: "https://example.test/forms", infoUrl: "https://example.test/guide", whereToFile: "Superior court.",
  whoServes: "Someone 18 or older.", helpNote: null, statuteCite: "Cal. Code Civ. Proc. § 527.6",
  priorNoticeCounts: true, reviewed: true,
};

const base: ProtectiveKitRequest = {
  stateCode: "CA", relationship: "neighbor", yourName: "Sam Sender", theirName: "Jordan <Example>",
  incidents: [
    { date: "2026-12-12", channel: "in_person", what: "Waited by my car." },
    { date: "2026-11-28", channel: "text", what: "Sent 14 texts <script>." },
  ],
  stopLetter: { mailedOn: "2026-12-01", trackingNumber: "9400 1111", deliveredOn: "2026-12-04" },
};

describe("protective-order kit", () => {
  const html = renderProtectiveKitHtml(base, [order], { todayISO: "2026-12-20" });

  it("lists the order with the court's own links", () => {
    expect(html).toContain("Civil Harassment Restraining Order");
    expect(html).toContain("https://example.test/forms");
    expect(html).toMatch(/Usual order for your situation/);
  });
  it("puts the chronology in date order with the letter between the incidents", () => {
    const a = html.indexOf("November 28, 2026"), l = html.indexOf("tracking number 9400 1111"), c = html.indexOf("December 12, 2026");
    expect(a).toBeGreaterThan(-1);
    expect(a).toBeLessThan(l);
    expect(l).toBeLessThan(c);
    expect(html).toMatch(/1 contact after the date you mailed/);
  });
  it("escapes everything the customer typed", () => {
    expect(html).not.toContain("<script>");
    expect(html).toContain("Jordan &lt;Example&gt;");
  });
  it("always carries the hotline and the no-legal-advice line", () => {
    expect(html).toContain("1-800-799-7233");
    expect(html).toMatch(/not a law firm/);
  });
  it("shows the DRAFT banner for unreviewed rows and when no state data exists", () => {
    expect(html).not.toMatch(/DRAFT — PENDING/);
    expect(renderProtectiveKitHtml(base, [{ ...order, reviewed: false }])).toMatch(/DRAFT — PENDING ATTORNEY REVIEW/);
    const none = renderProtectiveKitHtml({ ...base, stateCode: "CO" }, []);
    expect(none).toMatch(/don't have court information for your state yet/);
  });
  it("works with no incidents and no names (blank log to fill by hand)", () => {
    const blank = renderProtectiveKitHtml({ stateCode: "TX", relationship: "neighbor", incidents: [] }, [order]);
    expect(blank).toMatch(/the other person/);
    expect(blank.match(/class="blank"/g)?.length).toBe(8);
  });
});

describe("protective-order kit schema", () => {
  it("accepts a valid request and rejects bad dates or empty descriptions", () => {
    expect(protectiveKitRequestSchema.safeParse(base).success).toBe(true);
    expect(protectiveKitRequestSchema.safeParse({ ...base, incidents: [{ date: "12/1/2026", channel: "text", what: "x" }] }).success).toBe(false);
    expect(protectiveKitRequestSchema.safeParse({ ...base, incidents: [{ date: "2026-12-01", channel: "text", what: "  " }] }).success).toBe(false);
  });
});
