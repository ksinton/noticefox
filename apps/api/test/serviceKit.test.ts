import { describe, it, expect } from "vitest";
import { withServiceKit } from "../src/services/serviceKit.js";
import type { PayOrQuitRequest } from "@noticefox/shared";
import type { NoticeRuleCfg } from "../src/services/landlordTemplate.js";

const party = { name: "Pat Landlord", addrLine1: "1 Main St", city: "Los Angeles", stateCode: "CA", zip: "90001" };
const req: PayOrQuitRequest = {
  noticeTypeSlug: "late_rent", stateCode: "CA", rentAmountCents: 150000, rentPeriod: "August 2026",
  propertyAddress: { addrLine1: "2 Elm St", city: "Los Angeles", stateCode: "CA", zip: "90002" },
  tenant: { ...party, name: "Terry Tenant" }, landlord: party, firstParty: true,
};
const rule: NoticeRuleCfg = { days: 3, excludesWeekendsHolidays: true, leaseCanModify: false, weSend: false, mailBufferDays: 0,
  cureRight: true, reviewed: true, displayName: "3-Day Notice to Pay Rent or Quit", statute: "CCP § 1161(2)" };

describe("service kit", () => {
  it("appends CA instructions and a proof of service inside the body", () => {
    const html = withServiceKit("<html><body><p>notice</p></body></html>", req, rule);
    expect(html).toContain("CCP § 1162");
    expect(html).toContain("PROOF OF SERVICE");
    expect(html).toContain("Terry Tenant");
    expect(html.indexOf("PROOF OF SERVICE")).toBeLessThan(html.indexOf("</body>"));
  });
  it("NY gets an affidavit with a notary block", () => {
    const html = withServiceKit("<html><body></body></html>", { ...req, stateCode: "NY" }, { ...rule, days: 14 });
    expect(html).toContain("AFFIDAVIT OF SERVICE");
    expect(html).toContain("Notary Public");
  });
});
