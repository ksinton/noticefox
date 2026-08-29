import { describe, it, expect } from "vitest";
import { renderDemandInvoiceHtml, escalationClause } from "../src/services/template.js";
import type { PreviewRequest } from "@noticefox/shared";

const base: PreviewRequest = {
  noticeTypeSlug: "demand_letter_invoice",
  stateCode: "TX",
  amountCents: 320000,
  description: "website design work delivered in March 2026",
  dueDate: "2026-07-01",
  invoiceRef: "INV-0042",
  sender: { name: "Kim Sinton", addrLine1: "1 Main St", city: "Austin", stateCode: "TX", zip: "78701" },
  recipient: { name: "Acme LLC", addrLine1: "9 Oak Ave", city: "Dallas", stateCode: "TX", zip: "75201" },
  escalation: { intent: "both", attested: true },
  firstParty: true,
};

describe("escalationClause (the language engine)", () => {
  it("emits NOTHING without attestation — never an unintended threat", () => {
    expect(escalationClause("both", false)).toBe("");
    expect(escalationClause("collection_referral", false)).toBe("");
    expect(escalationClause("none", true)).toBe("");
  });
  it("uses may/intend phrasing, never certainty about credit reporting", () => {
    const c = escalationClause("collection_referral", true);
    expect(c).toContain("I intend to pursue");
    expect(c).toContain("licensed collection agency");
    expect(c).toContain("may report the debt");
    expect(c).not.toMatch(/will be reported/i);
  });
  it("small_claims omits credit-bureau language entirely", () => {
    const c = escalationClause("small_claims", true);
    expect(c).toContain("small claims court");
    expect(c).not.toMatch(/credit bureau/i);
  });
});

describe("renderDemandInvoiceHtml", () => {
  it("includes amount, dates, parties, reference, and deadline math", () => {
    const html = renderDemandInvoiceHtml(base, { todayISO: "2026-08-29", watermark: false });
    expect(html).toContain("$3,200.00");
    expect(html).toContain("July 1, 2026");            // due date
    expect(html).toContain("September 12, 2026");      // today + 14 days
    expect(html).toContain("Kim Sinton");
    expect(html).toContain("Acme LLC");
    expect(html).toContain("INV-0042");
    expect(html).toContain("certified mail");
    expect(html).not.toContain("PREVIEW");
  });
  it("watermarks previews and escapes HTML in user input", () => {
    const html = renderDemandInvoiceHtml(
      { ...base, description: "work <script>alert(1)</script>" },
      { todayISO: "2026-08-29", watermark: true },
    );
    expect(html).toContain("PREVIEW — NOT SENT");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
  });
  it("omits escalation language when intent is none", () => {
    const html = renderDemandInvoiceHtml(
      { ...base, escalation: { intent: "none", attested: true } },
      { todayISO: "2026-08-29" },
    );
    expect(html).not.toContain("collection agency");
    expect(html).not.toContain("small claims");
  });
});
