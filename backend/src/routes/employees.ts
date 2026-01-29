import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

const employeeSchema = z.object({
  full_name: z.string().min(1).max(255),
  department: z.enum(["research", "promo", "top"]).nullable().optional(),
  is_active: z.boolean().optional()
});

const activeSchema = z.object({
  is_active: z.boolean()
});

router.use(requireAuth);

router.get("/", async (_req, res) => {
  const rows = await query<
    Array<{ id: number; full_name: string; department: string | null; is_active: number; created_at: string }>
  >("SELECT id, full_name, department, is_active, created_at FROM employees ORDER BY id");
  res.json({ items: rows });
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const data = validate(employeeSchema, req.body, res);
  if (!data) {
    return;
  }
  const isActive = data.is_active ?? true;
  const result = await query<{ insertId: number }>(
    "INSERT INTO employees (full_name, department, is_active) VALUES (:full_name, :department, :is_active)",
    {
      full_name: data.full_name,
      department: data.department ?? null,
      is_active: isActive
    }
  );
  res.status(201).json({ id: (result as any).insertId });
});

router.put("/:id", requireRole(["admin"]), async (req, res) => {
  const data = validate(employeeSchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  const isActive = data.is_active ?? true;
  await query(
    "UPDATE employees SET full_name = :full_name, department = :department, is_active = :is_active WHERE id = :id",
    {
      id,
      full_name: data.full_name,
      department: data.department ?? null,
      is_active: isActive
    }
  );
  res.json({ ok: true });
});

router.patch("/:id/active", requireRole(["admin"]), async (req, res) => {
  const data = validate(activeSchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  await query("UPDATE employees SET is_active = :is_active WHERE id = :id", { id, is_active: data.is_active });
  res.json({ ok: true });
});

export default router;
