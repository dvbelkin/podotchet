import mysql from "mysql2/promise";
import { config } from "./config";

export const pool = mysql.createPool({
  host: config.mysql.host,
  port: config.mysql.port,
  user: config.mysql.user,
  password: config.mysql.password,
  database: config.mysql.db,
  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,
  multipleStatements: true
});

export async function query<T>(sql: string, params?: Record<string, unknown>): Promise<T> {
  const [rows] = await pool.query(sql, params);
  return rows as T;
}
