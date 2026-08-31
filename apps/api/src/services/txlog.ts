// Append-only transaction log — a second source of truth outside the DB.
// One JSON object per line (JSONL), one file per UTC day, fsync'd per write.
// Every external side effect (payment, mail dispatch, email) is bracketed:
//   {phase:"start", txId, kind, payload}      -- BEFORE the call
//   {phase:"end",   txId, kind, status, result|error} -- AFTER the call
// A "start" with no matching "end" = the process died mid-call: replay candidate.
import { openSync, writeSync, fsyncSync, closeSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

let dir = process.env.TXLOG_DIR ?? "./txlog";
export function configureTxLog(directory: string): void { dir = directory; }

function fileFor(date = new Date()): string {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return join(dir, `txlog-${date.toISOString().slice(0, 10)}.jsonl`);
}

function appendLine(obj: Record<string, unknown>): void {
  const fd = openSync(fileFor(), "a");
  try {
    writeSync(fd, JSON.stringify(obj) + "\n");
    fsyncSync(fd);           // durable before we proceed to the external call
  } finally {
    closeSync(fd);
  }
}

export type TxKind = "payment.checkout" | "payment.webhook" | "payment.refund" | "mail.send" | "email.send" | "fulfillment";

export function txStart(kind: TxKind, payload: Record<string, unknown>, txId = randomUUID()): string {
  appendLine({ ts: new Date().toISOString(), phase: "start", txId, kind, payload });
  return txId;
}

export function txEnd(txId: string, kind: TxKind, status: "ok" | "error", result: Record<string, unknown> = {}): void {
  appendLine({ ts: new Date().toISOString(), phase: "end", txId, kind, status, ...result });
}

/** Run fn bracketed by start/end entries; rethrows after logging. */
export async function withTx<T>(kind: TxKind, payload: Record<string, unknown>, fn: (txId: string) => Promise<T>): Promise<T> {
  const txId = txStart(kind, payload);
  try {
    const out = await fn(txId);
    txEnd(txId, kind, "ok", { result: summarize(out) });
    return out;
  } catch (e) {
    txEnd(txId, kind, "error", { error: String((e as Error).message ?? e) });
    throw e;
  }
}

function summarize(v: unknown): unknown {
  if (v == null || typeof v !== "object") return v;
  // never log binary payloads (PDF buffers) — keep the log small and replayable
  if (Buffer.isBuffer(v)) return { bytes: v.length };
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = Buffer.isBuffer(val) ? { bytes: val.length } : val;
  }
  return out;
}
