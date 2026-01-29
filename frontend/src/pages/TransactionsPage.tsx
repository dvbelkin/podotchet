import React from "react";
import { ColumnDef } from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { DataTable } from "../components/DataTable";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../components/ui/form";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Contractor, ExpenseCategory, Project, Transaction } from "../lib/types";
import { toast } from "sonner";

const schema = z.object({
  target_type: z.enum(["project", "overhead"]),
  project_id: z.string().optional(),
  department: z.string().optional(),
  category_id: z.string().min(1),
  contractor_id: z.string().optional(),
  source: z.enum(["cashbox", "bank", "other"]),
  amount: z.string().min(1),
  currency: z.string().default("RUB"),
  occurred_at: z.string().min(1),
  description: z.string().optional()
});

type FormValues = z.infer<typeof schema>;

const TransactionsPage: React.FC = () => {
  const { user, token } = useAuth();
  const [items, setItems] = React.useState<Transaction[]>([]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [categories, setCategories] = React.useState<ExpenseCategory[]>([]);
  const [contractors, setContractors] = React.useState<Contractor[]>([]);
  const [editing, setEditing] = React.useState<Transaction | null>(null);

  const isAdmin = user?.roles.includes("admin");
  const deptRoles = (user?.roles ?? []).filter((role) => role !== "admin");
  const requiresDepartmentSelect = isAdmin || deptRoles.length > 1;

  const projectMap = React.useMemo(
    () => new Map(projects.map((project) => [project.id, `${project.code} - ${project.name}`])),
    [projects]
  );
  const categoryMap = React.useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const contractorMap = React.useMemo(
    () => new Map(contractors.map((contractor) => [contractor.id, contractor.full_name])),
    [contractors]
  );
  const sourceLabels: Record<string, string> = {
    cashbox: "Касса",
    bank: "Банк",
    other: "Другое"
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      target_type: "project",
      project_id: "none",
      department: isAdmin ? "" : deptRoles[0] ?? "",
      category_id: "",
      contractor_id: "none",
      source: "cashbox",
      amount: "",
      currency: "RUB",
      occurred_at: "",
      description: ""
    }
  });

  const selectedTarget = form.watch("target_type");
  const selectedCategoryId = form.watch("category_id");
  const selectedCategory = categories.find((category) => String(category.id) === selectedCategoryId);
  const shouldShowContractor = selectedCategory?.requires_contractor === 1;

  React.useEffect(() => {
    if (!isAdmin && deptRoles.length === 1) {
      form.setValue("department", deptRoles[0]);
    }
  }, [deptRoles, form, isAdmin]);

  const loadAll = React.useCallback(async () => {
    const [tx, pr, cat, ctr] = await Promise.all([
      apiFetch<{ items: Transaction[] }>("/transactions", {}, token ?? undefined),
      apiFetch<{ items: Project[] }>("/projects", {}, token ?? undefined),
      apiFetch<{ items: ExpenseCategory[] }>("/categories", {}, token ?? undefined),
      apiFetch<{ items: Contractor[] }>("/contractors", {}, token ?? undefined)
    ]);
    setItems(tx.items);
    setProjects(pr.items);
    setCategories(cat.items.filter((row) => row.is_active));
    setContractors(ctr.items.filter((row) => row.is_active));
  }, [token]);

  React.useEffect(() => {
    loadAll().catch((error) => toast.error("Ошибка загрузки", { description: error.message }));
  }, [loadAll]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const amountValue = Number(String(values.amount).replace(",", ""));
      if (Number.isNaN(amountValue) || amountValue === 0) {
        toast.error("Введите сумму с плюсом или минусом");
        return;
      }
      if (values.target_type === "project" && (!values.project_id || values.project_id === "none")) {
        toast.error("Выберите проект");
        return;
      }
      if (requiresDepartmentSelect && (!values.department || values.department === "")) {
        toast.error("Выберите отдел");
        return;
      }
      if (shouldShowContractor && (!values.contractor_id || values.contractor_id === "none")) {
        toast.error("Выберите подрядчика");
        return;
      }

      const payload = {
        target_type: values.target_type,
        project_id: values.target_type === "project" ? Number(values.project_id) : null,
        department: values.department ? values.department : undefined,
        category_id: Number(values.category_id),
        contractor_id: shouldShowContractor ? Number(values.contractor_id) : null,
        source: values.source,
        amount: amountValue,
        currency: values.currency,
        occurred_at: values.occurred_at,
        description: values.description || null
      };
      if (editing) {
        await apiFetch(`/transactions/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) }, token ?? undefined);
        setEditing(null);
      } else {
        await apiFetch("/transactions", { method: "POST", body: JSON.stringify(payload) }, token ?? undefined);
      }
      form.reset({
        target_type: "project",
        project_id: "none",
        department: isAdmin ? "" : deptRoles[0] ?? "",
        category_id: "",
        contractor_id: "none",
        source: "cashbox",
        amount: "",
        currency: "RUB",
        occurred_at: "",
        description: ""
      });
      await loadAll();
      toast.success("Сохранено");
    } catch (error: any) {
      toast.error("Ошибка сохранения", { description: error.message });
    }
  });

  const columns: ColumnDef<Transaction>[] = [
    { accessorKey: "occurred_at", header: "Дата" },
    { accessorKey: "department", header: "Отдел" },
    {
      accessorKey: "target_type",
      header: "Тип",
      cell: ({ row }) => (row.original.target_type === "project" ? "Проект" : "Общехозяйственные")
    },
    {
      accessorKey: "category_id",
      header: "Статья",
      cell: ({ row }) => categoryMap.get(row.original.category_id) ?? row.original.category_id
    },
    {
      accessorKey: "project_id",
      header: "Проект",
      cell: ({ row }) =>
        row.original.project_id ? projectMap.get(row.original.project_id) ?? row.original.project_id : "-"
    },
    {
      accessorKey: "contractor_id",
      header: "Подрядчик",
      cell: ({ row }) =>
        row.original.contractor_id ? contractorMap.get(row.original.contractor_id) ?? row.original.contractor_id : "-"
    },
    {
      accessorKey: "amount",
      header: "Сумма",
      cell: ({ row }) => Number(row.original.amount).toFixed(2)
    },
    {
      accessorKey: "source",
      header: "Источник",
      cell: ({ row }) => sourceLabels[row.original.source] ?? row.original.source
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setEditing(row.original);
              form.reset({
                target_type: row.original.target_type,
                project_id: row.original.project_id ? String(row.original.project_id) : "none",
                department: row.original.department,
                category_id: String(row.original.category_id),
                contractor_id: row.original.contractor_id ? String(row.original.contractor_id) : "none",
                source: row.original.source,
                amount: String(row.original.amount),
                currency: row.original.currency,
                occurred_at: row.original.occurred_at,
                description: row.original.description ?? ""
              });
            }}
          >
            Правка
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              try {
                await apiFetch(`/transactions/${row.original.id}`, { method: "DELETE" }, token ?? undefined);
                await loadAll();
                toast.success("Удалено");
              } catch (error: any) {
                toast.error("Ошибка удаления", { description: error.message });
              }
            }}
          >
            Удалить
          </Button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editing ? "Редактировать операцию" : "Новая операция"}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="target_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Назначение</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Выберите" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="project">Проект</SelectItem>
                          <SelectItem value="overhead">Общехозяйственные</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {selectedTarget === "project" && (
                <FormField
                  control={form.control}
                  name="project_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Проект</FormLabel>
                      <FormControl>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger>
                            <SelectValue placeholder="Выберите" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Не выбран</SelectItem>
                            {projects.map((project) => (
                              <SelectItem key={project.id} value={String(project.id)}>
                                {project.code} - {project.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Статья расходов</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Выберите" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories
                            .filter((category) => {
                              if (selectedTarget === "project") {
                                return category.target_type === "project" || category.target_type === "both";
                              }
                              return category.target_type === "overhead" || category.target_type === "both";
                            })
                            .map((category) => (
                              <SelectItem key={category.id} value={String(category.id)}>
                                {category.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {shouldShowContractor && (
                <FormField
                  control={form.control}
                  name="contractor_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Подрядчик</FormLabel>
                      <FormControl>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger>
                            <SelectValue placeholder="Выберите" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Не выбран</SelectItem>
                            {contractors.map((contractor) => (
                              <SelectItem key={contractor.id} value={String(contractor.id)}>
                                {contractor.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {requiresDepartmentSelect && (
                <FormField
                  control={form.control}
                  name="department"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Отдел</FormLabel>
                      <FormControl>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger>
                            <SelectValue placeholder="Выберите" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="research">Research</SelectItem>
                            <SelectItem value="promo">Promo</SelectItem>
                            <SelectItem value="top">Top</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={form.control}
                name="source"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Источник</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Выберите" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="cashbox">Касса</SelectItem>
                          <SelectItem value="bank">Банк</SelectItem>
                          <SelectItem value="other">Другое</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Сумма (+ поступление / - расход)</FormLabel>
                    <FormControl>
                      <Input type="text" placeholder="+1000 или -500" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="occurred_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Дата</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Описание</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex items-center gap-3">
                <Button type="submit">Сохранить</Button>
                {editing && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditing(null);
                      form.reset({
                        target_type: "project",
                        project_id: "none",
                        department: isAdmin ? "" : deptRoles[0] ?? "",
                        category_id: "",
                        contractor_id: "none",
                        source: "cashbox",
                        amount: "",
                        currency: "RUB",
                        occurred_at: "",
                        description: ""
                      });
                    }}
                  >
                    Отмена
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Список операций</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={items} />
        </CardContent>
      </Card>
    </div>
  );
};

export default TransactionsPage;
