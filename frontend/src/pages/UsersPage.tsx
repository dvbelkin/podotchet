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
import { Department, Role } from "../lib/types";
import { toast } from "sonner";

interface UserRow {
  id: number;
  username: string;
  roles: Role[];
  is_active: number;
  full_name: string | null;
  department: Department | null;
}

const rolesList: Array<{ value: Role; label: string }> = [
  { value: "admin", label: "Администратор" },
  { value: "research", label: "Research" },
  { value: "promo", label: "Promo" },
  { value: "top", label: "Top" }
];

const createSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(6),
  roles: z.array(z.enum(["admin", "research", "promo", "top"])).min(1),
  is_active: z.string().default("true"),
  full_name: z.string().min(1),
  department: z.string().default("none")
});

type CreateFormValues = z.infer<typeof createSchema>;

const updateSchema = z.object({
  roles: z.array(z.enum(["admin", "research", "promo", "top"])).optional(),
  is_active: z.string().optional(),
  reset_password: z.string().optional(),
  full_name: z.string().optional(),
  department: z.string().optional()
});

type UpdateFormValues = z.infer<typeof updateSchema>;

const UsersPage: React.FC = () => {
  const { user, token } = useAuth();
  const [items, setItems] = React.useState<UserRow[]>([]);
  const [editing, setEditing] = React.useState<UserRow | null>(null);

  const createForm = useForm<CreateFormValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { username: "", password: "", roles: ["research"], is_active: "true", full_name: "", department: "none" }
  });

  const updateForm = useForm<UpdateFormValues>({
    resolver: zodResolver(updateSchema),
    defaultValues: { roles: [], is_active: "true", reset_password: "", full_name: "", department: "none" }
  });

  const load = React.useCallback(async () => {
    const data = await apiFetch<{ items: UserRow[] }>("/users", {}, token ?? undefined);
    setItems(data.items);
  }, [token]);

  React.useEffect(() => {
    load().catch((error) => toast.error("Ошибка загрузки", { description: error.message }));
  }, [load]);

  const toggleRole = (current: Role[] | undefined, role: Role) => {
    const list = current ? [...current] : [];
    if (list.includes(role)) {
      return list.filter((item) => item !== role);
    }
    list.push(role);
    return list;
  };

  const onCreate = createForm.handleSubmit(async (values) => {
    try {
      await apiFetch(
        "/users",
        {
          method: "POST",
          body: JSON.stringify({
            username: values.username,
            password: values.password,
            roles: values.roles,
            is_active: values.is_active === "true",
            full_name: values.full_name,
            department: values.department === "none" ? null : values.department
          })
        },
        token ?? undefined
      );
      createForm.reset({ username: "", password: "", roles: ["research"], is_active: "true", full_name: "", department: "none" });
      await load();
      toast.success("Сотрудник создан");
    } catch (error: any) {
      toast.error("Ошибка", { description: error.message });
    }
  });

  const onUpdate = updateForm.handleSubmit(async (values) => {
    if (!editing) return;
    try {
      await apiFetch(
        `/users/${editing.id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            roles: values.roles && values.roles.length ? values.roles : undefined,
            is_active: values.is_active ? values.is_active === "true" : undefined,
            reset_password: values.reset_password || undefined,
            full_name: values.full_name || undefined,
            department: values.department ? (values.department === "none" ? null : values.department) : undefined
          })
        },
        token ?? undefined
      );
      setEditing(null);
      updateForm.reset({ roles: [], is_active: "true", reset_password: "", full_name: "", department: "none" });
      await load();
      toast.success("Сотрудник обновлен");
    } catch (error: any) {
      toast.error("Ошибка", { description: error.message });
    }
  });

  const columns: ColumnDef<UserRow>[] = [
    { accessorKey: "full_name", header: "ФИО" },
    { accessorKey: "username", header: "Логин" },
    { accessorKey: "department", header: "Отдел" },
    {
      accessorKey: "roles",
      header: "Роли",
      cell: ({ row }) => row.original.roles.join(", ")
    },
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
            updateForm.reset({
              roles: row.original.roles,
              is_active: row.original.is_active ? "true" : "false",
              reset_password: "",
              full_name: row.original.full_name ?? "",
              department: row.original.department ?? "none"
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
          <CardTitle>Новый сотрудник</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...createForm}>
            <form onSubmit={onCreate} className="grid gap-4 md:grid-cols-2">
              <FormField
                control={createForm.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ФИО</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Логин</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Пароль</FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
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
                          <SelectItem value="none">Не указан</SelectItem>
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
              <FormField
                control={createForm.control}
                name="roles"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Роли</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {rolesList.map((role) => {
                        const active = field.value?.includes(role.value);
                        return (
                          <Button
                            key={role.value}
                            type="button"
                            variant={active ? "accent" : "outline"}
                            size="sm"
                            onClick={() => field.onChange(toggleRole(field.value, role.value))}
                          >
                            {role.label}
                          </Button>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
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
                <Button type="submit">Создать</Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {editing && (
        <Card>
          <CardHeader>
          <CardTitle>Редактировать сотрудника: {editing.full_name ?? editing.username}</CardTitle>
        </CardHeader>
        <CardContent>
            <Form {...updateForm}>
              <form onSubmit={onUpdate} className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={updateForm.control}
                  name="full_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ФИО</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={updateForm.control}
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
                            <SelectItem value="none">Не указан</SelectItem>
                            <SelectItem value="research">Research</SelectItem>
                            <SelectItem value="promo">Promo</SelectItem>
                            <SelectItem value="top">Top</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={updateForm.control}
                  name="roles"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Роли</FormLabel>
                      <div className="flex flex-wrap gap-2">
                        {rolesList.map((role) => {
                          const active = field.value?.includes(role.value);
                          return (
                            <Button
                              key={role.value}
                              type="button"
                              variant={active ? "accent" : "outline"}
                              size="sm"
                              onClick={() => field.onChange(toggleRole(field.value, role.value))}
                            >
                              {role.label}
                            </Button>
                          );
                        })}
                      </div>
                    </FormItem>
                  )}
                />
                <FormField
                  control={updateForm.control}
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
                    </FormItem>
                  )}
                />
                <FormField
                  control={updateForm.control}
                  name="reset_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Новый пароль</FormLabel>
                      <FormControl>
                        <Input type="password" placeholder="Новый пароль" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <div className="flex items-center gap-3">
                  <Button type="submit">Сохранить</Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setEditing(null);
                      updateForm.reset({ roles: [], is_active: "true", reset_password: "", full_name: "", department: "none" });
                    }}
                  >
                    Отмена
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Список сотрудников</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} data={items} />
        </CardContent>
      </Card>
    </div>
  );
};

export default UsersPage;
