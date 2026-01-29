import { Router } from "express";
import { z } from "zod";
import { query } from "../db";
import { validate } from "../validation";
import { requireAuth } from "../middleware/auth";
import { applyDepartmentScope } from "../policy";
import { computeBalance } from "../reports";

const router = Router();

const balanceSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  project_id: z.string().optional(),
  contractor_id: z.string().optional(),
  category_id: z.string().optional(),
  department: z.enum(["research", "promo", "top"]).optional(),
  breakdown: z.string().optional()
});

router.use(requireAuth);

router.get("/balance", async (req, res) => {
  const data = validate(balanceSchema, req.query, res);
  if (!data) {
    return;
  }
  const requestedDepartment = data.department;
  const scopedDepartments = applyDepartmentScope(req.user!, requestedDepartment);
  if (scopedDepartments && scopedDepartments.length === 0) {
    return res.status(403).json({ message: "Forbidden" });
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
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const rows = await query<Array<{ amount: number }>>(
    `SELECT t.amount as amount FROM transactions t ${whereSql}`,
    params
  );
  const totals = computeBalance(rows);

  const breakdown = (data.breakdown ?? "").split(",").map((b) => b.trim()).filter(Boolean);
  let breakdown_by_project: Array<{ project_id: number; project_code: string; project_name: string; total_income: number; total_expense: number; saldo: number }> | undefined;
  let breakdown_by_month: Array<{ month: string; total_income: number; total_expense: number; saldo: number }> | undefined;

  if (breakdown.includes("project")) {
    const projectRows = await query<
      Array<{ project_id: number; project_code: string; project_name: string; total_income: number; total_expense: number }>
    >(
      `SELECT p.id as project_id, p.code as project_code, p.name as project_name,
        SUM(CASE WHEN t.amount > 0 THEN t.amount ELSE 0 END) as total_income,
        SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END) as total_expense
      FROM transactions t
      JOIN projects p ON p.id = t.project_id
      ${whereSql}
      GROUP BY p.id, p.code, p.name
      ORDER BY p.code`,
      params
    );
    breakdown_by_project = projectRows.map((row) => ({
      ...row,
      saldo: Number((row.total_income - row.total_expense).toFixed(2))
    }));
  }

  if (breakdown.includes("month")) {
    const monthRows = await query<
      Array<{ month: string; total_income: number; total_expense: number }>
    >(
      `SELECT DATE_FORMAT(t.occurred_at, '%Y-%m') as month,
        SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) as total_expense
      FROM transactions t
      ${whereSql}
      GROUP BY DATE_FORMAT(t.occurred_at, '%Y-%m')
      ORDER BY month`,
      params
    );
    breakdown_by_month = monthRows.map((row) => ({
      ...row,
      saldo: Number((row.total_income - row.total_expense).toFixed(2))
    }));
  }

  res.json({
    ...totals,
    breakdown_by_project,
    breakdown_by_month
  });
});

export default router;
