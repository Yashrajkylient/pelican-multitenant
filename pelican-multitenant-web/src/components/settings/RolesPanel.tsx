"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  GlobalPermissionPayload,
  ModulePermission,
  RoleDetail,
  RolePayload,
  RoleSummary,
} from "@/types/roleTypes";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createRole,
  deleteRole,
  getMasterPermissions,
  getRoleById,
  getRoles,
  updateGlobalPermissions,
  updateRole,
} from "@/services/roleService";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MoreHorizontal } from "lucide-react";
import { cn, getErrorMessage } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

type RolesView = "list" | "roleForm" | "globalPermissions";
type RoleFormMode = "add" | "edit" | "duplicate" | "view";

interface RolesPanelProps {
  view?: RolesView;
  roleFormMode?: RoleFormMode;
  roleId?: string;
}

interface PermissionSelectorProps {
  modules: ModulePermission[];
  selected: number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
}

const PermissionSelector = ({ modules, selected, onChange, disabled }: PermissionSelectorProps) => {
  const togglePermission = (permId: number, moduleId: number) => {
    if (disabled) return;

    const permModule = modules.find(m => m.module_id === moduleId);
    if (!permModule) return;

    const clickedPermission = permModule.permissions.find(p => p.id === permId);
    if (!clickedPermission) return;

    const viewPermission = permModule.permissions.find(p => p.action === "view");

    if (selected.includes(permId)) {
      // Deselecting a permission
      onChange(selected.filter(id => id !== permId));
    } else {
      // Selecting a permission
      const newSelected = [...selected, permId];

      // If selecting a non-view permission, also select view
      if (
        clickedPermission.action !== "view" &&
        viewPermission &&
        !selected.includes(viewPermission.id)
      ) {
        newSelected.push(viewPermission.id);
      }

      onChange(newSelected);
    }
  };

  const isPermissionDisabled = (
    permission: ModulePermission["permissions"][number],
    module: ModulePermission
  ) => {
    if (disabled) return true;

    // Disable view permission if other permissions in this module are selected
    if (permission.action === "view") {
      const otherPermissionsSelected =
        module.permissions.filter(p => p.action !== "view" && selected.includes(p.id)).length > 0;
      return otherPermissionsSelected;
    }

    return false;
  };
  const [openModule, setOpenModule] = useState<number | null>(null);
  return (
    <div className="setting-content-block">
      {modules.map(module => (
        <Collapsible
          key={module.module_id}
          open={openModule === module.module_id}
          onOpenChange={open => setOpenModule(open ? module.module_id : null)}
        >
          <Card className="border-0 rounded-none overflow-hidden -m-9 mt-0 mb-0 px-6 bg-transparent">
            {/* HEADER */}
            <CollapsibleTrigger asChild>
              <CardHeader className="pt-2 pb-3 cursor-pointer px-7 border-[#ECF1FA] border-t border-b bg-[#F7F9FD] flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm capitalize font-medium">
                    {module.module_name.replace(/_/g, " ")}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Select permissions for this module.
                  </CardDescription>
                </div>

                {/* TOGGLE ICON */}
                <ChevronDown
                  className={`h-6 w-6 transition-transform ${
                    openModule === module.module_id ? "rotate-180" : ""
                  }`}
                />
              </CardHeader>
            </CollapsibleTrigger>

            {/* CONTENT */}
            <CollapsibleContent>
              <CardContent className="grid p-0">
                {module.permissions.map(permission => (
                  <div
                    key={permission.id}
                    className="flex items-center justify-between last:border-none border-b border-[#ECF1FA] px-7 py-3 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-normal">{permission.action_title}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {permission.action.replace(/_/g, " ")}
                      </p>
                    </div>

                    <CircleToggle
                      active={selected.includes(permission.id)}
                      onClick={() => togglePermission(permission.id, module.module_id)}
                      disabled={isPermissionDisabled(permission, module)}
                    />
                  </div>
                ))}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      ))}
    </div>
  );
};

