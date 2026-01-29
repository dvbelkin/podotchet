import { promises as fs } from "fs";
import path from "path";
import { pool } from "./db";
import { logger } from "./logger";

async function ensureTable() {
  await pool.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(50) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
  );
}

async function getAppliedVersions(): Promise<Set<string>> {
  const [rows] = (await pool.query("SELECT version FROM schema_migrations")) as any;
  return new Set((rows as Array<{ version: string }>).map((row) => row.version));
}

async function applyMigration(filePath: string, version: string) {
  const sql = await fs.readFile(filePath, "utf8");
  await pool.query(sql);
  await pool.query("INSERT INTO schema_migrations (version) VALUES (?)", [version]);
  logger.info({ message: `Applied migration ${version}` });
}

async function run() {
  const migrationsDir = path.resolve(__dirname, "..", "migrations");
  await ensureTable();
  const applied = await getAppliedVersions();
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const version = path.basename(file, ".sql");
    if (applied.has(version)) {
      continue;
    }
    await applyMigration(path.join(migrationsDir, file), version);
  }
  await pool.end();
}

run().catch((error) => {
  logger.error({ message: error.message, stack: error.stack });
  process.exit(1);
});
