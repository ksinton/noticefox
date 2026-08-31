// Thin query layer over mysql2 — the whole "ORM". Prepared statements only.
import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";

let pool: Pool | null = null;

export function getPool(databaseUrl = process.env.DATABASE_URL): Pool {
  if (!pool) {
    if (!databaseUrl) throw new Error("DATABASE_URL not set");
    pool = mysql.createPool({
      uri: databaseUrl,
      connectionLimit: 10,
      timezone: "Z",
      dateStrings: false,
      namedPlaceholders: false,
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) { await pool.end(); pool = null; }
}

type Param = string | number | boolean | null | Date | Buffer;
type Runner = Pool | PoolConnection;

export async function query<T extends RowDataPacket>(sql: string, params: Param[] = [], runner: Runner = getPool()): Promise<T[]> {
  const [rows] = await runner.execute<T[]>(sql, params);
  return rows;
}

export async function queryOne<T extends RowDataPacket>(sql: string, params: Param[] = [], runner: Runner = getPool()): Promise<T | null> {
  const rows = await query<T>(sql, params, runner);
  return rows[0] ?? null;
}

export async function exec(sql: string, params: Param[] = [], runner: Runner = getPool()): Promise<ResultSetHeader> {
  const [res] = await runner.execute<ResultSetHeader>(sql, params);
  return res;
}

/** Run fn inside a transaction; rolls back on throw. The ONLY way money moves. */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

// Re-export driver types so consumers never import mysql2 directly.
export type { RowDataPacket, ResultSetHeader, PoolConnection } from "mysql2/promise";

/** JSON columns come back as parsed objects from mysql2 (MariaDB 10.5+ flags
 *  them) but as strings from older servers/tests. Accept both. */
export function asJson<T>(v: unknown): T | null {
  if (v == null) return null;
  if (typeof v === "string") return v === "" ? null : (JSON.parse(v) as T);
  return v as T;
}
