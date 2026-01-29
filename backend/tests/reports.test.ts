import { describe, expect, it } from "vitest";
import { computeBalance } from "../src/reports";

describe("computeBalance", () => {
  it("calculates income, expense, saldo", () => {
    const rows = [
      { amount: 1000 },
      { amount: -200 },
      { amount: 300 },
      { amount: -50 }
    ] as const;

    const totals = computeBalance(rows as any);
    expect(totals.total_income).toBe(1300);
    expect(totals.total_expense).toBe(250);
    expect(totals.saldo).toBe(1050);
  });
});
