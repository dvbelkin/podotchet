import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

const categorySchema = z.object({
  name: z.string().min(1).max(255),
  target_type: z.enum(["project", "overhead", "both"]),
  requires_contractor: z.boolean().optional(),
  is_active: z.boolean().optional()
});

router.use(requireAuth);

router.get("/", async (_req, res) => {
  const rows = await query<
    Array<{ id: number; name: string; target_type: string; requires_contractor: number; is_active: number; created_at: string }>
  >("SELECT id, name, target_type, requires_contractor, is_active, created_at FROM expense_categories ORDER BY name");
  res.json({ items: rows });
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const data = validate(categorySchema, req.body, res);
  if (!data) {
    return;
  }
  const result = await query<{ insertId: number }>(
    "INSERT INTO expense_categories (name, target_type, requires_contractor, is_active) VALUES (:name, :target_type, :requires_contractor, :is_active)",
    {
      name: data.name,
      target_type: data.target_type,
      requires_contractor: data.requires_contractor ?? false,
      is_active: data.is_active ?? true
    }
  );
  res.status(201).json({ id: (result as any).insertId });
});

router.put("/:id", requireRole(["admin"]), async (req, res) => {
  const data = validate(categorySchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  await query(
    "UPDATE expense_categories SET name = :name, target_type = :target_type, requires_contractor = :requires_contractor, is_active = :is_active WHERE id = :id",
    {
      id,
      name: data.name,
      target_type: data.target_type,
      requires_contractor: data.requires_contractor ?? false,
      is_active: data.is_active ?? true
    }
  );
  res.json({ ok: true });
});

router.patch("/:id/active", requireRole(["admin"]), async (req, res) => {
  const data = validate(z.object({ is_active: z.boolean() }), req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  await query("UPDATE expense_categories SET is_active = :is_active WHERE id = :id", { id, is_active: data.is_active });
  res.json({ ok: true });
});

export default router;
