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
import { Project } from "../lib/types";
import { toast } from "sonner";

const schema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  customer_name: z.string().optional(),
  is_active: z.string().default("true")
});

type FormValues = z.infer<typeof schema>;

const ProjectsPage: React.FC = () => {
  const { user, token } = useAuth();
  const [items, setItems] = React.useState<Project[]>([]);
  const [editing, setEditing] = React.useState<Project | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: "", name: "", customer_name: "", is_active: "true" }
  });

  const load = React.useCallback(async () => {
    const data = await apiFetch<{ items: Project[] }>("/projects", {}, token ?? undefined);
    setItems(data.items);
  }, [token]);

  React.useEffect(() => {
    load().catch((error) => toast.error("Ошибка загрузки", { description: error.message }));
  }, [load]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const payload = {
        code: values.code,
        name: values.name,
        customer_name: values.customer_name || null,
        is_active: values.is_active === "true"
      };
      if (editing) {
        await apiFetch(`/projects/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) }, token ?? undefined);
        setEditing(null);
      } else {
        await apiFetch("/projects", { method: "POST", body: JSON.stringify(payload) }, token ?? undefined);
      }
      form.reset({ code: "", name: "", customer_name: "", is_active: "true" });
      await load();
      toast.success("Сохранено");
    } catch (error: any) {
      toast.error("Ошибка сохранения", { description: error.message });
    }
  });

  const columns: ColumnDef<Project>[] = [
    { accessorKey: "code", header: "Код" },
    { accessorKey: "name", header: "Название" },
    { accessorKey: "customer_name", header: "Заказчик" },
    {
      accessorKey: "is_active",
      header: "Активен",
      cell: ({ row }) => (row.original.is_active ? "Да" : "Нет")
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setEditing(row.original);
            form.reset({
              code: row.original.code,
              name: row.original.name,
              customer_name: row.original.customer_name ?? "",
              is_active: row.original.is_active ? "true" : "false"
            });
          }}
        >
          Правка
        </Button>
      )
    }
  ];

  if (!user?.roles.includes("admin")) {
    return (
      <Card>
        <CardContent className="p-6 text-slate">Доступно только администратору.</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editing ? "Редактировать проект" : "Новый проект"}</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Код</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Название</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="customer_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Заказчик</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Статус</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Выберите" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">Активен</SelectItem>
                          <SelectItem value="false">Неактивен</SelectItem>
                        </SelectContent>
                      </Select>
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
                      form.reset({ code: "", name: "", customer_name: "", is_active: "true" });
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
          <CardTitle>Справочник проектов</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={items} />
        </CardContent>
      </Card>
    </div>
  );
};

export default ProjectsPage;
