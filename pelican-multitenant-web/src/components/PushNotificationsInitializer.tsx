'use client';

import { usePushNotifications } from '@/hooks/usePushNotifications';

/**
 * Client component that initializes push notifications
 * This component wraps the usePushNotifications hook
 */
export function PushNotificationsInitializer() {
  usePushNotifications();

  return null;
}
