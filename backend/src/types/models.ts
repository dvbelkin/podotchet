export type Role = "admin" | "research" | "promo" | "top";
export type Department = "research" | "promo" | "top";

export interface AuthUser {
  id: number;
  username: string;
  roles: Role[];
  department?: Department | null;
  full_name?: string | null;
}

export interface TransactionRow {
  amount: number;
}

export interface BalanceTotals {
  total_income: number;
  total_expense: number;
  saldo: number;
}
