import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configureTxLog, txStart, txEnd, withTx } from "../src/services/txlog.js";

const dir = mkdtempSync(join(tmpdir(), "nf-txlog-"));
beforeAll(() => configureTxLog(dir));

function lines(): Array<Record<string, unknown>> {
  const f = readdirSync(dir).find((n) => n.startsWith("txlog-"))!;
  return readFileSync(join(dir, f), "utf8").trim().split("\n").map((l) => JSON.parse(l));
}

describe("transaction log", () => {
  it("writes a start line BEFORE and an end line AFTER", () => {
    const id = txStart("mail.send", { letterId: 1 });
    txEnd(id, "mail.send", "ok", { providerId: "ltr_x" });
    const l = lines();
    const s = l.find((x) => x.txId === id && x.phase === "start")!;
    const e = l.find((x) => x.txId === id && x.phase === "end")!;
    expect(s.kind).toBe("mail.send");
    expect((s.payload as any).letterId).toBe(1);
    expect(e.status).toBe("ok");
    expect(e.providerId).toBe("ltr_x");
    expect(l.indexOf(s)).toBeLessThan(l.indexOf(e));
  });
  it("withTx logs errors and rethrows — a failed call leaves an error end line", async () => {
    await expect(withTx("payment.checkout", { ref: "abc" }, async () => { throw new Error("boom"); }))
      .rejects.toThrow("boom");
    const e = lines().filter((x) => x.kind === "payment.checkout" && x.phase === "end").pop()!;
    expect(e.status).toBe("error");
    expect(e.error).toBe("boom");
  });
  it("never logs binary payloads", async () => {
    await withTx("mail.send", { letterId: 2 }, async () => ({ pdf: Buffer.alloc(5000), id: "x" }));
    const e = lines().filter((x) => x.kind === "mail.send" && x.phase === "end").pop()!;
    expect((e.result as any).pdf).toEqual({ bytes: 5000 });
  });
});
