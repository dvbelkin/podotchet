import React from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList } from "./ui/navigation-menu";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { useAuth } from "../lib/auth";

const navItems = [
  { to: "/", label: "Дашборд" },
  { to: "/transactions", label: "Затраты" },
  { to: "/reports/balance", label: "Отчеты" },
  { to: "/projects", label: "Проекты", adminOnly: true },
  { to: "/contractors", label: "Подрядчики", adminOnly: true },
  { to: "/users", label: "Сотрудники", adminOnly: true }
];

export const Layout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = React.useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const isAdmin = user?.roles.includes("admin");
  const roleLabel = user?.roles.length ? user.roles.join(", ") : "";
  const badgeVariant: "default" | "admin" | "research" | "promo" = user?.roles.includes("admin")
    ? "admin"
    : user?.roles.includes("research")
      ? "research"
      : user?.roles.includes("promo")
        ? "promo"
        : "default";

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate/10 bg-bone/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <span className="text-xl font-display">Duble Cost Portal</span>
              <span className="text-xs uppercase tracking-[0.3em] text-slate/60">внутренний учет</span>
            </div>
          </div>
          <div className="flex items-center gap-2 md:hidden">
            <Button variant="outline" size="sm" onClick={() => setMenuOpen((v) => !v)}>
              <Menu className="h-4 w-4" />
            </Button>
          </div>
          <NavigationMenu className={`w-full md:w-auto ${menuOpen ? "block" : "hidden md:block"}`}>
            <NavigationMenuList className="flex flex-col items-start gap-3 md:flex-row md:items-center md:gap-4">
              {navItems
                .filter((item) => !item.adminOnly || isAdmin)
                .map((item) => (
                  <NavigationMenuItem key={item.to}>
                    <NavigationMenuLink asChild>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) => (isActive ? "text-ink" : "text-slate")}
                        onClick={() => setMenuOpen(false)}
                      >
                        {item.label}
                      </NavLink>
                    </NavigationMenuLink>
                  </NavigationMenuItem>
                ))}
            </NavigationMenuList>
          </NavigationMenu>
          <div className="flex items-center gap-3">
            {user && <Badge variant={badgeVariant}>{roleLabel}</Badge>}
            <span className="text-sm text-slate">{user?.full_name ?? user?.username}</span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Выйти
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">{children ?? <Outlet />}</main>
    </div>
  );
};
