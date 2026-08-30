import { describe, it, expect } from "vitest";
import { planSequence, sha256, type SequenceStep } from "../src/services/jobs.js";

const IA_SEQUENCE: SequenceStep[] = [
  { step: "mail", classes: ["first_class", "certified_err"], doc: "primary" },
  { step: "wait", days: 7, reason: "3-day cure + 4-day mail buffer" },
  { step: "mail", classes: ["first_class", "certified_err"], doc: "second_notice", template: "ia_notice_to_quit_648_3", pending_template: true },
];

describe("planSequence", () => {
  it("schedules the Iowa dual-mail + delayed second notice correctly", () => {
    const plan = planSequence(IA_SEQUENCE);
    expect(plan).toHaveLength(2);                       // two mail events (wait is not a job)
    expect(plan[0]!.offsetDays).toBe(0);                // day 0: dual mailing
    expect(plan[0]!.step.classes).toEqual(["first_class", "certified_err"]);
    expect(plan[1]!.offsetDays).toBe(7);                // day 7: second notice
    expect(plan[1]!.step.doc).toBe("second_notice");
  });
  it("accumulates multiple waits", () => {
    const plan = planSequence([
      { step: "wait", days: 2 },
      { step: "mail", doc: "a" },
      { step: "wait", days: 3 },
      { step: "mail", doc: "b" },
    ]);
    expect(plan.map((p) => p.offsetDays)).toEqual([2, 5]);
  });
  it("empty and mail-only sequences plan sanely", () => {
    expect(planSequence([])).toEqual([]);
    expect(planSequence([{ step: "mail", doc: "x" }])[0]!.offsetDays).toBe(0);
  });
});

describe("confirmation gate", () => {
  it("IA sequence marks the final step as confirmation-gated", () => {
    const seq: SequenceStep[] = [
      { step: "mail", classes: ["first_class", "certified_err"], doc: "primary" },
      { step: "wait", days: 7 },
      { step: "mail", doc: "second_notice", requires_confirmation: true, confirm_lead_days: 2 },
    ];
    const plan = planSequence(seq);
    expect(plan[1]!.step.requires_confirmation).toBe(true);
    expect(plan[1]!.step.confirm_lead_days).toBe(2);
    expect(plan[0]!.step.requires_confirmation).toBeUndefined();  // first mailing is unconditional
  });
});

describe("token hashing", () => {
  it("sha256 is deterministic and hex-shaped", () => {
    expect(sha256("abc")).toBe(sha256("abc"));
    expect(sha256("abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256("abc")).not.toBe(sha256("abd"));
  });
});
