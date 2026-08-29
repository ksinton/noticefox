// Public letters-sent counter (resolved decision #3). Cached 60s.
import { query } from "@noticefox/db";
import type { RowDataPacket } from "@noticefox/db";

interface CountRow extends RowDataPacket { n: number; }
let cache: { at: number; lettersSent: number } | null = null;

export async function lettersSent(): Promise<number> {
  if (cache && Date.now() - cache.at < 60_000) return cache.lettersSent;
  const row = await query<CountRow>(
    "SELECT COUNT(*) AS n FROM letters WHERE sent_at IS NOT NULL"
  );
  cache = { at: Date.now(), lettersSent: row[0]?.n ?? 0 };
  return cache.lettersSent;
}