interface RoleFormProps {
  mode: RoleFormMode;
  modules: ModulePermission[];
  role?: RoleDetail | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const RoleForm = ({ mode, modules, role, onCancel, onSuccess }: RoleFormProps) => {
  const _router = useRouter();
  const isReadOnly = mode === "view" || role?.name?.toLowerCase() === "admin";
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm({
    resolver: zodResolver(
      z.object({
        name: z.string().min(2, "Enter role name"),
        description: z.string(),
      })
    ),
    defaultValues: {
      name: role?.name || "",
      description: role?.description || "",
    },
  });

  const [selectedPermissions, setSelectedPermissions] = useState<number[]>(() => {
    if (!role) return [];
    const ids: number[] = [];
    role.permissions?.forEach(module =>
      module.permissions.forEach(permission => {
        ids.push(permission.id);
      })
    );
    return ids;
  });

  useEffect(() => {
    if (role) {
      form.reset({
        name: mode === "duplicate" ? `${role.name} Copy` : role.name,
        description: role.description || "",
      });
      if (role.permissions) {
        const ids: number[] = [];
        role.permissions.forEach(m =>
          m.permissions.forEach(p => {
            ids.push(p.id);
          })
        );
        setSelectedPermissions(ids);
      }
    } else {
      form.reset({ name: "", description: "" });
      setSelectedPermissions([]);
    }
  }, [mode, role, form]);

  const handleSubmit = async (values: { name: string; description: string }) => {
    if (selectedPermissions.length === 0) {
      toast({
        title: "Select permissions",
        description: "Choose at least one permission.",
        variant: "destructive",
      });
      return;
    }

    const payload: RolePayload = {
      name: values.name.trim(),
      description: values.description.trim(),
      // role_type: "custom",
      permissions: selectedPermissions,
    };

    try {
      setIsSaving(true);
      if (mode === "edit" && role) {
        await updateRole(role.id, payload);
        toast({ title: "Role updated", description: `${payload.name} updated successfully.` });
      } else {
        await createRole(payload);
        toast({ title: "Role created", description: `${payload.name} added successfully.` });
      }
      onSuccess();
    } catch (error: unknown) {
      toast({
        title: "Something went wrong",
        description: getErrorMessage(error, "Unable to save the role."),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary  tracking-wide">
              Settings
            </p> */}
            <CardTitle className="text-2xl card-title">
              {mode === "edit"
                ? "Edit User Role"
                : mode === "duplicate"
                  ? "Duplicate User Role"
                  : mode === "view"
                    ? "View User Role"
                    : "+ Add New User Role"}
            </CardTitle>
            <CardDescription className=" card-subtitle">
              Define a custom role with specific permissions for your team members.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={onCancel}
              disabled={isSaving}
              className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
            >
              Cancel
            </Button>
            {mode !== "view" && (
              <Button
                onClick={form.handleSubmit(handleSubmit)}
                disabled={isSaving}
                className="min-w-[150px]"
              >
                {isSaving
                  ? mode === "edit"
                    ? "Saving..."
                    : "Adding..."
                  : mode === "edit"
                    ? "Save Role"
                    : "Add Role"}
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>
      <div className="m-3 pt-3 border-t border-[#C4D3F2]">
        <Form {...form}>
          <form className="">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Role<span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Select" disabled={isReadOnly} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Describe the project..."
                        disabled={isReadOnly}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </Form>
      </div>
      <div className="m-3 pt-3 border-t border-[#C4D3F2]">
        <p className="font-normal text-sm text-[#242424] mb-2">Select Permissions</p>
        <PermissionSelector
          modules={modules}
          selected={selectedPermissions}
          onChange={setSelectedPermissions}
          disabled={isReadOnly}
        />
      </div>

      {/* <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white py-4 border-t mt-4">
        <Button variant="outline" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        {mode !== "view" && (
          <Button onClick={form.handleSubmit(handleSubmit)} disabled={isSaving}>
            {isSaving ? (mode === "edit" ? "Saving..." : "Adding...") : (mode === "edit" ? "Save Role" : "Add Role")}
          </Button>
        )}
      </div> */}
    </div>
  );
};

interface GlobalPermissionsViewProps {
  modules: ModulePermission[];
  roles: RoleSummary[];
  roleDetails: Record<number, ModulePermission[]>;
  onCancel: () => void;
  onSuccess: () => void;
}

const GlobalPermissionsView = ({
  modules,
  roles,
  roleDetails,
  onCancel,
  onSuccess,
}: GlobalPermissionsViewProps) => {
  const _router = useRouter();
  const [matrix, setMatrix] = useState<Record<number, Record<number, string[]>>>({});
  const [moduleIndex, setModuleIndex] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);

  const buildInitialMatrix = useCallback(() => {
    const base: Record<number, Record<number, string[]>> = {};
    modules.forEach(module => {
      base[module.module_id] = {};
      roles.forEach(role => {
        const permissions =
          roleDetails[role.id]?.find(item => item.module_id === module.module_id)?.permissions ||
          [];
        base[module.module_id][role.id] = permissions.map(permission => permission.action);
      });
    });
    return base;
  }, [modules, roles, roleDetails]);

  useEffect(() => {
    if (modules.length === 0 || roles.length === 0) return;
    setIsInitializing(true);
    setMatrix(buildInitialMatrix());
    setIsInitializing(false);
  }, [modules, roles, buildInitialMatrix]);

  const toggleItem = (moduleId: number, roleId: number, action: string) => {
    // Prevent editing Admin role permissions
    const role = roles.find(r => r.id === roleId);
    if (role?.name?.toLowerCase() === "admin") {
      return;
    }

    setMatrix(prev => {
      const moduleDraft = prev[moduleId] || {};
      const roleItems = moduleDraft[roleId] || [];
      const exists = roleItems.includes(action);

      let nextRoleItems: string[];

      if (exists) {
        // Deselecting a permission
        nextRoleItems = roleItems.filter(item => item !== action);
      } else {
        // Selecting a permission
        nextRoleItems = [...roleItems, action];

        // If selecting a non-view permission and view is not selected, also select view
        if (action !== "view" && !roleItems.includes("view")) {
          nextRoleItems.push("view");
        }
      }

      return {
        ...prev,
        [moduleId]: {
          ...moduleDraft,
          [roleId]: nextRoleItems,
        },
      };
    });
  };

  const isPermissionDisabled = (moduleId: number, roleId: number, action: string) => {
    // Disable all permissions for Admin role
    const role = roles.find(r => r.id === roleId);
    if (role?.name?.toLowerCase() === "admin") {
      return true;
    }

    // Disable view permission if other permissions are selected for this role in this module
    if (action === "view") {
      const roleItems = matrix[moduleId]?.[roleId] || [];
      return roleItems.some(item => item !== "view");
    }
    return false;
  };

  const handleSubmit = async () => {
    if (modules.length === 0 || roles.length === 0) {
      onCancel();
      return;
    }

    const payload: GlobalPermissionPayload[] = modules
      .map(module => ({
        module_id: module.module_id,
        permissions: roles
          .map(role => ({
            role_id: role.id,
            items: matrix[module.module_id]?.[role.id] || [],
          }))
          .filter(entry => entry.items.length > 0),
      }))
      .filter(moduleEntry => moduleEntry.permissions.length > 0);

    try {
      setIsSaving(true);
      await updateGlobalPermissions(payload);
      toast({
        title: "Updated",
        description: "Global permissions updated successfully.",
      });
      onSuccess();
    } catch (error: unknown) {
      toast({
        title: "Unable to update",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary  tracking-wide">
              Settings
            </p> */}
            <CardTitle className="text-2xl card-title">Update permissions globally</CardTitle>
            <CardDescription className=" card-subtitle">
              Here you can update permissions for all the roles altogether.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={onCancel}
              className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSaving || isInitializing}
              className="min-w-[150px]"
            >
              {isSaving ? "Applying..." : "Apply"}
            </Button>
          </div>
        </CardHeader>
      </Card>
      <div className=" pt-3 border-t border-[#C4D3F2]">
        {isInitializing ? (
          <div className="">Preparing permissions...</div>
        ) : modules.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
            No modules available.
          </div>
        ) : (
          <div className="permission-table">
            {renderPermissionMatrix({
              module: modules[moduleIndex],
              moduleIndex,
              totalModules: modules.length,
              setModuleIndex,
              modules,
              matrix,
              roles,
              toggleItem,
              isPermissionDisabled,
            })}
          </div>
        )}
      </div>
      {/* <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white p-4 mt-4">
        <Button variant="secondary" onClick={onCancel} className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none">
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isSaving || isInitializing} className="min-w-[200px]">
          {isSaving ? "Applying..." : "Apply"}
        </Button>
      </div> */}
    </>
  );
};

const CircleToggle = ({
  active,
  onClick,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <button
    type="button"
    onClick={disabled ? undefined : onClick}
    className={cn(
      "h-6 w-6 rounded-full border flex items-center justify-center transition",
      disabled
        ? "bg-gray-400 border-gray-400 text-white cursor-not-allowed opacity-60"
        : active
          ? "bg-[#433DD6] border-[#433DD6] text-white"
          : "border-[#433DD6] bg-[#ECF1FA] text-transparent hover:border-[#433DD6]"
    )}
    aria-pressed={active}
    disabled={disabled}
  >
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
      <path
        d="M6.333 10.222 3.889 7.778l-.944.944 3.388 3.388 6.222-6.222-.944-.944-5.278 5.278Z"
        fill="currentColor"
      />
    </svg>
  </button>
);

const renderPermissionMatrix = ({
  module,
  moduleIndex,
  totalModules,
  setModuleIndex,
  modules,
  roles,
  matrix,
  toggleItem,
  isPermissionDisabled,
}: {
  module: ModulePermission;
  moduleIndex: number;
  totalModules: number;
  setModuleIndex: (next: number) => void;
  modules: ModulePermission[];
  roles: RoleSummary[];
  matrix: Record<number, Record<number, string[]>>;
  toggleItem: (moduleId: number, roleId: number, action: string) => void;
  isPermissionDisabled: (moduleId: number, roleId: number, action: string) => boolean;
}) => {
  const changeModule = (direction: "prev" | "next") => {
    if (direction === "prev") {
      setModuleIndex((moduleIndex - 1 + totalModules) % totalModules);
    } else {
      setModuleIndex((moduleIndex + 1) % totalModules);
    }
  };

  return (
    <div className="overflow-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="bg-[#C4D3F2] border-t border-b border-[#ECF1FA] table-header">
            <th className=" text-left text-sm font-semibold text-slate-700">
              <div className="flex items-center justify-between table-select">
                <Select
                  value={module.module_id.toString()}
                  onValueChange={value => {
                    const nextIndex = Math.max(
                      0,
                      Math.min(
                        totalModules - 1,
                        modules.findIndex(m => m.module_id === Number(value))
                      )
                    );
                    if (nextIndex >= 0) {
                      setModuleIndex(nextIndex);
                    }
                  }}
                >
                  <SelectTrigger className="capitalize border-2 w-[200px] border-[#FF5500] bg-[#FFF0E5] text-[#242424] text-base font-medium rounded-none">
                    <SelectValue placeholder="Select Permissions" className="capitalize" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: totalModules }).map((_, idx) => (
                      <SelectItem
                        key={modules[idx].module_id}
                        value={modules[idx].module_id.toString()}
                        className="capitalize"
                      >
                        {modules[idx].module_name.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </th>
            <th>
              <Button
                variant="ghost"
                className="table-arrow"
                size="icon"
                onClick={() => changeModule("prev")}
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>
            </th>
            {roles.map(role => (
              <th
                key={role.id}
                className="bg-[#F8F9FD] w-[220px] px-2 py-2 text-center text-sm font-semibold text-slate-700 border-l border-r border-[#C4D3F2]"
              >
                {role.name}
              </th>
            ))}
            <th>
              <Button
                variant="ghost"
                className="table-arrow"
                size="icon"
                onClick={() => changeModule("next")}
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            </th>
          </tr>
        </thead>
        <tbody>
          {module.permissions.map(permission => (
            <tr key={permission.id} className="border-t bg-slate-50">
              <td className="px-4 py-3 text-sm font-medium text-slate-700">
                {permission.action_title}
              </td>
              <td>&nbsp;</td>
              {roles.map(role => {
                const selected =
                  matrix[module.module_id]?.[role.id]?.includes(permission.action) || false;
                const disabled = isPermissionDisabled(module.module_id, role.id, permission.action);
                return (
                  <td
                    key={`${permission.id}-${role.id}`}
                    className="px-4 py-3 text-center  border-l border-r border-[#C4D3F2]"
                  >
                    <div className="flex items-center justify-center">
                      <CircleToggle
                        active={selected}
                        onClick={() => toggleItem(module.module_id, role.id, permission.action)}
                        disabled={disabled}
                      />
                    </div>
                  </td>
                );
              })}
              <td>&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default function RolesPanel({
  view: initialView,
  roleFormMode: initialRoleFormMode,
  roleId: initialRoleId,
}: RolesPanelProps) {
  const router = useRouter();
  const [view, setView] = useState<RolesView>(initialView || "list");
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [masterPermissions, setMasterPermissions] = useState<ModulePermission[]>([]);
  const [roleFormMode, setRoleFormMode] = useState<RoleFormMode>(initialRoleFormMode || "add");
  const [roleDetail, setRoleDetail] = useState<RoleDetail | null>(null);
  const [roleDetails, setRoleDetails] = useState<Record<number, ModulePermission[]>>({});

  const fetchRoles = useCallback(async () => {
    try {
      const response = await getRoles();
      setRoles(response?.data || []);
    } catch (error: unknown) {
      setRoles([]);
    }
  }, []);

  const hydrateRoleDetails = useCallback(async () => {
    if (!roles.length) return;
    try {
      const responses = await Promise.all(
        roles.map(role =>
          getRoleById(role.id)
            .then(res => res.data)
            .catch(() => null)
        )
      );
      const map: Record<number, ModulePermission[]> = {};
      responses.forEach(roleData => {
        if (roleData) {
          map[roleData.id] = roleData.permissions || [];
        }
      });
      setRoleDetails(map);
    } catch (error) {}
  }, [roles]);

  useEffect(() => {
    hydrateRoleDetails();
  }, [hydrateRoleDetails]);

  const ensureMasterPermissions = useCallback(async () => {
    if (masterPermissions.length) return;
    try {
      const response = await getMasterPermissions();
      const list = response?.data || [];
      setMasterPermissions(list.filter(m => m.module_name?.toLowerCase() !== "materials"));
    } catch (error: unknown) {
      setMasterPermissions([]);
    }
  }, [masterPermissions.length]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  useEffect(() => {
    if (initialView === "roleForm" && initialRoleId) {
      const loadRole = async () => {
        await ensureMasterPermissions();
        try {
          const response = await getRoleById(Number(initialRoleId));
          setRoleDetail(response.data);
          setView("roleForm");
          setRoleFormMode(initialRoleFormMode || "view");
        } catch (error: unknown) {
          toast({
            title: "Unable to load role",
            description: getErrorMessage(error, "Please try again later."),
            variant: "destructive",
          });
        }
      };
      loadRole();
    } else if (initialView === "roleForm") {
      ensureMasterPermissions();
      setView("roleForm");
      setRoleFormMode(initialRoleFormMode || "add");
    } else if (initialView === "globalPermissions") {
      const loadData = async () => {
        await ensureMasterPermissions();
        await hydrateRoleDetails();
        setView("globalPermissions");
      };
      loadData();
    } else if (initialView) {
      setView(initialView);
      setRoleFormMode(initialRoleFormMode || "add");
    }
  }, [
    initialView,
    initialRoleId,
    initialRoleFormMode,
    ensureMasterPermissions,
    hydrateRoleDetails,
  ]);

  const groupedRoles = useMemo(() => {
    return {
      default: roles.filter(role => role.role_type === "default"),
      custom: roles.filter(role => role.role_type === "custom"),
    };
  }, [roles]);

  const handleRoleAction = async (action: RoleFormMode, role?: RoleSummary) => {
    if (action === "add") {
      router.push("/admin/settings/roles/new");
      return;
    }
    if (!role) return;

    if (action === "view") {
      router.push(`/admin/settings/roles/${role.id}/view`);
    } else if (action === "edit") {
      router.push(`/admin/settings/roles/${role.id}/edit`);
    } else if (action === "duplicate") {
      router.push(`/admin/settings/roles/${role.id}/duplicate`);
    }
  };

  const handleDuplicateRole = (role: RoleSummary) => handleRoleAction("duplicate", role);
  const handleEditRole = (role: RoleSummary) => handleRoleAction("edit", role);
  const handleViewRole = (role: RoleSummary) => handleRoleAction("view", role);

  const handleDeleteRole = async (role: RoleSummary) => {
    try {
      await deleteRole(role.id);
      toast({ title: "Role deleted", description: `${role.name} removed.` });
      fetchRoles();
    } catch (error: unknown) {
      toast({
        title: "Unable to delete role",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    }
  };

  const renderRoleList = () => (
    <>
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary  tracking-wide">
              Settings
            </p> */}
            <CardTitle className="text-2xl card-title">Manage User Roles</CardTitle>
            <CardDescription className=" card-subtitle">
              Create Custom Access For Your Teams.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => router.push("/admin/settings/roles/global")}
              className="text-sm text-[#4A4950] bg-[#C4D3F2] min-w-[200px] hover:bg-[#C4D3F2]"
            >
              Update Permission Globally
            </Button>
            <Button
              onClick={() => router.push("/admin/settings/roles/new")}
              className="bg-[#ff5500] hover:bg-[#e65100]  min-w-[200px]"
            >
              + Add New User Role
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className="f m-3 mt-0 pt-3 border-t border-[#C4D3F2]">
        <div>
          <h3 className="text-lg font-semibold text-[#242424] text-muted-foreground mb-2">
            Default
          </h3>
          <div className="space-y-3">
            {groupedRoles.default.map(role => (
              <RoleCard
                key={role.id}
                role={role}
                onView={() => handleViewRole(role)}
                onDuplicate={() => handleDuplicateRole(role)}
                onEdit={() => handleEditRole(role)}
              />
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-[#242424] text-muted-foreground mb-2 mt-4">
            Custom
          </h3>
          <div className="space-y-3">
            {groupedRoles.custom.map(role => (
              <RoleCard
                key={role.id}
                role={role}
                onView={() => handleViewRole(role)}
                onDuplicate={() => handleDuplicateRole(role)}
                onEdit={() => handleEditRole(role)}
                onDelete={() => handleDeleteRole(role)}
              />
            ))}
            {groupedRoles.custom.length === 0 && (
              <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
                No custom roles yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );

  const RoleCard = ({
    role,
    onView,
    onEdit,
    onDuplicate,
    onDelete,
  }: {
    role: RoleSummary;
    onView: () => void;
    onEdit?: () => void;
    onDuplicate: () => void;
    onDelete?: () => void;
  }) => (
    <Card className="rounded-[8px] border border-[#C4D3F2] bg-[#F7F9FD] p-2 shadow-none">
      <CardContent className="flex items-center gap-4 py-2 px-2 justify-between">
        <div>
          <p className="font-semibold text-base text-[#242424]">{role.name}</p>
          <p className="text-sm text-muted-foreground">{role.description || "—"}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 w-9 rounded-[4px] bg-white">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onView}>View</DropdownMenuItem>
            {role.name?.toLowerCase() !== "admin" && onEdit && (
              <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onDuplicate}>Duplicate Role</DropdownMenuItem>
            {role.role_type === "custom" && role.name?.toLowerCase() !== "admin" && onDelete && (
              <DropdownMenuItem className="text-red-500" onClick={onDelete}>
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardContent>
    </Card>
  );

  if (view === "roleForm")
    return (
      <RoleForm
        mode={roleFormMode}
        modules={masterPermissions}
        role={roleDetail}
        onCancel={() => router.push("/admin/settings/roles")}
        onSuccess={() => {
          router.push("/admin/settings/roles");
          fetchRoles();
        }}
      />
    );
  if (view === "globalPermissions")
    return (
      <GlobalPermissionsView
        modules={masterPermissions}
        roles={roles}
        roleDetails={roleDetails}
        onCancel={() => router.push("/admin/settings/roles")}
        onSuccess={() => {
          hydrateRoleDetails();
          router.push("/admin/settings/roles");
        }}
      />
    );

  return renderRoleList();
}
