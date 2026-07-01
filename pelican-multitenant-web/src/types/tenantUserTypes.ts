import { Meta } from "@/lib/meta";

export interface TenantUser {
  id?: number;
  tenant_id?: number;
  length?: number;
  name: string;
  is_active?: boolean;
  email: string;
  phone_number: string;
  role: string;
  alternate_phone?: string;
  alternate_email?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  profile_picture_url?: string;
  date_of_birth?: string;
  gender?: string;
  status?: string;
  /**
   * Timestamp from backend when the user's email was verified.
   * If `null` the email is unverified. If `undefined`, backend did not send this field.
   */
  email_verified_at?: string | null;
  /**
   * Timestamp of the last time a setup / verification email was sent for this user.
   * Used by the UI to show "last sent" and apply basic client-side rate limiting.
   */
  setup_password_last_sent_at?: string | null;
}

export interface TenantUserState {
  tenantUsers: TenantUser[];
  tenantUser: TenantUser | null;
  meta: Meta;
  loading: boolean;
  error: string | null;
  fetchTenantUsers: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchTenantUserById: (userId: number | string) => Promise<string | null>;
  addTenantUser: (data: TenantUser) => Promise<string | null>;
  editTenantUser: (userId: number | string, data: TenantUser) => Promise<string | null>;
  removeTenantUser: (userId: number | string) => Promise<string | null>;
}
