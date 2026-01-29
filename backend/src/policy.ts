import { AuthUser, Department } from "./types/models";

const departmentRoles: Department[] = ["research", "promo", "top"];

export function getAllowedDepartments(user: AuthUser): Department[] {
  if (user.roles.includes("admin")) {
    return departmentRoles;
  }
  return user.roles.filter((role): role is Department => departmentRoles.includes(role as Department));
}

export function canAccessDepartment(user: AuthUser, department: Department): boolean {
  return user.roles.includes("admin") || getAllowedDepartments(user).includes(department);
}

export function applyDepartmentScope(user: AuthUser, requested?: Department | null): Department[] | undefined {
  if (user.roles.includes("admin")) {
    return requested ? [requested] : undefined;
  }
  const allowed = getAllowedDepartments(user);
  if (requested) {
    return allowed.includes(requested) ? [requested] : [];
  }
  return allowed;
}
