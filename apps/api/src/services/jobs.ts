// Durable scheduled-job engine (architecture: multi-step notice sequences).
// Jobs live in scheduled_jobs; the worker claims due rows with
// SELECT ... FOR UPDATE SKIP LOCKED, so multiple API instances are safe.
import { createHash, randomBytes } from "node:crypto";
import { query, exec, withTransaction, type RowDataPacket } from "@noticefox/db";

export interface JobRow extends RowDataPacket {
  id: number; kind_id: number; status_id: number; letter_id: number | null;
  run_at: Date; payload_json: string | null; attempts: number;
}

export type JobProcessor = (job: JobRow) => Promise<void>;
const processors = new Map<string, JobProcessor>();

export function registerProcessor(kindSlug: string, fn: JobProcessor): void {
  processors.set(kindSlug, fn);
}

export async function scheduleJob(kindSlug: string, runAt: Date, letterId: number | null, payload: unknown, statusId: number = 1): Promise<number> {
  const kindId = lookupJobKindId(kindSlug);
  const res = await exec(
    "INSERT INTO scheduled_jobs (kind_id, status_id, run_at, letter_id, payload_json) VALUES (?, ?, ?, ?, ?)",
    [kindId, statusId, runAt, letterId, payload == null ? null : JSON.stringify(payload)],
  );
  return res.insertId;
}

// Job kinds are a tiny fixed vocabulary; resolve via lu registry-free map to
// avoid widening the Registry interface for three rows.
const JOB_KIND_IDS: Record<string, number> = { sequence_step: 1, followup_reminder: 2, rebuild_evidence: 3, send_confirmation_request: 4 };
const JOB_KIND_SLUGS: Record<number, string> = { 1: "sequence_step", 2: "followup_reminder", 3: "rebuild_evidence", 4: "send_confirmation_request" };
export const JOB_STATUS = { pending: 1, running: 2, done: 3, failed: 4, cancelled: 5, blocked: 6 } as const;
function lookupJobKindId(slug: string): number {
  const id = JOB_KIND_IDS[slug];
  if (!id) throw new Error(`unknown job kind: ${slug}`);
  return id;
}

const MAX_ATTEMPTS = 5;

/** Claim and run one batch of due jobs. Returns number processed. */
export async function runDueJobs(batch = 10): Promise<number> {
  const claimed = await withTransaction(async (conn) => {
    const rows = await query<JobRow>(
      `SELECT id, kind_id, status_id, letter_id, run_at, payload_json, attempts
         FROM scheduled_jobs
        WHERE status_id = 1 AND run_at <= NOW(3)
        ORDER BY run_at LIMIT ? FOR UPDATE SKIP LOCKED`,
      [batch], conn,
    );
    for (const r of rows) {
      await exec("UPDATE scheduled_jobs SET status_id = 2, attempts = attempts + 1 WHERE id = ?", [r.id], conn);
    }
    return rows;
  });

  for (const job of claimed) {
    const slug = JOB_KIND_SLUGS[job.kind_id] ?? "unknown";
    const fn = processors.get(slug);
    try {
      if (!fn) throw new Error(`no processor registered for ${slug}`);
      await fn(job);
      await exec("UPDATE scheduled_jobs SET status_id = 3, completed_at = NOW(3) WHERE id = ?", [job.id]);
    } catch (e) {
      const failedForGood = job.attempts + 1 >= MAX_ATTEMPTS;
      await exec(
        "UPDATE scheduled_jobs SET status_id = ?, last_error = ?, run_at = DATE_ADD(NOW(3), INTERVAL POW(2, attempts) MINUTE) WHERE id = ?",
        [failedForGood ? 4 : 1, String((e as Error).message).slice(0, 2000), job.id],
      );
    }
  }
  return claimed.length;
}

let timer: ReturnType<typeof setInterval> | null = null;
export function startJobWorker(intervalSeconds = 60): void {
  if (timer) return;
  timer = setInterval(() => { void runDueJobs().catch(() => {}); }, intervalSeconds * 1000);
  timer.unref();
}
export function stopJobWorker(): void { if (timer) clearInterval(timer); timer = null; }

// ---- Default processors (real Lob dispatch lands with the send build) ----
registerProcessor("send_confirmation_request", async (job) => {
  // Placeholder until Resend email lands: mark the ask as requested and log an
  // event. The real processor emails (later SMS) the landlord two buttons:
  // "Still unpaid — send the final notice" / "They paid — stop everything."
  const payload = job.payload_json ? JSON.parse(job.payload_json) as { jobId?: number } : {};
  if (payload.jobId) {
    await exec("UPDATE sequence_confirmations SET requested_at = NOW(3) WHERE job_id = ?", [payload.jobId]);
  }
  if (job.letter_id) {
    await exec(
      "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, 3, 2, JSON_OBJECT('event','confirmation_requested'), NOW(3))",
      [job.letter_id],
    );
  }
});

