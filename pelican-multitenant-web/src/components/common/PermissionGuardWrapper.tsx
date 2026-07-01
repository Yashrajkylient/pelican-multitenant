"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/hooks/usePermissions";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import { useAuth } from "@/contexts/AuthContext";

interface PermissionGuardWrapperProps {
  module: string;
  action: string | string[];
  mode?: "all" | "any";
  children: React.ReactNode;
  skipGuard?: boolean;
  skipPermissionCheck?: boolean;
  requireTenantAdmin?: boolean;
}

export function PermissionGuardWrapper({
  module,
  action,
  mode = "all",
  children,
  skipGuard = false,
  skipPermissionCheck = false,
  requireTenantAdmin = false,
}: PermissionGuardWrapperProps) {
  const router = useRouter();
  const { can, canAny, status } = usePermissions();
  const { user } = useAuth();
  const hasCheckedInitialPermission = useRef(false);
  const isRedirecting = useRef(false);
  const hasPermission = skipPermissionCheck ? true : checkPermission(can, module, action, mode);
  const isTenantAdmin =
    user?.role?.toLowerCase() === "admin" || user?.roleName?.toLowerCase() === "admin";
  const roleAllowed = requireTenantAdmin ? isTenantAdmin : true;

  useEffect(() => {
    if (skipGuard || status !== "unauthenticated") return;
    if (isRedirecting.current) return;
    isRedirecting.current = true;
    router.replace("/login");
  }, [router, skipGuard, status]);

  const handlePermissionDenied = useCallback(() => {
    if (isRedirecting.current) return;

    isRedirecting.current = true;

    const hasDashboardAccess = canAny([
      { module: "leads", action: "view" },
      { module: "customers", action: "view" },
      { module: "projects", action: "view" },
      { module: "quotes", action: "view" },
      { module: "invoices", action: "view" },
      { module: "tasks", action: "view" },
      { module: "visits", action: "view" },
      { module: "diary", action: "view" },
      { module: "internal_tasks", action: "view" },
    ]);

    const redirectPath = hasDashboardAccess ? "/admin/dashboard" : "/admin/unauthorized";
    router.replace(redirectPath);
  }, [canAny, router]);

  useEffect(() => {
    if (skipGuard || status === "loading" || hasCheckedInitialPermission.current) return;

    hasCheckedInitialPermission.current = true;

    if (status === "authenticated" && (!hasPermission || !roleAllowed)) {
      handlePermissionDenied();
    }
  }, [status, hasPermission, roleAllowed, action, module, skipGuard, handlePermissionDenied]);

  useEffect(() => {
    if (skipGuard || status !== "authenticated" || !hasCheckedInitialPermission.current) return;

    if ((!hasPermission || !roleAllowed) && !isRedirecting.current) {
      handlePermissionDenied();
    }
  }, [hasPermission, roleAllowed, status, skipGuard, handlePermissionDenied]);

  useEffect(() => {
    if (skipGuard || status !== "authenticated") return;

    const handlePermissionsUpdated = () => {
      setTimeout(() => {
        const stillHasPermission = skipPermissionCheck
          ? true
          : checkPermission(can, module, action, mode);
        if (!stillHasPermission || !roleAllowed) {
          handlePermissionDenied();
        }
      }, 500);
    };

    window.addEventListener("permissions:updated", handlePermissionsUpdated);
    return () => window.removeEventListener("permissions:updated", handlePermissionsUpdated);
  }, [
    status,
    can,
    module,
    action,
    mode,
    skipGuard,
    skipPermissionCheck,
    roleAllowed,
    handlePermissionDenied,
  ]);

  if (skipGuard) {
    return <>{children}</>;
  }

  if (status === "loading") {
    return <FullScreenLoader isLoading={true} />;
  }

  if (status === "unauthenticated") {
    return <FullScreenLoader isLoading={true} />;
  }

  if (!hasPermission || !roleAllowed || isRedirecting.current) {
    return <FullScreenLoader isLoading={true} />;
  }

  return <>{children}</>;
}

function checkPermission(
  can: (module: string, action: string) => boolean,
  module: string,
  action: string | string[],
  mode: "all" | "any"
): boolean {
  if (typeof action === "string") {
    return can(module, action);
  }

  if (mode === "any") {
    return action.some(act => can(module, act));
  }

  return action.every(act => can(module, act));
}

export default PermissionGuardWrapper;
