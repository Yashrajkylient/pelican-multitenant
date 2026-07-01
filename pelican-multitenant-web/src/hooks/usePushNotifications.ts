"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { sanitizeUrl } from "@/lib/utils";
import {
  requestNotificationPermission,
  setupForegroundMessageListener,
} from "@/lib/firebaseMessaging";
import { getOrCreateDeviceId } from "@/lib/deviceIdGenerator";
import { registerDevice } from "@/services/deviceRegistrationService";

/**
 * Hook to manage push notification setup and FCM token registration
 * Automatically handles:
 * - Requesting notification permission
 * - Getting FCM token
 * - Registering device with backend
 * - Setting up foreground message listener
 */
export function usePushNotifications() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      return;
    }

    const initializePushNotifications = async () => {
      try {
        // Register service worker
        if ("serviceWorker" in navigator) {
          try {
            const _registration = await navigator.serviceWorker.register(
              "/firebase-messaging-sw.js",
              { scope: "/" }
            );
            // Wait for service worker to be ready
            await navigator.serviceWorker.ready;
          } catch (error) {
            return;
          }
        } else {
          return;
        }

        // Request notification permission and get FCM token
        const fcmToken = await requestNotificationPermission();

        if (!fcmToken) {
          //   toast({
          //     title: "Notification Setup Failed",
          //     description: "Unable to enable push notifications. Please check your browser settings.",
          //     variant: "destructive",
          //   });
          return;
        }

        // Verify notification permission is granted
        if (Notification.permission !== "granted") {
          return;
        }

        // Get or generate device ID
        const _deviceId = getOrCreateDeviceId();

        // Register device with backend
        const success = await registerDevice(fcmToken);

        if (success) {
          //   toast({
          //     title: "Push Notifications Enabled",
          //     description: "You will now receive notifications",
          //   });
        }

        // Set up foreground message listener
        const unsubscribe = setupForegroundMessageListener(_payload => {
          // Show toast for foreground messages
          //   toast({
          //     title: payload.notification?.title || 'Notification',
          //     description: payload.notification?.body || 'You have a new message',
          //   });

          // Dispatch event to refresh notifications in all listeners
          if (window.dispatchEvent) {
            window.dispatchEvent(new Event("notification:received"));
          }
        });

        // Listen for messages from Service Worker
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.addEventListener("message", event => {
            // Only accept same-origin messages.
            if (
              typeof event.origin === "string" &&
              event.origin &&
              event.origin !== window.location.origin
            ) {
              return;
            }

            if (event.data.type === "NOTIFICATION_RECEIVED") {
              // Show native notification when app is in background
              new Notification(event.data.title || "Notification", {
                body: event.data.body || "You have a new message",
                icon: "/Logo/pelican-logo.png",
                badge: "/Logo/pelican-logo.png",
              });

              // Dispatch event to refresh notifications in all listeners
              if (window.dispatchEvent) {
                window.dispatchEvent(new Event("notification:received"));
              }
            } else if (event.data.type === "NOTIFICATION_CLICKED") {
              // Navigate to the detail page based on module_type
              const rawUrl = event.data?.redirectUrl;
              const safeUrl = typeof rawUrl === "string" && rawUrl.startsWith("/") ? rawUrl : null;
              if (safeUrl) {
                router.push(safeUrl);
                return;
              }

              // Backwards-compatible: if some code sends full URLs, allow only https/http and drop unsafe.
              const safeExternal = sanitizeUrl(rawUrl, "#");
              if (safeExternal && safeExternal !== "#") {
                // Next.js router.push can handle absolute URLs, but we only allow safe http(s) here.
                router.push(safeExternal);
              }
            }
          });
        }

        return () => {
          unsubscribe();
        };
      } catch (error) {}
    };

    initializePushNotifications();
  }, [user, toast, router]);
}
