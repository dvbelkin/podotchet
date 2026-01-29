import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

const router = Router();

const contractorSchema = z.object({
  full_name: z.string().min(1).max(255),
  is_active: z.boolean().optional()
});

router.use(requireAuth);

router.get("/", async (_req, res) => {
  const rows = await query<
    Array<{ id: number; full_name: string; is_active: number; created_at: string }>
  >("SELECT id, full_name, is_active, created_at FROM contractors ORDER BY full_name");
  res.json({ items: rows });
});

router.post("/", requireRole(["admin"]), async (req, res) => {
  const data = validate(contractorSchema, req.body, res);
  if (!data) {
    return;
  }
  const result = await query<{ insertId: number }>(
    "INSERT INTO contractors (full_name, is_active) VALUES (:full_name, :is_active)",
    { full_name: data.full_name, is_active: data.is_active ?? true }
  );
  res.status(201).json({ id: (result as any).insertId });
});

router.put("/:id", requireRole(["admin"]), async (req, res) => {
  const data = validate(contractorSchema, req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  await query("UPDATE contractors SET full_name = :full_name, is_active = :is_active WHERE id = :id", {
    id,
    full_name: data.full_name,
    is_active: data.is_active ?? true
  });
  res.json({ ok: true });
});

router.patch("/:id/active", requireRole(["admin"]), async (req, res) => {
  const data = validate(z.object({ is_active: z.boolean() }), req.body, res);
  if (!data) {
    return;
  }
  const id = Number(req.params.id);
  await query("UPDATE contractors SET is_active = :is_active WHERE id = :id", { id, is_active: data.is_active });
  res.json({ ok: true });
});

export default router;
