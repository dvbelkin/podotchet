import { BalanceTotals, TransactionRow } from "./types/models";

export function computeBalance(rows: TransactionRow[]): BalanceTotals {
  const totals = rows.reduce(
    (acc, row) => {
      const amount = Number(row.amount);
      if (amount > 0) {
        acc.total_income += amount;
      } else if (amount < 0) {
        acc.total_expense += Math.abs(amount);
      }
      return acc;
    },
    { total_income: 0, total_expense: 0 }
  );
  return {
    total_income: Number(totals.total_income.toFixed(2)),
    total_expense: Number(totals.total_expense.toFixed(2)),
    saldo: Number((totals.total_income - totals.total_expense).toFixed(2))
  };
}
