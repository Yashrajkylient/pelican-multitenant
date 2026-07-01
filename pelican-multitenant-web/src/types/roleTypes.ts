export interface PermissionItem {
  id: number;
  action: string;
  action_title: string;
  status?: boolean;
}
export interface ModulePermission {
  module_id: number;
  module_name: string;
  permissions: PermissionItem[];
}
export interface RoleSummary {
  id: number;
  name: string;
  description?: string;
  role_type: "default" | "custom";
  tenant_id?: number | null;
  created_at?: string;
  updated_at?: string;
}
export interface RoleDetail extends RoleSummary {
  permissions: ModulePermission[];
}
export interface RolePayload {
  name: string;
  description?: string;
  role_type?: "default" | "custom";
  permissions: number[];
}
export interface GlobalPermissionItem {
  role_id: number;
  items: string[];
}
export interface GlobalPermissionPayload {
  module_id: number;
  permissions: GlobalPermissionItem[];
}
