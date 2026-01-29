export type Department = "research" | "promo" | "top";
export type Role = "admin" | Department;

export interface Project {
  id: number;
  code: string;
  name: string;
  customer_name: string | null;
  is_active: number;
}

export interface EmployeeProfile {
  full_name: string | null;
  department: Department | null;
}

export interface Contractor {
  id: number;
  full_name: string;
  is_active: number;
  created_at?: string;
}

export interface ExpenseCategory {
  id: number;
  name: string;
  target_type: "project" | "overhead" | "both";
  requires_contractor: number;
  is_active: number;
  created_at?: string;
}

export interface Transaction {
  id: number;
  department: Department;
  target_type: "project" | "overhead";
  project_id: number | null;
  category_id: number;
  contractor_id: number | null;
  source: "cashbox" | "bank" | "other";
  amount: string;
  currency: string;
  occurred_at: string;
  description: string | null;
  created_by_user_id: number;
}

export interface BalanceResponse {
  total_income: number;
  total_expense: number;
  saldo: number;
  breakdown_by_project?: Array<{ project_id: number; project_code: string; project_name: string; total_income: number; total_expense: number; saldo: number }>;
  breakdown_by_month?: Array<{ month: string; total_income: number; total_expense: number; saldo: number }>;
}
