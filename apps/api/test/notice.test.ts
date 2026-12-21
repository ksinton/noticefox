import { describe, it, expect, beforeAll } from "vitest";
import type { RowDataPacket } from "@noticefox/db";
import { __setRegistryForTests, type Registry } from "../src/lookups/registry.js";
import { buildQuote, QuoteError } from "../src/services/notice.js";

// Fixture registry — mirrors the 002 seed for TX + demand letter.
function row<T extends object>(o: T): T & RowDataPacket { return o as T & RowDataPacket; }

const tx = row({ id: 43, code: "TX", name: "Texas" });
const demand = row({ id: 1, slug: "demand_letter_invoice", name: "Demand Letter — Unpaid Invoice" });
const certErr = row({ id: 2, slug: "certified_err", name: "Certified Mail + Electronic Return Receipt", we_can_perform: 1 });
const products = [
  row({ id: 2, slug: "letter_evidence", name: "Certified Letter + Evidence Pack", price_cents: 1999, credit_cents: 0, active: 1 }),
  row({ id: 1, slug: "letter_certified", name: "Certified Letter", price_cents: 1499, credit_cents: 0, active: 1 }),
];
const ruleDefaults = { display_name: null, excludes_weekends_holidays: 0, lease_can_modify: 0, we_send: 1, mail_buffer_days: 0, cure_right: 1, reviewed: 1, sequence_json: null };
const rule = row({
  id: 1, state_id: 43, notice_type_id: 1, service_method_id: 2,
  min_notice_days: 0, statute_cite: null, template_slug: "demand_invoice_v1", notes: null, ...ruleDefaults,
});
const vacateRule = row({
  id: 2, state_id: 43, notice_type_id: 2, service_method_id: 2,
  min_notice_days: 3, statute_cite: "Tex. Prop. Code § 24.005", template_slug: "tx_vacate_v1", notes: null, ...ruleDefaults,
});
const vacate = row({ id: 2, slug: "notice_to_vacate", name: "Notice to Vacate" });
const stopCollector = row({ id: 5, slug: "stop_contact_collector", name: "Stop Contact Letter — Debt Collector" });
const stopRule = row({
  id: 3, state_id: 43, notice_type_id: 5, service_method_id: 2,
  min_notice_days: 0, statute_cite: "15 U.S.C. § 1692c(c)", template_slug: "stop_collector_v1", notes: null, ...ruleDefaults, reviewed: 0,
});
products.push(row({ id: 7, slug: "stop_collector_certified", name: "Debt Collector Stop Letter — Certified + Evidence Pack", price_cents: 1499, credit_cents: 0, active: 1 }));

const fixture: Registry = {
  version: 1,
  stateByCode: new Map([["TX", tx]]),
  stateById: new Map([[43, tx]]),
  noticeTypeBySlug: new Map([["demand_letter_invoice", demand], ["notice_to_vacate", vacate], ["stop_contact_collector", stopCollector]]),
  noticeTypeById: new Map([[1, demand], [2, vacate], [5, stopCollector]]),
  serviceMethodById: new Map([[2, certErr]]),
  letterStatusById: new Map(),
  ledgerTypeBySlug: new Map(),
  productBySlug: new Map(products.map((p) => [p.slug, p])),
  productById: new Map(products.map((p) => [p.id, p])),
  rule: (s, n) => (s === 43 && n === 1 ? rule : s === 43 && n === 2 ? vacateRule : s === 43 && n === 5 ? stopRule : undefined),
};

beforeAll(() => __setRegistryForTests(fixture));

describe("buildQuote (verdict engine)", () => {
  const base = { stateCode: "TX", noticeTypeSlug: "demand_letter_invoice", firstParty: true as const };

  it("returns the TX demand-letter verdict with products and disclaimer", () => {
    const q = buildQuote(base);
    expect(q.state).toBe("Texas");
    expect(q.serviceMethodSlug).toBe("certified_err");
    expect(q.weCanPerform).toBe(true);
    expect(q.minNoticeDays).toBe(0);
    expect(q.earliestActionDate).toBeNull();
    expect(q.products.map((p) => p.slug)).toEqual(["letter_evidence", "letter_certified"]);
    expect(q.products[0]!.priceCents).toBe(1999);
    expect(q.disclaimer).toMatch(/not a law firm/);
  });

  it("computes earliestActionDate from min_notice_days", () => {
    const q = buildQuote({ ...base, noticeTypeSlug: "notice_to_vacate" }, new Date("2026-08-27T12:00:00Z"));
    expect(q.minNoticeDays).toBe(3);
    expect(q.earliestActionDate).toBe("2026-08-30");
    expect(q.statuteCite).toContain("24.005");
  });

  it("rejects unknown state and unknown notice type", () => {
    expect(() => buildQuote({ ...base, stateCode: "ZZ" })).toThrowError(QuoteError);
    expect(() => buildQuote({ ...base, noticeTypeSlug: "nope" })).toThrowError(QuoteError);
    try { buildQuote({ ...base, stateCode: "ZZ" }); } catch (e) {
      expect((e as QuoteError).code).toBe("unknown_state");
    }
  });

  it("rejects state without a rule", () => {
    const ca = row({ id: 5, code: "CA", name: "California" });
    fixture.stateByCode.set("CA", ca);
    try { buildQuote({ ...base, stateCode: "CA" }); } catch (e) {
      expect((e as QuoteError).code).toBe("no_rule");
    }
  });
});

describe("buildQuote: debt-collector stop letter", () => {
  it("offers only the $14.99 certified stop letter and needs no first-party attestation", () => {
    const q = buildQuote({ stateCode: "TX", noticeTypeSlug: "stop_contact_collector" });
    expect(q.products).toEqual([{ slug: "stop_collector_certified", name: "Debt Collector Stop Letter — Certified + Evidence Pack", priceCents: 1499 }]);
    expect(q.statuteCite).toBe("15 U.S.C. § 1692c(c)");
    expect(q.reviewed).toBe(false);
  });
});
