import type { ModulePermission } from "@/types/roleTypes";

export interface UserMeResponse {
  success: boolean;
  data: {
    id: number;
    name: string;
    first_name: string;
    surname: string;
    email: string;
    phone_number: string;
    secondary_email?: string;
    role: string;
    tenant_id: number;
    is_active: boolean;
    signedup_via: string;
    created_at: string;
    updated_at: string;
    profile_picture_url?: string;
    user_role?: {
      id: number;
      name: string;
      description?: string | null;
      role_type?: string;
      tenant_id?: number;
      permissions?: ModulePermission[];
    };
  };
  flags: {
    has_password: boolean;
    is_email_verified: boolean;
    is_phone_verified: boolean;
    is_social_login: boolean;
  };
  preferences?: {
    currency_symbol?: string;
    date_format?: string;
  };
}
