import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { pool, query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

const roleSchema = z.enum(["admin", "research", "promo", "top"]);

const createSchema = z.object({
  username: z.string().min(3).max(64),
  password: z.string().min(6),
  roles: z.array(roleSchema).min(1),
  is_active: z.boolean().optional(),
  full_name: z.string().min(1).max(255),
  department: z.enum(["research", "promo", "top"]).nullable().optional()
});

const updateSchema = z.object({
  roles: z.array(roleSchema).min(1).optional(),
  is_active: z.boolean().optional(),
  reset_password: z.string().min(6).optional(),
  full_name: z.string().min(1).max(255).optional(),
  department: z.enum(["research", "promo", "top"]).nullable().optional()
});

router.use(requireAuth, requireRole(["admin"]));

router.get("/", async (_req, res) => {
  const rows = await query<
    Array<{
      id: number;
      username: string;
      role: string;
      is_active: number;
      created_at: string;
      full_name: string | null;
      department: string | null;
    }>
  >(
    `SELECT u.id, u.username, u.role, u.is_active, u.created_at,
      e.full_name, e.department
     FROM users u
     LEFT JOIN employees e ON e.user_id = u.id
     ORDER BY u.id`
  );
  const roleRows = await query<Array<{ user_id: number; role: string }>>(
    "SELECT user_id, role FROM user_roles ORDER BY user_id"
  );
  const roleMap = new Map<number, string[]>();
  for (const row of roleRows) {
    const list = roleMap.get(row.user_id) ?? [];
    list.push(row.role);
    roleMap.set(row.user_id, list);
  }
  const items = rows.map((row) => ({
    ...row,
    roles: roleMap.get(row.id) ?? [row.role]
  }));
  res.json({ items });
});

router.post("/", async (req, res) => {
  const data = validate(createSchema, req.body, res);
  if (!data) {
    return;
  }
  const hash = await bcrypt.hash(data.password, 10);
  const isActive = data.is_active ?? true;
  const primaryRole = data.roles.includes("admin") ? "admin" : data.roles[0];
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = (await conn.query(
      "INSERT INTO users (username, password_hash, role, is_active) VALUES (?, ?, ?, ?)",
      [data.username, hash, primaryRole, isActive]
    )) as any;
    const userId = result.insertId as number;
    await conn.query(
      "INSERT INTO employees (full_name, department, is_active, user_id) VALUES (?, ?, ?, ?)",
      [data.full_name, data.department ?? null, isActive, userId]
    );
    const roleValues = data.roles.map((role) => [userId, role]);
    await conn.query("INSERT INTO user_roles (user_id, role) VALUES ?", [roleValues]);
    await conn.commit();
    res.status(201).json({ id: userId });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
});

router.put("/:id", async (req, res) => {
  const data = validate(updateSchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  const fields: string[] = [];
  const params: Record<string, unknown> = { id };
  if (data.roles && data.roles.length > 0) {
    const primaryRole = data.roles.includes("admin") ? "admin" : data.roles[0];
    fields.push("role = :role");
    params.role = primaryRole;
  }
  if (typeof data.is_active === "boolean") {
    fields.push("is_active = :is_active");
    params.is_active = data.is_active;
  }
  if (data.reset_password) {
    const hash = await bcrypt.hash(data.reset_password, 10);
    fields.push("password_hash = :password_hash");
    params.password_hash = hash;
  }
  const hasEmployeeUpdates =
    typeof data.full_name === "string" || typeof data.department !== "undefined" || typeof data.is_active === "boolean";
  const hasRoleUpdates = Array.isArray(data.roles);
  if (fields.length === 0 && !hasEmployeeUpdates && !hasRoleUpdates) {
    return res.status(400).json({ message: "No updates provided" });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (fields.length > 0) {
      await conn.query("UPDATE users SET " + fields.join(", ") + " WHERE id = :id", params);
    }
    if (hasRoleUpdates) {
      await conn.query("DELETE FROM user_roles WHERE user_id = ?", [id]);
      if (data.roles && data.roles.length > 0) {
        const roleValues = data.roles.map((role) => [id, role]);
        await conn.query("INSERT INTO user_roles (user_id, role) VALUES ?", [roleValues]);
      }
    }
    if (hasEmployeeUpdates) {
      const [rows] = (await conn.query("SELECT id FROM employees WHERE user_id = ?", [id])) as any;
      if (rows.length > 0) {
        const empFields: string[] = [];
        const empParams: any[] = [];
        if (typeof data.full_name === "string") {
          empFields.push("full_name = ?");
          empParams.push(data.full_name);
        }
        if (typeof data.department !== "undefined") {
          empFields.push("department = ?");
          empParams.push(data.department ?? null);
        }
        if (typeof data.is_active === "boolean") {
          empFields.push("is_active = ?");
          empParams.push(data.is_active);
        }
        if (empFields.length > 0) {
          await conn.query(`UPDATE employees SET ${empFields.join(", ")} WHERE user_id = ?`, [...empParams, id]);
        }
      } else {
        await conn.query(
          "INSERT INTO employees (full_name, department, is_active, user_id) VALUES (?, ?, ?, ?)",
          [data.full_name ?? "", data.department ?? null, data.is_active ?? true, id]
        );
      }
    }
    await conn.commit();
    res.json({ ok: true });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
});

export default router;
