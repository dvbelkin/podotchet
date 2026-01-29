import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { query } from "../db";
import { config } from "../config";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { AuthUser } from "../types/models";

const router = Router();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1)
});

router.post("/login", async (req, res) => {
  const data = validate(loginSchema, req.body, res);
  if (!data) {
    return;
  }
  const rows = await query<
    Array<{ id: number; username: string; password_hash: string; role: AuthUser["roles"][number]; is_active: number; department: string | null; full_name: string | null }>
  >(
    `SELECT u.id, u.username, u.password_hash, u.role, u.is_active,
      e.department, e.full_name
     FROM users u
     LEFT JOIN employees e ON e.user_id = u.id
     WHERE u.username = :username`,
    { username: data.username }
  );
  const user = rows[0];
  if (!user || !user.is_active) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  const ok = await bcrypt.compare(data.password, user.password_hash);
  if (!ok) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  const roleRows = await query<Array<{ role: AuthUser["roles"][number] }>>(
    "SELECT role FROM user_roles WHERE user_id = :user_id",
    { user_id: user.id }
  );
  const roles = roleRows.length > 0 ? roleRows.map((row) => row.role) : [user.role];
  const token = jwt.sign(
    {
      sub: user.id,
      username: user.username,
      roles,
      department: user.department,
      full_name: user.full_name
    },
    config.jwtSecret as jwt.Secret,
    { expiresIn: config.jwtExpiresIn as any }
  );
  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      roles,
      department: user.department,
      full_name: user.full_name
    }
  });
});

router.post("/logout", (_req, res) => {
  res.status(204).send();
});

router.get("/me", requireAuth, (req, res) => {
  return res.json({
    user: req.user
  });
});

export default router;
