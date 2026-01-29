import bcrypt from "bcrypt";
import { pool } from "./db";
import { config } from "./config";
import { logger } from "./logger";

async function run() {
  if (!config.adminSeed.username || !config.adminSeed.password) {
    throw new Error("ADMIN_USER and ADMIN_PASS must be set");
  }
  const [rows] = (await pool.query("SELECT id FROM users WHERE username = ?", [
    config.adminSeed.username
  ])) as any;
  if ((rows as Array<{ id: number }>).length > 0) {
    logger.info({ message: "Admin user already exists" });
    await pool.end();
    return;
  }
  const hash = await bcrypt.hash(config.adminSeed.password, 10);
  const [result] = (await pool.query(
    "INSERT INTO users (username, password_hash, role, is_active) VALUES (?, ?, 'admin', 1)",
    [config.adminSeed.username, hash]
  )) as any;
  const userId = result.insertId as number;
  await pool.query(
    "INSERT INTO employees (full_name, department, is_active, user_id) VALUES (?, NULL, 1, ?)",
    [config.adminSeed.username, userId]
  );
  await pool.query("INSERT INTO user_roles (user_id, role) VALUES (?, 'admin')", [userId]);
  logger.info({ message: "Admin user created" });
  await pool.end();
}

run().catch((error) => {
  logger.error({ message: error.message, stack: error.stack });
  process.exit(1);
});
