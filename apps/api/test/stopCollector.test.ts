import { describe, it, expect } from "vitest";
import { renderStopCollectorHtml } from "../src/services/stopCollectorTemplate.js";
import { screenText } from "../src/services/contentScreen.js";
import type { StopCollectorRequest } from "@noticefox/shared";
import { stopCollectorRequestSchema } from "@noticefox/shared";

const base: StopCollectorRequest = {
  noticeTypeSlug: "stop_contact_collector",
  stateCode: "TX",
  collector: { name: "Acme Recovery Services", addrLine1: "9 Oak Ave", city: "Dallas", stateCode: "TX", zip: "75201" },
  consumer: { name: "Pat Consumer", addrLine1: "1 Main St", city: "Austin", stateCode: "TX", zip: "78701" },
  accountRef: "AR-99812",
  originalCreditor: "Big Bank <NA>",
  ownAccount: true,
};

describe("stop_collector_v1 template", () => {
  const html = renderStopCollectorHtml(base, { reviewed: true }, { todayISO: "2026-12-20" });

  it("cites § 1692c(c) and asks them to stop all communication", () => {
    expect(html).toContain("15 U.S.C. § 1692c(c)");
    expect(html).toMatch(/stop all further communication/);
    expect(html).toContain("AR-99812");
    expect(html).toContain("December 20, 2026");
  });
  it("does not admit the debt", () => {
    expect(html).toMatch(/not an acknowledgment that I owe this debt/);
  });
  it("contains no threat language", () => {
    expect(html).not.toMatch(/police|criminal|prosecut|arrest|immigration|expose|sue you|lawsuit/i);
  });
  it("escapes user text", () => {
    expect(html).toContain("Big Bank &lt;NA&gt;");
    expect(html).not.toContain("<NA>");
  });
  it("shows the DRAFT banner until an attorney has reviewed it", () => {
    expect(renderStopCollectorHtml(base, { reviewed: false })).toMatch(/DRAFT — PENDING ATTORNEY REVIEW/);
    expect(html).not.toMatch(/DRAFT — PENDING/);
  });
  it("schema requires the own-account attestation", () => {
    expect(stopCollectorRequestSchema.safeParse(base).success).toBe(true);
    expect(stopCollectorRequestSchema.safeParse({ ...base, ownAccount: false }).success).toBe(false);
  });
});

describe("contentScreen", () => {
  it("passes ordinary facts", () => {
    expect(screenText("stop_collector", { accountRef: "AR-99812", originalCreditor: "Big Bank" }).ok).toBe(true);
  });
  it.each(["call the police", "criminal charges", "I will expose you", "report you to immigration", "you'll go to jail"])(
    "blocks threat text: %s", (t) => {
      const r = screenText("stop_collector", { accountRef: t });
      expect(r.ok).toBe(false);
      expect(r.field).toBe("accountRef");
      expect(r.reason).toMatch(/police, criminal charges/);
    });
  it("blocks labels like thief or fraud", () => {
    const r = screenText("demand", { description: "you are a thief" });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/labels/);
  });
});

describe("stop_collector_v1 without an account number (phone-only contact)", () => {
  const { accountRef: _omit, ...noRef } = base;
  it("is accepted by the schema", () => {
    expect(stopCollectorRequestSchema.safeParse(noRef).success).toBe(true);
  });
  it("covers any debt they are collecting instead of a numbered account", () => {
    const html = renderStopCollectorHtml(noRef, { reviewed: true }, { todayISO: "2026-12-21" });
    expect(html).not.toMatch(/Account reference/);
    expect(html).toMatch(/any debt you have contacted me about/);
    expect(html).toMatch(/about any such debt/);
  });
});
