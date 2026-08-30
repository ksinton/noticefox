import { describe, it, expect } from "vitest";
import {
  renderPayOrQuitHtml, payOrQuitDeadline, LandlordTemplateError, type NoticeRuleCfg,
} from "../src/services/landlordTemplate.js";
import { noticeDeadline } from "@noticefox/shared";
import type { PayOrQuitRequest } from "@noticefox/shared";

function cfg(partial: Partial<NoticeRuleCfg>): NoticeRuleCfg {
  return {
    days: 3, excludesWeekendsHolidays: false, leaseCanModify: false, weSend: true,
    mailBufferDays: 0, cureRight: true, reviewed: true,
    displayName: "Notice", statute: "test statute", ...partial,
  };
}
const TX = cfg({ days: 3, leaseCanModify: true, displayName: "3-Day Notice to Vacate (Pay or Vacate)", statute: "Tex. Prop. Code § 24.005" });
const FL = cfg({ days: 3, excludesWeekendsHolidays: true, mailBufferDays: 5, displayName: "3-Day Notice (Demand for Payment or Possession)", statute: "Fla. Stat. § 83.56(3)" });
const CA = cfg({ days: 3, excludesWeekendsHolidays: true, weSend: false, displayName: "3-Day Notice to Pay Rent or Quit", statute: "Cal. Civ. Proc. Code §§ 1161(2), 1161.1, 1162" });
const NY = cfg({ days: 14, weSend: false, displayName: "14-Day Rent Demand", statute: "N.Y. RPAPL §§ 711(2), 735" });
const IL = cfg({ days: 5, displayName: "5-Day Notice (Demand for Rent)", statute: "735 ILCS 5/9-209; 5/9-211" });
const WY = cfg({ days: 3, cureRight: false, weSend: false, reviewed: false, displayName: "3-Day Notice to Quit", statute: "Wyo. Stat. §§ 1-21-1002, 1-21-1003" });
const NJ = cfg({ days: 0, reviewed: false, displayName: "No notice required (courtesy demand)", statute: "N.J.S.A. 2A:18-61.1(a)" });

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
    expect(noticeDeadline("2026-09-04", 3, false)).toBe("2026-09-07");
  });
  it("skips weekends and holidays when excluding (FL/CA style)", () => {
    expect(noticeDeadline("2026-09-04", 3, true)).toBe("2026-09-10");
  });
  it("TX lease-modified period overrides the 3-day default", () => {
    expect(payOrQuitDeadline(TX, "2026-09-01", 10)).toBe("2026-09-11");
    expect(payOrQuitDeadline(TX, "2026-09-01")).toBe("2026-09-04");
  });
  it("FL adds the 5-day mail buffer before counting business days", () => {
    expect(payOrQuitDeadline(FL, "2026-09-01")).toBe("2026-09-10");
  });
  it("NY is 14 calendar days", () => {
    expect(payOrQuitDeadline(NY, "2026-09-01")).toBe("2026-09-15");
  });
});

describe("renderPayOrQuitHtml", () => {
  it("TX: pay-or-vacate with statute and lease-modified days", () => {
    const html = renderPayOrQuitHtml({ ...base, leaseNoticeDays: 1, servedDate: "2026-09-01" }, TX, { todayISO: "2026-09-01" });
    expect(html).toContain("3-DAY NOTICE TO VACATE");
    expect(html).toContain("$1,850.00");
    expect(html).toContain("as provided by your written lease");
    expect(html).toContain("Tex. Prop. Code");
    expect(html).not.toContain("HOW THIS NOTICE MUST BE DELIVERED");
    expect(html).not.toContain("PENDING ATTORNEY REVIEW");
  });

  it("FL: substantially the statutory form", () => {
    const html = renderPayOrQuitHtml({
      ...base, stateCode: "FL", propertyCounty: "Leon",
      propertyAddress: { ...base.propertyAddress, stateCode: "FL" },
      servedDate: "2026-09-01",
    }, FL, { todayISO: "2026-09-01" });
    expect(html).toContain("You are hereby notified that you are indebted to me");
    expect(html).toContain("Leon County");
  });

  it("CA: requires payee phone/hours; renders prepare-only banner", () => {
    expect(() => renderPayOrQuitHtml({ ...base, stateCode: "CA" }, CA)).toThrowError(LandlordTemplateError);
    const html = renderPayOrQuitHtml({
      ...base, stateCode: "CA", landlordPhone: "512-555-0100",
      paymentHours: "Mon–Fri 9:00am–5:00pm", servedDate: "2026-09-01",
    }, CA, { todayISO: "2026-09-01" });
    expect(html).toContain("THREE (3) DAYS");
    expect(html).toContain("base rent only");
    expect(html).toContain("CCP § 1162");
  });

  it("NY: 14-day demand with RPAPL 735 service banner", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "NY", servedDate: "2026-09-01" }, NY, { todayISO: "2026-09-01" });
    expect(html).toContain("FOURTEEN (14) DAYS");
    expect(html).toContain("RPAPL § 735");
  });

  it("IL: 5-day demand with full-payment clause, no service banner", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "IL", servedDate: "2026-09-01" }, IL, { todayISO: "2026-09-01" });
    expect(html).toContain("5-DAY NOTICE");
    expect(html).toContain("Only FULL payment");
    expect(html).not.toContain("HOW THIS NOTICE MUST BE DELIVERED");
  });

  it("generic no-cure state (WY): quit language, no pay-or-quit promise, draft + service banners", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "WY", servedDate: "2026-09-01" }, WY, { todayISO: "2026-09-01" });
    expect(html).toContain("quit and deliver up possession");
    expect(html).not.toContain("pay the rent in full within");  // cure phrasing absent
    expect(html).toContain("PENDING ATTORNEY REVIEW");     // unreviewed draft banner
    expect(html).toContain("HOW THIS NOTICE MUST BE DELIVERED");
    expect(html).toContain("Wyo. Stat.");
  });

  it("no-notice state (NJ): courtesy demand language, no deadline clock", () => {
    const html = renderPayOrQuitHtml({ ...base, stateCode: "NJ", servedDate: "2026-09-01" }, NJ, { todayISO: "2026-09-01" });
    expect(html).toContain("immediate payment in full");
    expect(html).toContain("without further notice");
  });
});
