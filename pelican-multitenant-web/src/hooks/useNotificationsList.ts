"use client";

import { useEffect, useState } from "react";
import { getNotifications } from "@/services/notificationService";

export interface Notification {
  id: number;
  user_id: number;
  tenant_id: number;
  title: string;
  body: string;
  type: string;
  category: string;
  data: Record<string, unknown>;
  image_url: string | null;
  is_read: boolean;
  read_at: string | null;
  priority: string;
  action_url: string | null;
  action_text: string | null;
  expired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationsResponse {
  success: boolean;
  notifications: Notification[];
  total: number;
  limit: number;
  offset: number;
}

export function useNotificationsList(autoFetch: boolean = false) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(autoFetch);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch notifications with limit of 50 to get enough unread ones
      const response = await getNotifications({
        limit: 50,
        offset: 0,
      });

      if (response?.notifications) {
        // Show all notifications (both read and unread)
        setNotifications(response.notifications);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch notifications";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Only fetch on mount if autoFetch is true
    if (autoFetch) {
      fetchNotifications();
    }

    // Listen for push notification events to refresh immediately
    const handleNotificationReceived = () => {
      fetchNotifications();
    };

    // Listen for custom event from push notification hook
    window.addEventListener("notification:received", handleNotificationReceived);

    return () => {
      window.removeEventListener("notification:received", handleNotificationReceived);
    };
  }, [autoFetch]);

  return {
    notifications,
    loading,
    error,
    refetch: fetchNotifications,
  };
}
