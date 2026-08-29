#!/usr/bin/env node
// Forward-only migration runner. Applies packages/db/migrations/*.sql in
// filename order, recording each in _migrations. No down migrations by design.
import { createConnection } from "mysql2/promise";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(dirname(fileURLToPath(import.meta.url)), "migrations");
const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set"); process.exit(1); }

const conn = await createConnection({ uri: url, multipleStatements: true });
await conn.query(`CREATE TABLE IF NOT EXISTS _migrations (
  name VARCHAR(255) PRIMARY KEY,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB`);

const [rows] = await conn.query("SELECT name FROM _migrations");
const applied = new Set(rows.map((r) => r.name));
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

for (const f of files) {
  if (applied.has(f)) continue;
  const sql = await readFile(join(dir, f), "utf8");
  console.log(`applying ${f} ...`);
  try {
    await conn.query(sql);
    await conn.query("INSERT INTO _migrations (name) VALUES (?)", [f]);
  } catch (e) {
    console.error(`FAILED in ${f}: ${e.message}`);
    process.exit(1);
  }
}
console.log(`migrations up to date (${files.length} total, ${files.filter(f => !applied.has(f)).length} newly applied)`);
await conn.end();
