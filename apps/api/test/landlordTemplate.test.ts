import { describe, it, expect } from "vitest";
import {
  renderPayOrQuitHtml, payOrQuitDeadline, LandlordTemplateError, PAYQUIT_CONFIG,
} from "../src/services/landlordTemplate.js";
import { noticeDeadline } from "@noticefox/shared";
import type { PayOrQuitRequest } from "@noticefox/shared";

const base: PayOrQuitRequest = {
  noticeTypeSlug: "late_rent",
  stateCode: "TX",
  rentAmountCents: 185000,
  rentPeriod: "August 2026",
  propertyAddress: { addrLine1: "742 Evergreen Terrace", city: "Houston", stateCode: "TX", zip: "77002" },
  tenant: { name: "Jordan Renter", addrLine1: "742 Evergreen Terrace", city: "Houston", stateCode: "TX", zip: "77002" },
  landlord: { name: "Kim Sinton", addrLine1: "1 Main Street", city: "Austin", stateCode: "TX", zip: "78701" },
  firstParty: true,
};

describe("deadline math", () => {
  it("counts calendar days when not excluding weekends (TX from a Friday)", () => {
    // Served Fri 2026-09-04; 3 calendar days -> Mon 2026-09-07 (even though Labor Day)
    expect(noticeDeadline("2026-09-04", 3, false)).toBe("2026-09-07");
  });
  it("skips weekends and holidays when excluding (FL/CA style)", () => {
    // Served Fri 2026-09-04. Counted: Tue 9/8 (Mon 9/7 = Labor Day skipped),
    // Wed 9/9, Thu 9/10 -> deadline 2026-09-10
    expect(noticeDeadline("2026-09-04", 3, true)).toBe("2026-09-10");
  });
  it("TX lease-modified period overrides the 3-day default", () => {
    expect(payOrQuitDeadline("TX", "2026-09-01", 10)).toBe("2026-09-11");
    expect(payOrQuitDeadline("TX", "2026-09-01")).toBe("2026-09-04");
  });
  it("FL adds the 5-day mail buffer before counting business days", () => {
    // mail buffer: 9/1 + 5 = 9/6 (Sun); then 3 counted days: 9/8, 9/9, 9/10 (9/7 holiday)
    expect(payOrQuitDeadline("FL", "2026-09-01")).toBe("2026-09-10");
  });
  it("NY is 14 calendar days", () => {
    expect(payOrQuitDeadline("NY", "2026-09-01")).toBe("2026-09-15");
  });
});

describe("renderPayOrQuitHtml", () => {
  it("TX: pay-or-vacate with statute and lease-modified days", () => {
    const html = renderPayOrQuitHtml({ ...base, leaseNoticeDays: 1, servedDate: "2026-09-01" }, { todayISO: "2026-09-01" });
    expect(html).toContain("3-DAY NOTICE TO VACATE");
    expect(html).toContain("$1,850.00");
    expect(html).toContain("as provided by your written lease");
    expect(html).toContain("Tex. Prop. Code");
    expect(html).not.toContain("HOW THIS NOTICE MUST BE DELIVERED");  // we send TX
  });

  it("FL: substantially the statutory form, excluding-days language", () => {
    const html = renderPayOrQuitHtml({
      ...base, stateCode: "FL", propertyCounty: "Leon",
      propertyAddress: { ...base.propertyAddress, stateCode: "FL" },
      servedDate: "2026-09-01",
    }, { todayISO: "2026-09-01" });
    expect(html).toContain("You are hereby notified that you are indebted to me");
    expect(html).toContain("excluding Saturday,\nSunday, and legal holidays");
    expect(html).toContain("Leon County");
  });

  it("CA: requires payee phone/hours; renders prepare-only banner", () => {
    expect(() => renderPayOrQuitHtml({ ...base, stateCode: "CA" }))
      .toThrowError(LandlordTemplateError);
    const html = renderPayOrQuitHtml({
      ...base, stateCode: "CA", landlordPhone: "512-555-0100",
      paymentHours: "Mon–Fri 9:00am–5:00pm", servedDate: "2026-09-01",
    }, { todayISO: "2026-09-01" });
    expect(html).toContain("THREE (3) DAYS");
    expect(html).toContain("base rent only");
    expect(html).toContain("512-555-0100");
    expect(html).toContain("CCP § 1162");            // prepare-only banner
  });

  it("NY: 14-day demand with RPAPL 735 service banner", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "NY", servedDate: "2026-09-01" }, { todayISO: "2026-09-01" });
    expect(html).toContain("FOURTEEN (14) DAYS");
    expect(html).toContain("RPAPL § 735");
  });

  it("IL: 5-day demand with full-payment clause", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "IL", servedDate: "2026-09-01" }, { todayISO: "2026-09-01" });
    expect(html).toContain("5-DAY NOTICE");
    expect(html).toContain("Only FULL payment");
    expect(html).not.toContain("HOW THIS NOTICE MUST BE DELIVERED");  // we send IL
  });

  it("rejects unsupported states clearly", () => {
    expect(() => renderPayOrQuitHtml({ ...base, stateCode: "WY" }))
      .toThrowError(/No pay-or-quit support/);
  });

  it("weSend flags match research: TX/FL/IL send, CA/NY prepare-only", () => {
    expect(PAYQUIT_CONFIG.TX!.weSend).toBe(true);
    expect(PAYQUIT_CONFIG.FL!.weSend).toBe(true);
    expect(PAYQUIT_CONFIG.IL!.weSend).toBe(true);
    expect(PAYQUIT_CONFIG.CA!.weSend).toBe(false);
    expect(PAYQUIT_CONFIG.NY!.weSend).toBe(false);
  });
});
