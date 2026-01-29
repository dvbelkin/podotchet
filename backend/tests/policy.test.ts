import { describe, expect, it } from "vitest";
import { applyDepartmentScope, canAccessDepartment, getAllowedDepartments } from "../src/policy";

describe("RBAC department scope", () => {
  it("admin can access all departments", () => {
    const user = { id: 1, username: "admin", roles: ["admin"] as const };
    expect(canAccessDepartment(user as any, "research")).toBe(true);
    expect(canAccessDepartment(user as any, "promo")).toBe(true);
    expect(canAccessDepartment(user as any, "top")).toBe(true);
  });

  it("research can access only research", () => {
    const user = { id: 2, username: "r", roles: ["research"] as const };
    expect(canAccessDepartment(user as any, "research")).toBe(true);
    expect(canAccessDepartment(user as any, "promo")).toBe(false);
  });

  it("promo can access only promo", () => {
    const user = { id: 3, username: "p", roles: ["promo"] as const };
    expect(canAccessDepartment(user as any, "promo")).toBe(true);
    expect(canAccessDepartment(user as any, "research")).toBe(false);
  });

  it("applyDepartmentScope enforces role", () => {
    const researchUser = { id: 4, username: "r", roles: ["research"] as const };
    const promoUser = { id: 5, username: "p", roles: ["promo"] as const };
    const adminUser = { id: 6, username: "a", roles: ["admin"] as const };
    expect(applyDepartmentScope(researchUser as any, "promo")).toEqual([]);
    expect(applyDepartmentScope(promoUser as any, "research")).toEqual([]);
    expect(applyDepartmentScope(adminUser as any, "research")).toEqual(["research"]);
  });

  it("multiple roles expand access", () => {
    const user = { id: 7, username: "multi", roles: ["research", "promo"] as const };
    expect(getAllowedDepartments(user as any)).toEqual(["research", "promo"]);
  });
});
