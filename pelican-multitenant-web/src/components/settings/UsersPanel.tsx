"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Shield,
  UserPlus,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, getErrorMessage, toTitleCase } from "@/lib/utils";
import {
  createRole,
  deleteRole,
  getMasterPermissions,
  getRoleById,
  getRoles,
  updateGlobalPermissions,
  updateRole,
} from "@/services/roleService";
import {
  createTenantUser,
  deleteTenantUser,
  getTenantUserById,
  getTenantUsers,
  resendSetupPasswordEmail,
  updateTenantUser,
} from "@/services/tenantUserService";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "../ui/confirm-modal";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TenantUser } from "@/types/tenantUserTypes";
import { syncSessionWithUserData } from "@/lib/session";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useForm } from "react-hook-form";
import { useSession } from "next-auth/react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import AccountDeleteRequest from "@/components/settings/AccountDeleteReq";
import { userFormSchema as sharedUserFormSchema } from "@/schemas/userValidation";
import { getSearchParam, safePathname } from "@/lib/nextNavigation";

type UsersView = "list" | "addUser" | "manageRoles" | "roleForm" | "globalPermissions";
type RoleFormMode = "add" | "edit" | "duplicate" | "view";

const statusOptions = [
  { label: "All status", value: "all" },
  { label: "Active", value: "true" },
  { label: "Inactive", value: "false" },
];

const userFormSchema = sharedUserFormSchema
  .pick({
    name: true,
    email: true,
    phone_number: true,
    role: true,
  })
  .extend({
    // This field is specific to the UsersPanel flow (edit/status toggle).
    is_active: z.boolean(),
  });

type UserFormValues = z.infer<typeof userFormSchema>;

interface PermissionSelectorProps {
  modules: ModulePermission[];
  selected: number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
}

