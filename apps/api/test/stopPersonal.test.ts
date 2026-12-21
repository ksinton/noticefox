import { describe, it, expect, beforeAll } from "vitest";
import { renderStopPersonalHtml } from "../src/services/stopPersonalTemplate.js";
import { configurePartyKeys, partyKey } from "../src/services/partyKey.js";
import { screenText } from "../src/services/contentScreen.js";
import type { StopPersonalRequest } from "@noticefox/shared";
import { stopPersonalRequestSchema } from "@noticefox/shared";

const base: StopPersonalRequest = {
  noticeTypeSlug: "stop_contact_personal",
  stateCode: "CO",
  recipient: { name: "Jordan Example", addrLine1: "9 Oak Ave", city: "Denver", stateCode: "CO", zip: "80202" },
  sender: { name: "Sam <Sender>", addrLine1: "77 Hidden Lane", addrLine2: "Apt 4", city: "Boulder", stateCode: "CO", zip: "80301" },
  senderAddressIsAcpSubstitute: false,
  relationship: "neighbor",
  channels: ["text", "phone"],
  includeNextSteps: true,
  safety: { threatenedViolence: false, weaponsAccess: false },
  attest: { noOrderAgainstMe: true, noStopLetterFromRecipient: true, addressNotTracked: true, misuseWarningRead: true, truthful: true },
};

describe("stop_personal_v1 template", () => {
  const html = renderStopPersonalHtml(base, { reviewed: true }, { todayISO: "2026-12-20" });

  it("never prints the sender's address", () => {
    expect(html).not.toMatch(/Hidden Lane|Boulder|80301/);
    expect(html).toContain("9 Oak Ave");   // recipient's address is the mailing block
  });
  it("asks them to stop all contact on the chosen channels and not to reply", () => {
    expect(html).toMatch(/stop all contact with me/);
    expect(html).toMatch(/text and app messages/);
    expect(html).toMatch(/phone calls/);
    expect(html).toMatch(/Do not reply/);
  });
  it("makes no money demand", () => {
    expect(html).not.toMatch(/\$|pay|damages|compensation/i);
  });
  it("includes the next-steps sentence only when chosen", () => {
    expect(html).toMatch(/seek a protective order/);
    expect(renderStopPersonalHtml({ ...base, includeNextSteps: false }, { reviewed: true })).not.toMatch(/seek a protective order/);
  });
  it("escapes names", () => {
    expect(html).toContain("Sam &lt;Sender&gt;");
    expect(html).not.toContain("<Sender>");
  });
  it("shows the DRAFT banner until an attorney has reviewed it", () => {
    expect(renderStopPersonalHtml(base, { reviewed: false })).toMatch(/DRAFT — PENDING ATTORNEY REVIEW/);
    expect(html).not.toMatch(/DRAFT — PENDING/);
  });
});

describe("stop_personal schema", () => {
  it("accepts a complete request", () => {
    expect(stopPersonalRequestSchema.safeParse(base).success).toBe(true);
  });
  it("refuses when the recipient has an order against the sender", () => {
    const r = stopPersonalRequestSchema.safeParse({ ...base, attest: { ...base.attest, noOrderAgainstMe: false } });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]!.message).toMatch(/protective or restraining order/);
  });
  it("requires at least one contact channel", () => {
    expect(stopPersonalRequestSchema.safeParse({ ...base, channels: [] }).success).toBe(false);
  });
});

describe("party keys", () => {
  beforeAll(() => configurePartyKeys("test-secret"));
  it("match the same person despite case, punctuation and street-word spelling", () => {
    const a = partyKey({ name: "Jordan Example", addrLine1: "9 Oak Avenue", addrLine2: "Apartment 2", city: "Denver", stateCode: "co", zip: "80202-1234" });
    const b = partyKey({ name: "JORDAN  EXAMPLE", addrLine1: "9 Oak Ave.", addrLine2: "Apt 2", city: "denver", stateCode: "CO", zip: "80202" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
  it("differ for a different person at the same address", () => {
    const p = { addrLine1: "9 Oak Ave", city: "Denver", stateCode: "CO", zip: "80202" };
    expect(partyKey({ name: "Jordan Example", ...p })).not.toBe(partyKey({ name: "Riley Example", ...p }));
  });
});

describe("content screen for harassment letters", () => {
  it("blocks threat wording typed into a name field", () => {
    expect(screenText("stop_personal", { recipient: "Jordan, I will hurt you", sender: "Sam" }).ok).toBe(false);
    expect(screenText("stop_personal", { recipient: "Jordan Example", sender: "Sam or else" }).ok).toBe(false);
    expect(screenText("stop_personal", { recipient: "Jordan Example", sender: "Sam Sender" }).ok).toBe(true);
  });
  it("does not apply the violence list to pre-suit facts", () => {
    expect(screenText("presuit", { injury: "The heater hurt my hand." }).ok).toBe(true);
  });
});
