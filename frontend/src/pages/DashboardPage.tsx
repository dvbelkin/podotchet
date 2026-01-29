import React from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import { BalanceResponse, Project } from "../lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Button } from "../components/ui/button";
import { toast } from "sonner";

const DashboardPage: React.FC = () => {
  const { token } = useAuth();
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [balance, setBalance] = React.useState<BalanceResponse | null>(null);
  const [filters, setFilters] = React.useState({ from: "", to: "", project_id: "all" });

  const loadProjects = React.useCallback(async () => {
    const data = await apiFetch<{ items: Project[] }>("/projects", {}, token ?? undefined);
    setProjects(data.items);
  }, [token]);

  const loadBalance = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.project_id && filters.project_id !== "all") params.set("project_id", filters.project_id);
    params.set("breakdown", "project,month");
    const data = await apiFetch<BalanceResponse>(`/reports/balance?${params.toString()}`, {}, token ?? undefined);
    setBalance(data);
  }, [filters, token]);

  const formatMoney = (value: number | string | null | undefined) => {
    const num = typeof value === "number" ? value : Number(value ?? 0);
    if (Number.isNaN(num)) return "-";
    return num.toFixed(2);
  };

  React.useEffect(() => {
    loadProjects().catch((error) => toast.error("Не удалось загрузить проекты", { description: error.message }));
  }, [loadProjects]);

  React.useEffect(() => {
    loadBalance().catch((error) => toast.error("Не удалось загрузить сальдо", { description: error.message }));
  }, [loadBalance]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.3em] text-slate/60">Период</div>
          <div className="flex gap-2">
            <Input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
            <Input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-[0.3em] text-slate/60">Проект</div>
          <Select value={filters.project_id} onValueChange={(value) => setFilters((f) => ({ ...f, project_id: value }))}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Все проекты" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все проекты</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={String(project.id)}>
                  {project.code} - {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button variant="accent" onClick={loadBalance}>Обновить</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Поступило</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-display">{balance ? formatMoney(balance.total_income) : "-"} ₽</div>
            <div className="text-sm text-slate">Сумма поступлений</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Потрачено</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-display">{balance ? formatMoney(balance.total_expense) : "-"} ₽</div>
            <div className="text-sm text-slate">Сумма расходов</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Сальдо</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-display">{balance ? formatMoney(balance.saldo) : "-"} ₽</div>
            <div className="text-sm text-slate">Разница</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>По проектам</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {balance?.breakdown_by_project?.length ? (
                balance.breakdown_by_project.map((row) => (
                  <div key={row.project_id} className="flex items-center justify-between border-b border-slate/10 pb-2">
                    <div>
                      <div className="font-medium">{row.project_code}</div>
                      <div className="text-xs text-slate">{row.project_name}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold">{formatMoney(row.saldo)} ₽</div>
                      <div className="text-xs text-slate">+{formatMoney(row.total_income)} / -{formatMoney(row.total_expense)}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-slate">Нет данных</div>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>По месяцам</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              {balance?.breakdown_by_month?.length ? (
                balance.breakdown_by_month.map((row) => (
                  <div key={row.month} className="flex items-center justify-between border-b border-slate/10 pb-2">
                    <div className="font-medium">{row.month}</div>
                    <div className="text-right">
                      <div className="font-semibold">{formatMoney(row.saldo)} ₽</div>
                      <div className="text-xs text-slate">+{formatMoney(row.total_income)} / -{formatMoney(row.total_expense)}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-slate">Нет данных</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DashboardPage;