registerProcessor("sequence_step", async (job) => {
  // Placeholder until Lob dispatch exists: record the step in letter_events so
  // the timeline shows the sequence advancing; throws nothing = success.
  if (!job.letter_id) return;
  await exec(
    "INSERT INTO letter_events (letter_id, status_id, source_id, payload_json, occurred_at) VALUES (?, 3, 2, ?, NOW(3))",
    [job.letter_id, job.payload_json],
  );
});

// ---- Sequence planner: rule.sequence_json -> scheduled jobs ----
export interface SequenceStep {
  step: "mail" | "wait";
  days?: number;
  classes?: string[];
  doc?: string;
  template?: string;
  pending_template?: boolean;
  reason?: string;
  requires_confirmation?: boolean;   // final-letter gate: never sends without landlord OK
  confirm_lead_days?: number;        // how far ahead we ask (default 2)
}

/** Compute the (offsetDays, step) list for mail steps in a sequence. */
export function planSequence(steps: SequenceStep[]): Array<{ offsetDays: number; step: SequenceStep }> {
  const out: Array<{ offsetDays: number; step: SequenceStep }> = [];
  let offset = 0;
  for (const s of steps) {
    if (s.step === "wait") { offset += s.days ?? 0; continue; }
    out.push({ offsetDays: offset, step: s });
  }
  return out;
}

/**
 * Create scheduled_jobs rows realizing a letter's sequence, starting now.
 * Confirmation-gated steps are created BLOCKED with a confirmation token and a
 * "payment check" request scheduled confirm_lead_days ahead — the blocked job
 * can only run after confirmLandlordStillUnpaid() flips it to pending.
 */
export async function scheduleSequenceForLetter(letterId: number, steps: SequenceStep[], start = new Date()): Promise<number[]> {
  const ids: number[] = [];
  for (const { offsetDays, step } of planSequence(steps)) {
    const runAt = new Date(start);
    runAt.setUTCDate(runAt.getUTCDate() + offsetDays);
    if (step.requires_confirmation) {
      const jobId = await scheduleJob("sequence_step", runAt, letterId, step, JOB_STATUS.blocked);
      const token = randomBytes(24).toString("base64url");
      await exec(
        "INSERT INTO sequence_confirmations (letter_id, job_id, token_hash) VALUES (?, ?, ?)",
        [letterId, jobId, sha256(token)],
      );
      const askAt = new Date(runAt);
      askAt.setUTCDate(askAt.getUTCDate() - (step.confirm_lead_days ?? 2));
      await scheduleJob("send_confirmation_request", askAt < start ? start : askAt, letterId, { jobId, token, doc: step.doc });
      ids.push(jobId);
    } else {
      ids.push(await scheduleJob("sequence_step", runAt, letterId, step));
    }
  }
  return ids;
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export interface ConfirmationRow extends RowDataPacket {
  id: number; letter_id: number; job_id: number;
  confirmed_at: Date | null; cancelled_at: Date | null;
}

/** Landlord clicked "still unpaid — send it": unblock the gated mail job. */
export async function confirmStillUnpaid(token: string): Promise<boolean> {
  return withTransaction(async (conn) => {
    const row = (await query<ConfirmationRow>(
      "SELECT id, letter_id, job_id, confirmed_at, cancelled_at FROM sequence_confirmations WHERE token_hash = ? FOR UPDATE",
      [sha256(token)], conn,
    ))[0];
    if (!row || row.cancelled_at) return false;
    if (row.confirmed_at) return true; // idempotent
    await exec("UPDATE sequence_confirmations SET confirmed_at = NOW(3) WHERE id = ?", [row.id], conn);
    await exec("UPDATE scheduled_jobs SET status_id = 1 WHERE id = ? AND status_id = 6", [row.job_id], conn);
    return true;
  });
}

/** Landlord clicked "they paid — stop": cancel the gated job for good. */
export async function cancelSequence(token: string): Promise<boolean> {
  return withTransaction(async (conn) => {
    const row = (await query<ConfirmationRow>(
      "SELECT id, letter_id, job_id, confirmed_at, cancelled_at FROM sequence_confirmations WHERE token_hash = ? FOR UPDATE",
      [sha256(token)], conn,
    ))[0];
    if (!row || row.confirmed_at) return false; // already sent/authorized
    if (row.cancelled_at) return true;
    await exec("UPDATE sequence_confirmations SET cancelled_at = NOW(3) WHERE id = ?", [row.id], conn);
    await exec("UPDATE scheduled_jobs SET status_id = 5 WHERE id = ? AND status_id IN (1, 6)", [row.job_id], conn);
    return true;
  });
}
