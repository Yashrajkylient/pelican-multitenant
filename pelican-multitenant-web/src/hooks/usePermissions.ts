"use client";

import { useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";

import {
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  type PermissionMatrix,
  type PermissionRequirement,
} from "@/lib/permissions";
import {
  MODULE_PERMISSIONS,
  type ModulePermissionKey,
  type ModulePermissionState,
} from "@/config/modulePermissions";

type RequirementInput = PermissionRequirement | PermissionRequirement[];

const normalizeRequirements = (input: RequirementInput) => (Array.isArray(input) ? input : [input]);

export const usePermissions = () => {
  const { data, status } = useSession();

  const matrix = useMemo<PermissionMatrix | undefined>(
    () => data?.user.permissions,
    [data?.user.permissions]
  );

  const can = useCallback(
    (moduleName: string, action: string) => hasPermission(matrix, { module: moduleName, action }),
    [matrix]
  );

  const canAll = useCallback(
    (requirements: RequirementInput) =>
      hasAllPermissions(matrix, normalizeRequirements(requirements)),
    [matrix]
  );

  const canAny = useCallback(
    (requirements: RequirementInput) =>
      hasAnyPermission(matrix, normalizeRequirements(requirements)),
    [matrix]
  );

  return {
    permissions: matrix,
    can,
    canAll,
    canAny,
    status,
  };
};

export const useModulePermissions = <M extends ModulePermissionKey>(
  moduleKey: M,
  overrides?: Partial<(typeof MODULE_PERMISSIONS)[M]>
) => {
  const { can } = usePermissions();

  return useMemo<ModulePermissionState<M>>(() => {
    const config = overrides ?? MODULE_PERMISSIONS[moduleKey];

    return Object.entries(config).reduce((acc, [label, action]) => {
      acc[label as keyof typeof acc] = can(moduleKey, action as string);
      return acc;
    }, {} as ModulePermissionState<M>);
  }, [can, moduleKey, overrides]);
};
