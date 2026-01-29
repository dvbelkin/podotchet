import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { applyDepartmentScope, canAccessDepartment, getAllowedDepartments } from "../policy";
import { Department } from "../types/models";

const router = Router();

const listSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  project_id: z.string().optional(),
  contractor_id: z.string().optional(),
  category_id: z.string().optional(),
  department: z.enum(["research", "promo", "top"]).optional(),
  target_type: z.enum(["project", "overhead"]).optional(),
  source: z.enum(["cashbox", "bank", "other"]).optional(),
  limit: z.string().optional(),
  offset: z.string().optional()
});

const transactionSchema = z.object({
  department: z.enum(["research", "promo", "top"]).optional(),
  target_type: z.enum(["project", "overhead"]),
  project_id: z.number().int().nullable().optional(),
  category_id: z.number().int(),
  contractor_id: z.number().int().nullable().optional(),
  source: z.enum(["cashbox", "bank", "other"]).optional(),
  amount: z.number(),
  currency: z.string().length(3).optional(),
  occurred_at: z.string().min(1),
  description: z.string().optional().nullable()
});

router.use(requireAuth);

router.get("/", async (req, res) => {
  const data = validate(listSchema, req.query, res);
  if (!data) {
    return;
  }
  const params: Record<string, unknown> = {};
  const where: string[] = [];
  if (data.from) {
    where.push("t.occurred_at >= :from");
    params.from = data.from;
  }
  if (data.to) {
    where.push("t.occurred_at <= :to");
    params.to = data.to;
  }
  if (data.project_id) {
    where.push("t.project_id = :project_id");
    params.project_id = Number(data.project_id);
  }
  if (data.contractor_id) {
    where.push("t.contractor_id = :contractor_id");
    params.contractor_id = Number(data.contractor_id);
  }
  if (data.category_id) {
    where.push("t.category_id = :category_id");
    params.category_id = Number(data.category_id);
  }
  if (data.target_type) {
    where.push("t.target_type = :target_type");
    params.target_type = data.target_type;
  }
  if (data.source) {
    where.push("t.source = :source");
    params.source = data.source;
  }

  const requestedDepartment = data.department as Department | undefined;
  const scopedDepartments = applyDepartmentScope(req.user!, requestedDepartment);
  if (scopedDepartments && scopedDepartments.length === 0) {
    return res.status(403).json({ message: "Forbidden" });
  }
  if (scopedDepartments && scopedDepartments.length > 0) {
    if (scopedDepartments.length === 1) {
      where.push("t.department = :department");
      params.department = scopedDepartments[0];
    } else {
      const placeholders = scopedDepartments.map((_, idx) => `:dept_${idx}`);
      where.push(`t.department IN (${placeholders.join(", ")})`);
      scopedDepartments.forEach((dept, idx) => {
        params[`dept_${idx}`] = dept;
      });
    }
  }

  const limit = Math.min(Number(data.limit ?? 50), 200);
  const offset = Number(data.offset ?? 0);
  params.limit = limit;
  params.offset = offset;
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const rows = await query<
    Array<{
      id: number;
      department: string;
      target_type: string;
      project_id: number | null;
      category_id: number;
      contractor_id: number | null;
      source: string;
      amount: string;
      currency: string;
      occurred_at: string;
      description: string | null;
      created_by_user_id: number;
      created_at: string;
      updated_at: string | null;
    }>
  >(
    `SELECT t.* FROM transactions t ${whereSql} ORDER BY t.occurred_at DESC, t.id DESC LIMIT :limit OFFSET :offset`,
    params
  );
  res.json({ items: rows, limit, offset });
});

async function loadCategory(categoryId: number) {
  const rows = await query<Array<{ id: number; target_type: string; requires_contractor: number }>>(
    "SELECT id, target_type, requires_contractor FROM expense_categories WHERE id = :id",
    { id: categoryId }
  );
  return rows[0];
}

function validateCategoryTarget(categoryTarget: string, targetType: string) {
  if (targetType === "project") {
    return categoryTarget === "project" || categoryTarget === "both";
  }
  return categoryTarget === "overhead" || categoryTarget === "both";
}

function resolveDepartmentForWrite(userRoles: string[], allowed: Department[], requested?: Department | null) {
  if (userRoles.includes("admin")) {
    if (!requested) {
      return { error: "Department is required" };
    }
    return { department: requested };
  }
  if (requested && !allowed.includes(requested)) {
    return { error: "Forbidden", status: 403 };
  }
  if (requested) {
    return { department: requested };
  }
  if (allowed.length === 1) {
    return { department: allowed[0] };
  }
  return { error: "Department is required" };
}

