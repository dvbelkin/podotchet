import React from "react";
import { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../components/DataTable";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import { BalanceResponse, Contractor, Project } from "../lib/types";
import { toast } from "sonner";

const ReportsBalancePage: React.FC = () => {
  const { user, token } = useAuth();
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [contractors, setContractors] = React.useState<Contractor[]>([]);
  const [balance, setBalance] = React.useState<BalanceResponse | null>(null);
  const [filters, setFilters] = React.useState({
    from: "",
    to: "",
    project_id: "all",
    contractor_id: "all",
    department: "all"
  });

  const loadOptions = React.useCallback(async () => {
    const [pr, ctr] = await Promise.all([
      apiFetch<{ items: Project[] }>("/projects", {}, token ?? undefined),
      apiFetch<{ items: Contractor[] }>("/contractors", {}, token ?? undefined)
    ]);
    setProjects(pr.items);
    setContractors(ctr.items);
  }, [token]);

  const loadBalance = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.project_id && filters.project_id !== "all") params.set("project_id", filters.project_id);
    if (filters.contractor_id && filters.contractor_id !== "all") params.set("contractor_id", filters.contractor_id);
    if (filters.department !== "all" && user?.roles.includes("admin")) params.set("department", filters.department);
    params.set("breakdown", "project,month");
    const data = await apiFetch<BalanceResponse>(`/reports/balance?${params.toString()}`, {}, token ?? undefined);
    setBalance(data);
  }, [filters, token, user?.roles]);

  const formatMoney = (value: number | string | null | undefined) => {
    const num = typeof value === "number" ? value : Number(value ?? 0);
    if (Number.isNaN(num)) return "-";
    return num.toFixed(2);
  };

  React.useEffect(() => {
    loadOptions().catch((error) => toast.error("Ошибка загрузки", { description: error.message }));
  }, [loadOptions]);

  React.useEffect(() => {
    loadBalance().catch((error) => toast.error("Ошибка загрузки", { description: error.message }));
  }, [loadBalance]);

  const projectColumns: ColumnDef<NonNullable<BalanceResponse["breakdown_by_project"]>[number]>[] = [
    { accessorKey: "project_code", header: "Код" },
    { accessorKey: "project_name", header: "Проект" },
    { accessorKey: "total_income", header: "Поступило" },
    { accessorKey: "total_expense", header: "Потрачено" },
    { accessorKey: "saldo", header: "Сальдо" }
  ];

  const monthColumns: ColumnDef<NonNullable<BalanceResponse["breakdown_by_month"]>[number]>[] = [
    { accessorKey: "month", header: "Месяц" },
    { accessorKey: "total_income", header: "Поступило" },
    { accessorKey: "total_expense", header: "Потрачено" },
    { accessorKey: "saldo", header: "Сальдо" }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Фильтры</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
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
                <SelectTrigger>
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
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.3em] text-slate/60">Подрядчик</div>
              <Select value={filters.contractor_id} onValueChange={(value) => setFilters((f) => ({ ...f, contractor_id: value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Все подрядчики" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все подрядчики</SelectItem>
                  {contractors.map((contractor) => (
                    <SelectItem key={contractor.id} value={String(contractor.id)}>
                      {contractor.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {user?.roles.includes("admin") && (
              <div className="space-y-2">
                <div className="text-xs uppercase tracking-[0.3em] text-slate/60">Отдел</div>
                <Select value={filters.department} onValueChange={(value) => setFilters((f) => ({ ...f, department: value }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Все отделы" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Все отделы</SelectItem>
                    <SelectItem value="research">Research</SelectItem>
                    <SelectItem value="promo">Promo</SelectItem>
                    <SelectItem value="top">Top</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="mt-4">
            <Button variant="accent" onClick={loadBalance}>Обновить</Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
          <CardTitle>Поступило</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-display">{balance ? formatMoney(balance.total_income) : "-"} ₽</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Потрачено</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-display">{balance ? formatMoney(balance.total_expense) : "-"} ₽</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Сальдо</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-display">{balance ? formatMoney(balance.saldo) : "-"} ₽</div>
        </CardContent>
      </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Разбивка по проектам</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={projectColumns} data={balance?.breakdown_by_project ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Разбивка по месяцам</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={monthColumns} data={balance?.breakdown_by_month ?? []} />
        </CardContent>
      </Card>
    </div>
  );
};

export default ReportsBalancePage;
