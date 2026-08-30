// Durable scheduled-job engine (architecture: multi-step notice sequences).
// Jobs live in scheduled_jobs; the worker claims due rows with
// SELECT ... FOR UPDATE SKIP LOCKED, so multiple API instances are safe.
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

export async function scheduleJob(kindSlug: string, runAt: Date, letterId: number | null, payload: unknown): Promise<number> {
  const kindId = lookupJobKindId(kindSlug);
  const res = await exec(
    "INSERT INTO scheduled_jobs (kind_id, run_at, letter_id, payload_json) VALUES (?, ?, ?, ?)",
    [kindId, runAt, letterId, payload == null ? null : JSON.stringify(payload)],
  );
  return res.insertId;
}

// Job kinds are a tiny fixed vocabulary; resolve via lu registry-free map to
// avoid widening the Registry interface for three rows.
const JOB_KIND_IDS: Record<string, number> = { sequence_step: 1, followup_reminder: 2, rebuild_evidence: 3 };
const JOB_KIND_SLUGS: Record<number, string> = { 1: "sequence_step", 2: "followup_reminder", 3: "rebuild_evidence" };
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

/** Create scheduled_jobs rows realizing a letter's sequence, starting now. */
export async function scheduleSequenceForLetter(letterId: number, steps: SequenceStep[], start = new Date()): Promise<number[]> {
  const ids: number[] = [];
  for (const { offsetDays, step } of planSequence(steps)) {
    const runAt = new Date(start);
    runAt.setUTCDate(runAt.getUTCDate() + offsetDays);
    ids.push(await scheduleJob("sequence_step", runAt, letterId, step));
  }
  return ids;
}