router.post("/", async (req, res) => {
  const data = validate(transactionSchema, req.body, res);
  if (!data) {
    return;
  }
  if (!data.amount || Number(data.amount) === 0) {
    return res.status(400).json({ message: "Amount must be non-zero" });
  }
  const category = await loadCategory(data.category_id);
  if (!category) {
    return res.status(400).json({ message: "Invalid category" });
  }
  if (!validateCategoryTarget(category.target_type, data.target_type)) {
    return res.status(400).json({ message: "Category does not match target type" });
  }
  if (category.requires_contractor && !data.contractor_id) {
    return res.status(400).json({ message: "Contractor is required" });
  }
  const projectId = data.target_type === "project" ? data.project_id ?? null : null;
  if (data.target_type === "project" && !projectId) {
    return res.status(400).json({ message: "Project is required" });
  }

  const allowed = getAllowedDepartments(req.user!);
  const resolved = resolveDepartmentForWrite(req.user!.roles, allowed, data.department ?? null);
  if (resolved.error) {
    return res.status(resolved.status ?? 400).json({ message: resolved.error });
  }

  const result = await query<{ insertId: number }>(
    "INSERT INTO transactions (department, target_type, project_id, category_id, contractor_id, source, amount, currency, occurred_at, description, created_by_user_id) VALUES (:department, :target_type, :project_id, :category_id, :contractor_id, :source, :amount, :currency, :occurred_at, :description, :created_by_user_id)",
    {
      department: resolved.department,
      target_type: data.target_type,
      project_id: projectId,
      category_id: data.category_id,
      contractor_id: data.contractor_id ?? null,
      source: data.source ?? "cashbox",
      amount: data.amount,
      currency: data.currency ?? "RUB",
      occurred_at: data.occurred_at,
      description: data.description ?? null,
      created_by_user_id: req.user!.id
    }
  );
  res.status(201).json({ id: (result as any).insertId });
});

router.put("/:id", async (req, res) => {
  const data = validate(transactionSchema, req.body, res);
  if (!data) {
    return;
  }
  if (!data.amount || Number(data.amount) === 0) {
    return res.status(400).json({ message: "Amount must be non-zero" });
  }
  const id = Number(req.params.id);
  const rows = await query<Array<{ id: number; department: Department }>>(
    "SELECT id, department FROM transactions WHERE id = :id",
    { id }
  );
  const existing = rows[0];
  if (!existing) {
    return res.status(404).json({ message: "Not found" });
  }
  if (!canAccessDepartment(req.user!, existing.department)) {
    return res.status(403).json({ message: "Forbidden" });
  }

  const category = await loadCategory(data.category_id);
  if (!category) {
    return res.status(400).json({ message: "Invalid category" });
  }
  if (!validateCategoryTarget(category.target_type, data.target_type)) {
    return res.status(400).json({ message: "Category does not match target type" });
  }
  if (category.requires_contractor && !data.contractor_id) {
    return res.status(400).json({ message: "Contractor is required" });
  }
  const projectId = data.target_type === "project" ? data.project_id ?? null : null;
  if (data.target_type === "project" && !projectId) {
    return res.status(400).json({ message: "Project is required" });
  }

  const allowed = getAllowedDepartments(req.user!);
  const resolved = resolveDepartmentForWrite(req.user!.roles, allowed, (data.department ?? existing.department) as Department);
  if (resolved.error) {
    return res.status(resolved.status ?? 400).json({ message: resolved.error });
  }

  await query(
    "UPDATE transactions SET department = :department, target_type = :target_type, project_id = :project_id, category_id = :category_id, contractor_id = :contractor_id, source = :source, amount = :amount, currency = :currency, occurred_at = :occurred_at, description = :description, updated_at = CURRENT_TIMESTAMP WHERE id = :id",
    {
      id,
      department: resolved.department,
      target_type: data.target_type,
      project_id: projectId,
      category_id: data.category_id,
      contractor_id: data.contractor_id ?? null,
      source: data.source ?? "cashbox",
      amount: data.amount,
      currency: data.currency ?? "RUB",
      occurred_at: data.occurred_at,
      description: data.description ?? null
    }
  );
  res.json({ ok: true });
});

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const rows = await query<Array<{ id: number; department: Department }>>(
    "SELECT id, department FROM transactions WHERE id = :id",
    { id }
  );
  const existing = rows[0];
  if (!existing) {
    return res.status(404).json({ message: "Not found" });
  }
  if (!canAccessDepartment(req.user!, existing.department)) {
    return res.status(403).json({ message: "Forbidden" });
  }
  await query("DELETE FROM transactions WHERE id = :id", { id });
  res.json({ ok: true });
});

export default router;
