import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

const projectSchema = z.object({
  code: z.string().min(1).max(32),
  name: z.string().min(1).max(255),
  customer_name: z.string().max(255).nullable().optional(),
  is_active: z.boolean().optional()
});

const activeSchema = z.object({
  is_active: z.boolean()
});

router.use(requireAuth);

router.get("/", async (_req, res) => {
  const rows = await query<Array<{ id: number; code: string; name: string; customer_name: string | null; is_active: number; created_at: string }>>(
    "SELECT id, code, name, customer_name, is_active, created_at FROM projects ORDER BY id"
  );
  res.json({ items: rows });
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const data = validate(projectSchema, req.body, res);
  if (!data) {
    return;
  }
  const isActive = data.is_active ?? true;
  const result = await query<{ insertId: number }>(
    "INSERT INTO projects (code, name, customer_name, is_active) VALUES (:code, :name, :customer_name, :is_active)",
    {
      code: data.code,
      name: data.name,
      customer_name: data.customer_name ?? null,
      is_active: isActive
    }
  );
  res.status(201).json({ id: (result as any).insertId });
});

router.put("/:id", requireRole(["admin"]), async (req, res) => {
  const data = validate(projectSchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  const isActive = data.is_active ?? true;
  await query(
    "UPDATE projects SET code = :code, name = :name, customer_name = :customer_name, is_active = :is_active WHERE id = :id",
    {
      id,
      code: data.code,
      name: data.name,
      customer_name: data.customer_name ?? null,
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
  await query("UPDATE projects SET is_active = :is_active WHERE id = :id", { id, is_active: data.is_active });
  res.json({ ok: true });
});

export default router;
