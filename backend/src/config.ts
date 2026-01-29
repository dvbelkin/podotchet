import dotenv from "dotenv";

dotenv.config();

function requireEnv(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env: ${key}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 8000),
  jwtSecret: requireEnv("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "8h",
  mysql: {
    host: requireEnv("MYSQL_HOST"),
    port: Number(process.env.MYSQL_PORT ?? 3306),
    db: requireEnv("MYSQL_DB"),
    user: requireEnv("MYSQL_USER"),
    password: requireEnv("MYSQL_PASSWORD")
  },
  corsOrigin: process.env.CORS_ORIGIN ?? "",
  logLevel: process.env.LOG_LEVEL ?? "info",
  adminSeed: {
    username: process.env.ADMIN_USER ?? "",
    password: process.env.ADMIN_PASS ?? ""
  }
};
