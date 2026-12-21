import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkoutRequestSchema } from "../src/checkout.js";
import { UPL_ACK_TEXT, UPL_ACK_VERSION } from "../src/disclaimer.js";

const party = { name: "Pat Sender", addrLine1: "1 Main St", city: "Austin", stateCode: "TX", zip: "78701" };
const draft = {
  kind: "invoice" as const,
  facts: {
    noticeTypeSlug: "demand_letter_invoice", stateCode: "TX", amountCents: 120000,
    description: "Website design, invoice 42", dueDate: "2026-11-01",
    sender: party, recipient: { ...party, name: "Acme LLC" },
    escalation: { intent: "none" as const, attested: false }, firstParty: true as const,
  },
};

describe("checkout request: required legal acknowledgment", () => {
  it("accepts an order with the box ticked", () => {
    expect(checkoutRequestSchema.safeParse({ productSlug: "letter_evidence", draft, uplAcknowledged: true }).success).toBe(true);
  });
  it("refuses an order without it", () => {
    const r = checkoutRequestSchema.safeParse({ productSlug: "letter_evidence", draft });
    expect(r.success).toBe(false);
  });
  it("refuses an order with the box unticked", () => {
    const r = checkoutRequestSchema.safeParse({ productSlug: "letter_evidence", draft, uplAcknowledged: false });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toMatch(/does not give legal advice/);
  });
  it("migration 009 seeds the same wording as the current version", () => {
    const sql = readFileSync(fileURLToPath(new URL("../../db/migrations/009_upl_acknowledgment.sql", import.meta.url)), "utf8");
    expect(sql).toContain(`(${UPL_ACK_VERSION}, 'upl_ack_v${UPL_ACK_VERSION}', '${UPL_ACK_TEXT}'`);
  });
});