const PermissionSelector = ({ modules, selected, onChange, disabled }: PermissionSelectorProps) => {
  const [openModules, setOpenModules] = useState<Record<number, boolean>>(() => {
    // Default: only first module is open, all others are collapsed
    const initialState: Record<number, boolean> = {};
    modules.forEach((module, index) => {
      initialState[module.module_id] = index === 0; // Only first module is open
    });
    return initialState;
  });

  // Update openModules when modules change
  useEffect(() => {
    setOpenModules(prev => {
      const updated = { ...prev };
      modules.forEach((module, index) => {
        if (!(module.module_id in updated)) {
          updated[module.module_id] = index === 0; // Only first module is open for new modules
        }
      });
      return updated;
    });
  }, [modules]);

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

  const toggleModule = (moduleId: number) => {
    setOpenModules(prev => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const selectedCountInModule = (module: ModulePermission) => {
    return module.permissions.filter(p => selected.includes(p.id)).length;
  };

  return (
    <div className="">
      {modules.map(module => {
        const isOpen = openModules[module.module_id] ?? true;
        const selectedCount = selectedCountInModule(module);
        return (
          <Collapsible
            key={module.module_id}
            open={isOpen}
            onOpenChange={() => toggleModule(module.module_id)}
          >
            <Card
              className={cn(
                "border-0 rounded-none overflow-hidden transition-all -m-6 mt-0 mb-0",
                isOpen ? "shadow-none" : "border-0"
              )}
            >
              <CollapsibleTrigger asChild>
                <CardHeader
                  className={cn(
                    "pb-3 cursor-pointer transition-colors px-7 border-[#ECF1FA] border-t border-b",
                    isOpen ? "bg-[#F7F9FD]" : "bg-[#F7F9FD] hover:bg-[#F7F9FD]"
                  )}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex-1 text-left">
                      <CardTitle className="text-sm capitalize flex items-center gap-2">
                        <span
                          className={cn(
                            "font-medium min-w-[100px]",
                            isOpen ? "text-[#242424]" : "text-[#242424]"
                          )}
                        >
                          {module.module_name.replace(/_/g, " ")}
                        </span>
                        {selectedCount > 0 && (
                          <Badge
                            variant="secondary"
                            className={cn(
                              "text-xs font-medium ",
                              isOpen
                                ? "bg-transparent text-slate-800 border-slate-800  hover:bg-primary hover:text-white hover:border-primary"
                                : "bg-primary text-white border-primary hover:bg-primary"
                            )}
                          >
                            {selectedCount} selected
                          </Badge>
                        )}
                      </CardTitle>
                    </div>
                    <ChevronDown
                      className={cn(
                        "h-6 w-6 shrink-0 transition-transform duration-200",
                        isOpen ? "rotate-180 text-slate-1000" : "text-slate-1000"
                      )}
                    />
                  </div>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="grid pb-0 -m-6 mt-0 mb-0">
                  {module.permissions.map(permission => (
                    <div
                      key={permission.id}
                      className={cn(
                        "flex items-center justify-between rounded-none last:border-none border-b border-[#ECF1FA] px-7 py-3 transition-colors",
                        selected.includes(permission.id) ? "" : ""
                      )}
                    >
                      <div>
                        <p
                          className={cn(
                            "text-sm font-normal",
                            selected.includes(permission.id) ? "text-[#4A4950]" : "text-[#4A4950]"
                          )}
                        >
                          {permission.action_title}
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
        );
      })}
    </div>
  );
};

interface CustomPermissionDialogProps {
  modules: ModulePermission[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRoleCreated: (roleName: string) => void;
  editingRole?: RoleDetail | null;
  isEditMode?: boolean;
}

const CustomPermissionDialog = ({
  modules,
  open,
  onOpenChange,
  onRoleCreated,
  editingRole,
  isEditMode = false,
}: CustomPermissionDialogProps) => {
  const isAdminRole = editingRole?.name?.toLowerCase() === "admin";

  const form = useForm({
    resolver: zodResolver(
      z.object({
        name: z.string().min(3, "Enter role name"),
        description: z.string(),
      })
    ),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const [selectedPermissions, setSelectedPermissions] = useState<number[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      // Reset form when dialog closes
      form.reset({
        name: "",
        description: "",
      });
      setSelectedPermissions([]);
    } else if (isEditMode && editingRole) {
      // Pre-fill form with role data when editing
      form.reset({
        name: editingRole.name || "",
        description: editingRole.description || "",
      });
      // Pre-select permissions
      const permissionIds: number[] = [];
      editingRole.permissions?.forEach(module =>
        module.permissions.forEach(permission => {
          permissionIds.push(permission.id);
        })
      );
      setSelectedPermissions(permissionIds);
    } else {
      // Ensure fields are empty when opening in create mode
      form.reset({
        name: "",
        description: "",
      });
      setSelectedPermissions([]);
    }
  }, [open, form, isEditMode, editingRole]);

  const handleSubmit = async (values: { name: string; description: string }) => {
    // Prevent editing Admin role permissions
    if (isAdminRole) {
      toast({
        title: "Cannot edit Admin role",
        description: "Admin role permissions cannot be modified.",
        variant: "destructive",
      });
      return;
    }

    if (selectedPermissions.length === 0) {
      toast({
        title: "Select permissions",
        description: "Pick at least one permission to continue.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsSaving(true);
      if (isEditMode && editingRole) {
        // Update existing role
        await updateRole(editingRole.id, {
          name: values.name.trim(),
          description: values.description.trim(),
          role_type: editingRole.role_type || "custom",
          permissions: selectedPermissions,
        });
        toast({
          title: "Role updated",
          description: `${values.name} permissions updated successfully.`,
        });
        onRoleCreated(values.name.trim());
      } else {
        // Create new role
        await createRole({
          name: values.name.trim(),
          description: values.description.trim(),
          role_type: "custom",
          permissions: selectedPermissions,
        });
        toast({
          title: "Role created",
          description: `${values.name} saved successfully.`,
        });
        onRoleCreated(values.name.trim());
      }
      onOpenChange(false);
    } catch (error: unknown) {
      toast({
        title: isEditMode ? "Unable to update role" : "Unable to create role",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? "Edit permissions" : "Provide custom permissions"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Update permissions for this role. The role name cannot be changed."
              : "Define a custom role with specific permissions for your team members."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form className="space-y-6" onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter role name"
                        {...field}
                        disabled={isEditMode}
                        className={isEditMode ? "bg-slate-50 cursor-not-allowed" : ""}
                      />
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
                        placeholder="Describe responsibilities"
                        {...field}
                        disabled={isEditMode}
                        className={isEditMode ? "bg-slate-50 cursor-not-allowed" : ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div>
              <p className="font-normal text-sm text-[#242424] mb-2">Select Permissions</p>
              {modules.length === 0 ? (
                <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
                  Loading permissions...
                </div>
              ) : (
                <PermissionSelector
                  modules={modules}
                  selected={selectedPermissions}
                  onChange={setSelectedPermissions}
                  disabled={isAdminRole}
                />
              )}
            </div>

            <DialogFooter className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving || isAdminRole} className="min-w-[150px]">
                {isSaving
                  ? isEditMode
                    ? "Updating..."
                    : "Saving..."
                  : isEditMode
                    ? "Update Permissions"
                    : "Done"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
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
      role_type: "custom",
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
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase text-primary">User role and permission</p>
          <h2 className="text-2xl font-semibold">
            {mode === "edit"
              ? "Edit User Role"
              : mode === "duplicate"
                ? "Duplicate User Role"
                : mode === "view"
                  ? "View User Role"
                  : "Add New User Role"}
          </h2>
          <p className="text-sm text-muted-foreground">
            Define a custom role with specific permissions for your team members.
          </p>
        </div>
        <div className="flex gap-3"></div>
      </div>

      <Form {...form}>
        <form className="space-y-6">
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
                    <Input placeholder="Describe the project..." disabled={isReadOnly} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </form>
      </Form>

      <div>
        <p className="font-semibold mb-2">Select Permissions</p>
        <PermissionSelector
          modules={modules}
          selected={selectedPermissions}
          onChange={setSelectedPermissions}
          disabled={isReadOnly}
        />
      </div>

      <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white px-4 py-4 border-t mt-4">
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
                : "+ Add Role"}
          </Button>
        )}
      </div>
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-primary uppercase">Roles and Permissions</p>
          <h2 className="text-2xl font-semibold">Update permissions globally</h2>
          <p className="text-sm text-muted-foreground">
            Here you can update permissions for all the roles altogether.
          </p>
        </div>
        <div className="flex gap-3"></div>
      </div>

      {isInitializing ? (
        <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
          Preparing permissions...
        </div>
      ) : modules.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
          No modules available.
        </div>
      ) : (
        <div className="rounded-3xl border shadow-sm overflow-hidden">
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

      <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white px-4 py-4 border-t mt-4">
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
    </div>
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
          ? "bg-[#ECF1FA] border-[#2924A8] text-[#2924A8]"
          : " bg-[#ECF1FA] border-[#2924A8] text-[#2924A8] text-transparent hover:border-[#433DD6]"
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
          <tr className="bg-slate-50">
            <th className="w-64 px-4 py-3 text-left text-sm font-semibold text-slate-700">
              <div className="flex items-center justify-between">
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
                  <SelectTrigger className="rounded-xl border-2 border-[#FF7A20] bg-[#FFF7F0] text-[#FF7A20]">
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
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" onClick={() => changeModule("prev")}>
                    ‹
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => changeModule("next")}>
                    ›
                  </Button>
                </div>
              </div>
            </th>
            {roles.map(role => (
              <th
                key={role.id}
                className="px-4 py-3 text-center text-sm font-semibold text-slate-700"
              >
                {role.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {module.permissions.map(permission => (
            <tr key={permission.id} className="border-t bg-slate-50">
              <td className="px-4 py-3 text-sm font-medium text-slate-700">
                {permission.action_title}
              </td>
              {roles.map(role => {
                const selected =
                  matrix[module.module_id]?.[role.id]?.includes(permission.action) || false;
                const disabled = isPermissionDisabled(module.module_id, role.id, permission.action);
                return (
                  <td key={`${permission.id}-${role.id}`} className="px-4 py-3 text-center">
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const UserStatusBadge = ({ active }: { active?: boolean }) => (
  <Badge
    variant={active ? "default" : "destructive"}
    className={cn(
      "rounded-[4px] px-3 py-1 text-xs",
      active
        ? "bg-emerald-100 text-emerald-700 border border-emerald-200 active-badge"
        : "bg-rose-100 text-rose-700 border border-rose-200 inactive-badge"
    )}
  >
    {active ? "Active" : "Inactive"}
  </Badge>
);

const getInitials = (name?: string) => {
  if (!name) return "JS";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length === 1) return parts[0]?.slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

interface UserFormViewProps {
  mode: "add" | "edit" | "view";
  roles: RoleSummary[];
  user: TenantUser | null;
  onSubmit: (values: UserFormValues) => void;
  onCancel: () => void;
  onOpenPermissions: () => void;
  autoSelectRoleId?: number | null;
  isSubmitting?: boolean;
}

const UserFormView = ({
  mode,
  roles,
  user,
  onSubmit,
  onCancel,
  onOpenPermissions,
  autoSelectRoleId,
  isSubmitting,
}: UserFormViewProps) => {
  // Helper to get role ID from role name or ID
  const getRoleId = useCallback(
    (roleValue: string | undefined): string => {
      if (!roleValue) return "";
      // Check if it's already a numeric ID
      if (!isNaN(Number(roleValue))) return roleValue;
      // Otherwise, find role by name
      const foundRole = roles.find(r => r.name === roleValue);
      return foundRole ? foundRole.id.toString() : "";
    },
    [roles]
  );

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: user?.name || "",
      email: user?.email || "",
      phone_number: user?.phone_number || "",
      role: getRoleId(user?.role),
      is_active: user?.is_active ?? true,
    },
  });

  useEffect(() => {
    form.reset({
      name: user?.name || "",
      email: user?.email || "",
      phone_number: user?.phone_number || "",
      role: getRoleId(user?.role),
      is_active: user?.is_active ?? true,
    });
  }, [user, form, roles, getRoleId]);

  // Auto-select role when a new role is created
  useEffect(() => {
    if (autoSelectRoleId && roles.length > 0) {
      const roleExists = roles.find(r => r.id === autoSelectRoleId);
      if (roleExists) {
        form.setValue("role", autoSelectRoleId.toString());
      }
    }
  }, [autoSelectRoleId, roles, form]);

  const readOnly = mode === "view";

  return (
    <>
      <Card className="border-0 rounded-none">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
          <div>
            {/* <p className="text-sm font-semibold text-primary  tracking-wide">
              Settings
            </p> */}
            <CardTitle className="text-2xl card-title">
              {mode === "edit"
                ? "Edit user details"
                : mode === "view"
                  ? "View user"
                  : "Add new user"}
            </CardTitle>
            <CardDescription className=" card-subtitle">Fill up the below details.</CardDescription>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
              className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none min-w-[150px]"
            >
              Cancel
            </Button>
            {mode !== "view" && (
              <Button
                className="min-w-[150px]"
                onClick={form.handleSubmit(data => onSubmit(data as unknown as UserFormValues))}
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? mode === "edit"
                    ? "Saving..."
                    : "Adding..."
                  : mode === "edit"
                    ? "Save Changes"
                    : "+ Add User"}
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      <div className="m-3 pt-3 border-t border-[#C4D3F2]">
        <Form {...form}>
          <form className="">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Full name <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter here"
                        {...field}
                        disabled={readOnly}
                        className="bg-[#F7F9FD] border-[#C4D3F2] rounded-[4px]"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Email address <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter here"
                        {...field}
                        disabled={readOnly}
                        className="bg-[#F7F9FD] border-[#C4D3F2] rounded-[4px]"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Phone number <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+447123456789"
                        {...field}
                        disabled={readOnly}
                        className="bg-[#F7F9FD] border-[#C4D3F2] rounded-[4px]"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {mode !== "add" && (
                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="select-box-bg">
                      <FormLabel>
                        Status <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Select
                          value={field.value ? "true" : "false"}
                          onValueChange={value => field.onChange(value === "true")}
                          disabled={readOnly}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Enter here" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="true">Active</SelectItem>
                            <SelectItem value="false">Inactive</SelectItem>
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
                name="role"
                render={({ field }) => (
                  <FormItem className="select-box-bg mb-4">
                    <FormLabel>
                      Role <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={readOnly}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Enter here" />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map(role => (
                            <SelectItem key={role.id} value={role.id.toString()}>
                              {role.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {!readOnly && (
              <Button
                type="button"
                variant="link"
                className="p-0 mt-1 text-[#2924A8] underline"
                onClick={onOpenPermissions}
              >
                Provide custom permissions
              </Button>
            )}
            <p className="rounded-[6px] bg-[#F7F9FD] p-4 text-sm text-[#4A4950] mt-1">
              A welcome email with temporary password will be shared and instructions will be sent
              to activate account.
            </p>

            {/* <div className="sticky bottom-0 z-10 flex justify-end gap-3 bg-white py-4 mt-4">
              <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting} className="text-sm text-[#4A4950] bg-[#C4D3F2]  hover:bg-[#C4D3F2] hover:text-[#4A4950] border-none">
                Cancel
              </Button>
              {mode !== "view" && (
                <Button className="min-w-[200px]"
                  onClick={form.handleSubmit((data) => onSubmit(data as unknown as UserFormValues))}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? mode === "edit"
                      ? "Saving..."
                      : "Adding..."
                    : mode === "edit"
                    ? "Save Changes"
                    : "Add User"}
                </Button>
              )}
            </div> */}
          </form>
        </Form>
      </div>
    </>
  );
};

export interface UsersPanelProps {
  view?: UsersView;
  userId?: string;
  userFormMode?: "add" | "edit" | "view";
  roleFormMode?: RoleFormMode;
  roleId?: string;
}

export default function UsersPanel(props: UsersPanelProps = {}) {
  const {
    view: viewProp,
    userId: userIdProp,
    userFormMode: userFormModeProp,
    roleFormMode: roleFormModeProp,
    roleId: roleIdProp,
  } = props;
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const { update: updateSession } = useSession();
  const [view, setView] = useState<UsersView>(viewProp ?? "list");
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [userLoading, setUserLoading] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [filters, setFilters] = useState<{ status: string; role: string }>({
    status: "all",
    role: "all",
  });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [selectedUser, setSelectedUser] = useState<TenantUser | null>(null);
  const [formMode, setFormMode] = useState<"add" | "edit" | "view">(userFormModeProp ?? "add");
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [editingRoleForUser, setEditingRoleForUser] = useState<RoleDetail | null>(null);
  const [isEditingPermissions, setIsEditingPermissions] = useState(false);
  const [autoSelectRoleId, setAutoSelectRoleId] = useState<number | null>(null);
  const [masterPermissions, setMasterPermissions] = useState<ModulePermission[]>([]);
  const [roleFormMode, setRoleFormMode] = useState<RoleFormMode>(roleFormModeProp ?? "add");
  const [roleDetail, setRoleDetail] = useState<RoleDetail | null>(null);
  const [roleDetails, setRoleDetails] = useState<Record<number, ModulePermission[]>>({});
  const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<TenantUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [resendConfirmationOpen, setResendConfirmationOpen] = useState(false);
  const [userToResend, setUserToResend] = useState<TenantUser | null>(null);
  const [isResending, setIsResending] = useState(false);
  const searchParams = useSearchParams();
  const pathname = safePathname(usePathname());
  const [accountDeleteRequest, setAccountDeleteRequest] = useState(false);
  const [accountDeleteReqCount, setAccountDeleteReqCount] = useState(0);
  const [accountDeleteCount, setAccountDeleteCount] = useState(0);
  const [mode, setMode] = useState<string | null>(null);

  // Sync view state with URL parameters (skip when initial props set the view)
  useEffect(() => {
    if (viewProp === "addUser" && userIdProp) return;
    const viewParam = getSearchParam(searchParams, "view");
    if (!viewParam && view !== "list") {
      setView("list");
    } else if (viewParam === "details" && view !== "addUser") {
      setView("addUser");
    }
  }, [searchParams, view, viewProp, userIdProp]);

  // When mounted with userId prop (e.g. from /settings/users/[userId]/edit), load that user
  useEffect(() => {
    if (viewProp !== "addUser" || !userIdProp) return;
    let cancelled = false;
    getTenantUserById(userIdProp)
      .then(res => {
        if (!cancelled && res?.data) setSelectedUser(res.data);
      })
      .catch(() => {
        if (!cancelled) {
          toast({
            title: "Unable to load user",
            description: "Please try again later.",
            variant: "destructive",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [viewProp, userIdProp]);

  // When mounted with roleForm view and roleId (e.g. from /settings/users/manage-roles/[roleId]/edit), load that role
  useEffect(() => {
    if (viewProp !== "roleForm" || !roleIdProp) return;
    let cancelled = false;
    ensureMasterPermissions();
    getRoleById(Number(roleIdProp))
      .then(res => {
        if (!cancelled && res?.data) setRoleDetail(res.data);
      })
      .catch(() => {
        if (!cancelled) {
          toast({
            title: "Unable to load role",
            description: "Please try again later.",
            variant: "destructive",
          });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ensureMasterPermissions is declared later in this component
  }, [viewProp, roleIdProp]);

  const fetchUsers = useCallback(async () => {
    setUserLoading(true);
    try {
      const params: Record<string, unknown> = {
        page: currentPage,
        pageSize: 10,
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(filters.status !== "all" && { is_active: filters.status === "true" }),
        ...(filters.role !== "all" && { role: filters.role }),
      };
      const response = await getTenantUsers(params);
      setUsers(response?.data || []);
      setTotalPages(response?.meta?.total_pages || 1);
      setAccountDeleteReqCount(response?.delete_request_count || 0);
      setAccountDeleteCount(response?.delete_account_count || 0);
    } catch (error: unknown) {
      setUsers([]);
      setTotalPages(1);
    } finally {
      setUserLoading(false);
    }
  }, [currentPage, debouncedSearch, filters]);

  const fetchRoles = useCallback(async () => {
    try {
      const response = await getRoles();
      setRoles(response?.data || []);
    } catch (error: unknown) {
      setRoles([]);
    } finally {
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
    fetchUsers();
  }, [fetchUsers]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 500);

    return () => {
      clearTimeout(timer);
    };
  }, [search]);

  // Reset to page 1 when filters or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters.status, filters.role, debouncedSearch]);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const handleDeleteUser = (user: TenantUser) => {
    setUserToDelete(user);
    setDeleteConfirmationOpen(true);
  };

  const canResendSetupEmail = (user: TenantUser) => {
    if (!user.setup_password_last_sent_at) return true;
    const lastSent = new Date(user.setup_password_last_sent_at).getTime();
    if (Number.isNaN(lastSent)) return true;
    const now = Date.now();
    const fiveMinutesInMs = 5 * 60 * 1000;
    return now - lastSent > fiveMinutesInMs;
  };

  const handleOpenResendConfirmation = (user: TenantUser) => {
    setUserToResend(user);
    setResendConfirmationOpen(true);
  };

  const handleResendSetupEmail = async () => {
    if (!userToResend?.id) return;
    setIsResending(true);
    try {
      await resendSetupPasswordEmail(userToResend.id);
      toast({
        title: "Email sent",
        description: `Setup email has been resent to ${userToResend.email}.`,
      });
      // Refresh users list to fetch updated last-sent timestamp, if provided by backend
      fetchUsers();
    } catch (error: unknown) {
      toast({
        title: "Unable to resend email",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    } finally {
      setIsResending(false);
      setResendConfirmationOpen(false);
      setUserToResend(null);
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;

    setIsDeleting(true);
    try {
      await deleteTenantUser(userToDelete.id!);
      toast({
        title: "User deleted",
        description: `${userToDelete.name} was removed.`,
      });
      fetchUsers();
    } catch (error: unknown) {
      toast({
        title: "Unable to delete",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
      setDeleteConfirmationOpen(false);
      setUserToDelete(null);
    }
  };

  const handleOpenUserForm = async (mode: typeof formMode, user?: TenantUser) => {
    setFormMode(mode);
    if (user?.id) {
      try {
        const response = await getTenantUserById(user.id);
        setSelectedUser(response?.data);
      } catch (error: unknown) {
        toast({
          title: "Unable to load user",
          description: getErrorMessage(error, "Please try again later."),
          variant: "destructive",
        });
        return;
      }
    } else {
      setSelectedUser(null);
    }
    setView("addUser");
    router.push(`${pathname}?view=details`);
  };

  const handleCreateOrUpdateUser = async (values: UserFormValues) => {
    setIsSavingUser(true);
    const payload = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone_number: values.phone_number,
      role_id: values.role,
      is_active: values.is_active,
    };

    try {
      if (formMode === "edit" && selectedUser?.id) {
        const oldRole = selectedUser.role;
        await updateTenantUser(selectedUser.id, payload as unknown as TenantUser);
        toast({ title: "User updated", description: `${payload.name} saved successfully.` });
        // Fetch updated user data
        const updatedUserResponse = await getTenantUserById(selectedUser.id);
        if (updatedUserResponse?.data) {
          setSelectedUser(updatedUserResponse.data);

          if (currentUser?.id && selectedUser.id === currentUser.id) {
            const newRoleId = values.role;
            const newRole = roles.find(r => r.id.toString() === newRoleId);
            const newRoleName = newRole?.name || "";
            const wasAdmin = oldRole?.toLowerCase() === "admin";
            const isNowAdmin = newRoleName?.toLowerCase() === "admin";

            if (wasAdmin !== isNowAdmin) {
              window.dispatchEvent(new CustomEvent("permissions:sync-starting"));

              await syncSessionWithUserData(updateSession);

              if (isNowAdmin) {
                router.replace("/admin/settings/company");
              } else {
                router.replace("/admin/settings/my-profile");
              }

              setTimeout(() => {
                window.dispatchEvent(new CustomEvent("permissions:sync-completed"));
              }, 1500);
            }
          }
        }
      } else {
        await createTenantUser(payload as unknown as TenantUser);
        toast({ title: "User added", description: `${payload.name} invited successfully.` });
      }
      await fetchUsers();
      setView("list");
      router.push(pathname);
    } catch (error: unknown) {
      toast({
        title: "Unable to save user",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    } finally {
      setIsSavingUser(false);
    }
  };

  const groupedRoles = useMemo(() => {
    return {
      default: roles.filter(role => role.role_type === "default"),
      custom: roles.filter(role => role.role_type === "custom"),
    };
  }, [roles]);

  const handleRoleAction = async (action: RoleFormMode, role: RoleSummary) => {
    setRoleFormMode(action);
    if (action === "add") {
      setRoleDetail(null);
      setView("roleForm");
      ensureMasterPermissions();
      return;
    }
    try {
      const response = await getRoleById(role.id);
      setRoleDetail(response.data);
      ensureMasterPermissions();
      setView("roleForm");
    } catch (error: unknown) {
      toast({
        title: "Unable to load role",
        description: getErrorMessage(error, "Please try again later."),
        variant: "destructive",
      });
    }
  };

  const clearFilters = () => {
    setFilters({ status: "all", role: "all" });
    setSearch("");
  };

  /**
   * Generates a range of page numbers for pagination.
   * @param totalPages - The total number of pages.
   * @param currentPage - The current active page.
   * @param siblingCount - The number of page numbers to show on each side of the current page.
   * @returns An array of page numbers and ellipses (e.g., [1, '...', 4, 5, 6, '...', 10]).
   */
  const getPaginationRange = (totalPages: number, currentPage: number, siblingCount = 1) => {
    const totalPageNumbers = siblingCount + 5; // 5 consists of first, last, current, and two ellipses

    // Case 1: If the number of pages is less than the page numbers we want to show
    if (totalPageNumbers >= totalPages) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const leftSiblingIndex = Math.max(currentPage - siblingCount, 1);
    const rightSiblingIndex = Math.min(currentPage + siblingCount, totalPages);

    const shouldShowLeftDots = leftSiblingIndex > 2;
    const shouldShowRightDots = rightSiblingIndex < totalPages - 2;

    const firstPageIndex = 1;
    const lastPageIndex = totalPages;

    // Case 2: No left dots to show, but right dots to be shown
    if (!shouldShowLeftDots && shouldShowRightDots) {
      const leftItemCount = 3 + 2 * siblingCount;
      const leftRange = Array.from({ length: leftItemCount }, (_, i) => i + 1);
      return [...leftRange, "...", totalPages];
    }

    // Case 3: No right dots to show, but left dots to be shown
    if (shouldShowLeftDots && !shouldShowRightDots) {
      const rightItemCount = 3 + 2 * siblingCount;
      const rightRange = Array.from(
        { length: rightItemCount },
        (_, i) => totalPages - rightItemCount + i + 1
      );
      return [firstPageIndex, "...", ...rightRange];
    }

    // Case 4: Both left and right dots to be shown
    if (shouldShowLeftDots && shouldShowRightDots) {
      const middleRange = Array.from(
        { length: rightSiblingIndex - leftSiblingIndex + 1 },
        (_, i) => leftSiblingIndex + i
      );
      return [firstPageIndex, "...", ...middleRange, "...", lastPageIndex];
    }

    return []; // Should not happen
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

  const renderFilters = () => (
    <Card className="border-0 rounded-none">
      <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
        <div>
          {/* <p className="text-sm font-semibold text-primary  tracking-wide">
            Settings
          </p> */}
          <CardTitle className="text-2xl card-title">Users</CardTitle>
          <CardDescription className=" card-subtitle">Create and manage your team.</CardDescription>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => router.push("/admin/settings/roles")}>
            <Shield className="mr-2 h-4 w-4" />
            Manage Roles
          </Button>
          <Button
            onClick={() => handleOpenUserForm("add")}
            className="bg-[#ff5500] hover:bg-[#e65100]"
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Add New User
          </Button>

          {accountDeleteReqCount ? (
            <Button
              onClick={() => {
                setMode("pending");
                setAccountDeleteRequest(true);
              }}
              className="bg-[#FFBB99] border border-[#CC4400] text-[#993300] hover:bg-[#FFBB99] "
            >
              Account delete request ({accountDeleteReqCount})
            </Button>
          ) : null}
          {accountDeleteCount ? (
            <Button
              onClick={() => {
                setMode("approved");
                setAccountDeleteRequest(true);
              }}
              className="bg-[#FFBB99] border border-[#CC4400] text-[#993300] hover:bg-[#FFBB99] "
            >
              Account deleted ({accountDeleteCount})
            </Button>
          ) : null}

          {accountDeleteRequest && (
            <AccountDeleteRequest
              open={accountDeleteRequest}
              onClose={() => setAccountDeleteRequest(false)}
              mode={mode}
            />
          )}
        </div>
      </CardHeader>
    </Card>
  );

  const renderList = () => (
    <div className="">
      {renderFilters()}
      <div className="flex flex-wrap gap-3 m-3 mt-0 pt-3 border-t border-[#C4D3F2]">
        <Input
          placeholder="Search user"
          value={search}
          onChange={event => setSearch(event.target.value)}
          className="w-[200px]"
        />
        <Select
          value={filters.role}
          onValueChange={value => setFilters(prev => ({ ...prev, role: value }))}
        >
          <SelectTrigger className="w-[150px] rounded-md bg-white">
            <SelectValue placeholder="Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {roles.map(role => (
              <SelectItem key={role.id} value={role.id.toString()}>
                {role.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.status}
          onValueChange={value => setFilters(prev => ({ ...prev, status: value }))}
        >
          <SelectTrigger className="w-[150px] rounded-md bg-white">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map(option => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          onClick={() => clearFilters()}
          className="bg-primary text-white border-none"
        >
          Clear All
        </Button>
      </div>

      <div className="space-y-3 p-3">
        {userLoading
          ? Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-20 rounded-2xl" />
            ))
          : users.map(user => (
              <Card key={user.id} className="rounded-[8px] border border-[#C4D3F2] bg-[#F7F9FD]">
                <CardContent className="flex items-center gap-4 py-2 px-2">
                  <Avatar className="h-12 w-12 bg-[#E6E7FF] text-[#302F9C]">
                    <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-sm text-muted-foreground">{toTitleCase(user.role)}</p>
                  </div>
                  <UserStatusBadge active={user.is_active} />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-9 w-9 rounded-[4px] bg-white">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleOpenUserForm("view", user)}>
                        View
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => handleOpenUserForm("edit", user)}>
                        Edit Details
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        disabled={!canResendSetupEmail(user)}
                        onClick={() =>
                          canResendSetupEmail(user) && handleOpenResendConfirmation(user)
                        }
                      >
                        Resend Setup Email
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        disabled={user.role?.toLowerCase() === "admin"}
                        onClick={async () => {
                          await ensureMasterPermissions();
                          // Find the user's role
                          const userRoleName = user.role;
                          const userRole = roles.find(
                            r =>
                              r.name === userRoleName ||
                              r.name.toLowerCase() === userRoleName.toLowerCase()
                          );

                          if (userRole) {
                            try {
                              // Load the full role details
                              const roleResponse = await getRoleById(userRole.id);
                              setEditingRoleForUser(roleResponse.data);
                              setIsEditingPermissions(true);
                              setPermissionModalOpen(true);
                            } catch (error: unknown) {
                              toast({
                                title: "Unable to load role",
                                description: getErrorMessage(error, "Please try again later."),
                                variant: "destructive",
                              });
                            }
                          } else {
                            toast({
                              title: "Role not found",
                              description: `Could not find role "${userRoleName}".`,
                              variant: "destructive",
                            });
                          }
                        }}
                      >
                        Edit Permissions
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-red-500"
                        onClick={() => handleDeleteUser(user)}
                      >
                        Delete User
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardContent>
              </Card>
            ))}
        {!userLoading && users.length === 0 && (
          <div className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
            No users found. Try adjusting filters.
          </div>
        )}
      </div>

      {/* Pagination */}
      {users.length > 0 && !userLoading && totalPages > 1 && (
        <div className="flex justify-center mt-6">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={e => {
                    e.preventDefault();
                    if (currentPage > 1) setCurrentPage(currentPage - 1);
                  }}
                  aria-disabled={currentPage === 1}
                  className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                >
                  <ChevronLeft className="h-4 w-4" />
                </PaginationLink>
              </PaginationItem>

              {getPaginationRange(totalPages, currentPage).map((page, index) => (
                <PaginationItem key={index}>
                  {page === "..." ? (
                    <PaginationEllipsis />
                  ) : (
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        setCurrentPage(page as number);
                      }}
                      className={`px-3 py-2 rounded-md transition-colors ${
                        currentPage === page
                          ? "bg-[#131341] text-white hover:bg-[#0A0828] hover:text-white"
                          : "bg-transparent text-foreground hover:bg-[#131341] hover:text-white"
                      }`}
                    >
                      {page}
                    </PaginationLink>
                  )}
                </PaginationItem>
              ))}

              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={e => {
                    e.preventDefault();
                    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
                  }}
                  aria-disabled={currentPage === totalPages}
                  className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                >
                  <ChevronRight className="h-4 w-4" />
                </PaginationLink>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );

  const renderRoleList = () => (
    <div className="">
      <div className="space-y-1.5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between p-3 setting-content-header">
        <div>
          <p className="text-sm font-semibold uppercase text-primary">User role and permission</p>
          <h2 className="font-semibold tracking-tight text-2xl card-title">Manage User Roles</h2>
          <p className="text-sm text-muted-foreground card-subtitle">
            Create Custom Access For Your Teams.
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            onClick={async () => {
              await ensureMasterPermissions();
              await hydrateRoleDetails();
              setView("globalPermissions");
            }}
          >
            Update Permission Globally
          </Button>
          <Button
            onClick={() =>
              handleRoleAction("add", { id: 0, name: "", role_type: "custom" } as RoleSummary)
            }
          >
            Add New User Role
          </Button>
          <Button variant="outline" onClick={() => setView("list")}>
            Back
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Default</h3>
          <div className="space-y-3">
            {groupedRoles.default.map(role => (
              <RoleCard
                key={role.id}
                role={role}
                onView={() => handleViewRole(role)}
                onDuplicate={() => handleDuplicateRole(role)}
              />
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Custom</h3>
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
    </div>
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
    <Card className="rounded-3xl border border-slate-200 shadow-sm">
      <CardContent className="flex items-center justify-between py-4">
        <div>
          <p className="font-semibold">{role.name}</p>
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
            {role.role_type === "custom" && onEdit && (
              <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onDuplicate}>Duplicate Role</DropdownMenuItem>
            {role.role_type === "custom" && onDelete && (
              <DropdownMenuItem className="text-red-500" onClick={onDelete}>
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardContent>
    </Card>
  );

  return (
    <>
      {view === "addUser" && (
        <UserFormView
          mode={formMode}
          roles={roles}
          user={selectedUser}
          onSubmit={handleCreateOrUpdateUser}
          isSubmitting={isSavingUser}
          onCancel={() => {
            router.push(pathname);
            setView("list");
            setAutoSelectRoleId(null);
          }}
          onOpenPermissions={async () => {
            await ensureMasterPermissions();
            // Reset edit mode to ensure we're creating a new role
            setIsEditingPermissions(false);
            setEditingRoleForUser(null);
            setAutoSelectRoleId(null);
            setPermissionModalOpen(true);
          }}
          autoSelectRoleId={autoSelectRoleId}
        />
      )}
      {view === "manageRoles" && renderRoleList()}
      {view === "roleForm" && (
        <RoleForm
          mode={roleFormMode}
          modules={masterPermissions}
          role={roleDetail}
          onCancel={() => {
            setView("manageRoles");
            fetchRoles();
          }}
          onSuccess={() => {
            setView("manageRoles");
            fetchRoles();
          }}
        />
      )}
      {view === "globalPermissions" && (
        <GlobalPermissionsView
          modules={masterPermissions}
          roles={roles}
          roleDetails={roleDetails}
          onCancel={() => setView("manageRoles")}
          onSuccess={() => {
            hydrateRoleDetails();
            setView("manageRoles");
          }}
        />
      )}
      {view === "list" && renderList()}

      {/* Custom Permission Dialog - available in all views */}
      <CustomPermissionDialog
        modules={masterPermissions}
        open={permissionModalOpen}
        onOpenChange={open => {
          setPermissionModalOpen(open);
          if (!open) {
            // Reset edit mode when dialog closes
            setIsEditingPermissions(false);
            setEditingRoleForUser(null);
          }
        }}
        editingRole={editingRoleForUser}
        isEditMode={isEditingPermissions}
        onRoleCreated={async roleName => {
          // Find the role by name and update if needed
          await fetchRoles(); // Refresh roles list first
          const newRole =
            roles.find(r => r.name === roleName) ||
            (await getRoles()).data?.find((r: RoleSummary) => r.name === roleName);

          if (newRole) {
            if (view === "list" && !isEditingPermissions) {
              // If in list view and creating a NEW role (not editing), filter by the new role
              setFilters(prev => ({ ...prev, role: newRole.id.toString() }));
            } else if (view === "addUser" && !isEditingPermissions) {
              // If in addUser view and creating a new role (not editing), auto-select it
              setAutoSelectRoleId(newRole.id);
            }
          }

          // If editing permissions, refresh the user list to show all users
          if (isEditingPermissions) {
            await fetchUsers();
          }

          // Reset edit mode after role is updated/created
          setIsEditingPermissions(false);
          setEditingRoleForUser(null);
        }}
      />
      <ConfirmationModal
        isOpen={resendConfirmationOpen}
        onClose={() => {
          setResendConfirmationOpen(false);
          setUserToResend(null);
        }}
        onConfirm={handleResendSetupEmail}
        title="Resend setup email"
        message={
          userToResend
            ? `Are you sure you want to resend the setup email to ${userToResend.email}?`
            : "Are you sure you want to resend the setup email?"
        }
        confirmText="Resend email"
        isLoading={isResending}
      />
      <ConfirmationModal
        isOpen={deleteConfirmationOpen}
        onClose={() => {
          setDeleteConfirmationOpen(false);
          setUserToDelete(null);
        }}
        onConfirm={confirmDeleteUser}
        title="Delete User"
        message={`Are you sure you want to delete ${userToDelete?.name}? This action cannot be undone.`}
        confirmText="Delete"
        isLoading={isDeleting}
      />
    </>
  );
}
