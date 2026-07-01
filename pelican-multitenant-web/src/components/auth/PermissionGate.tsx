"use client";

import type { ReactNode } from "react";

import type { PermissionRequirement } from "@/lib/permissions";
import { usePermissions } from "@/hooks/usePermissions";

type PermissionGateProps = {
  requirements: PermissionRequirement | PermissionRequirement[];
  mode?: "all" | "any";
  loadingFallback?: ReactNode;
  fallback?: ReactNode;
  children: ReactNode;
};

export const PermissionGate = ({
  requirements,
  mode = "all",
  loadingFallback = null,
  fallback = null,
  children,
}: PermissionGateProps) => {
  const { status, canAll, canAny } = usePermissions();
  const list = Array.isArray(requirements) ? requirements : [requirements];

  if (status === "loading") {
    return <>{loadingFallback}</>;
  }

  const isAllowed = mode === "any" ? canAny(list) : canAll(list);

  if (!isAllowed) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
};

export default PermissionGate;


