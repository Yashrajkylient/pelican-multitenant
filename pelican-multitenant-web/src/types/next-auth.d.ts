import type { DefaultSession, DefaultUser } from "next-auth";
import type { PermissionMatrix } from "@/lib/permissions";

// Extend User type
declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      role: string;
      token?: string;
      onboarding_status?: string;
      tenantId?: number;
      signedup_via?: string;
      has_password?: boolean;
      profile_picture_url?: string;
      roleName?: string;
      preferences?: {
        currency_symbol?: string;
        date_format?: string;
      };
      permissions?: PermissionMatrix;
      isNewUser?: boolean; // Flag to indicate if the user is new (for social login)
      socialLoginData?: {
        email: string;
        id: string | number;
        name?: string;
      }; // Temporary storage for social login data
      authError?: string; // Temporary storage for authentication errors
    } & DefaultSession["user"];
    refreshUser?: boolean; // Flag for triggering refresh from /auth/me
  }
  interface User extends DefaultUser {
    id: number;
    role: string;
    token?: string;
    name?: string | null;
    email?: string | null;
    refreshToken?: string;
    onboarding_status?: string;
    tenantId?: number;
    signedup_via?: string;
    has_password?: boolean;
    profile_picture_url?: string;
    roleName?: string;
    preferences?: {
      currency_symbol?: string;
      date_format?: string;
    };
    permissions?: PermissionMatrix;
    isNewUser?: boolean;
    socialLoginData?: {
      email: string;
      id: string | number;
      name?: string;
    };
    authError?: string | undefined;
  }
  interface JWT {
    id: number;
    role: string;
    token?: string;
    refreshToken?: string;
    onboarding_status?: string;
    tenantId?: number;
    signedup_via?: string;
    has_password?: boolean;
    profile_picture_url?: string;
    role_name?: string;
    permissions?: PermissionMatrix;
    preferences?: {
      currency_symbol?: string;
      date_format?: string;
    };
    isNewUser?: boolean;
    socialLoginData?: {
      email: string;
      id: string | number;
      name?: string;
    };
    authError?: string;
  }
}
