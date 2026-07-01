'use client';

import { useAuth } from '@/contexts/AuthContext';
import { usePermissionsSync } from '@/hooks/usePermissionsSync';

export function PermissionsSyncClient() {
  const { user } = useAuth();

  usePermissionsSync({
    tenantId: user?.tenantId ?? null,
    userId: user?.id ?? null,
  });

  return null;
}
