importScripts(
  "https://www.gstatic.com/firebasejs/9.22.2/firebase-app-compat.js",
);
importScripts(
  "https://www.gstatic.com/firebasejs/9.22.2/firebase-messaging-compat.js",
);

const firebaseConfig =
  // Prefer a config injected by your deployment pipeline
  self.FIREBASE_CONFIG ||
  // Fallback to an empty object so initialization fails safely in development
  {};

try {
  firebase.initializeApp(firebaseConfig);
} catch (error) {}

const messaging = firebase.messaging();

/**
 * Handle background messages (when app is not in foreground)
 */
messaging.onBackgroundMessage((payload) => {
  try {
    // Extract notification data - handle different payload structures
    const title =
      payload.notification?.title ||
      payload.data?.title ||
      "Pelican Notification";

    const body =
      payload.notification?.body ||
      payload.data?.body ||
      "You have a new notification";

    const icon =
      payload.notification?.icon ||
      payload.data?.icon ||
      "/Logo/pelican-logo.png";

    const badge =
      payload.notification?.badge ||
      payload.data?.badge ||
      "/Logo/pelican-logo.png";

    const notificationOptions = {
      body: body,
      icon: icon,
      badge: badge,
      tag: "pelican-notification",
      requireInteraction: false,
      data: payload.data || {},
      actions: [
        {
          action: "open",
          title: "Open",
        },
        {
          action: "close",
          title: "Close",
        },
      ],
    };

    // Show browser notification
    self.registration
      .showNotification(title, notificationOptions)
      .catch((error) => {});

    // Notify all open clients about the message
    self.clients.matchAll({ type: "window" }).then((clients) => {
      clients.forEach((client) => {
        client.postMessage({
          type: "NOTIFICATION_RECEIVED",
          title: title,
          body: body,
          payload: payload,
        });
      });
    });
  } catch (error) {}
});

/**
 * Map module_type to detail page route
 */
function getDetailPageRoute(moduleType, moduleId, data) {
  const routes = {
    project: `/admin/project/${data?.project_id || moduleId}`,
    task: `/admin/tasks/${data?.task_id || moduleId}`,
    invoice: `/admin/invoices/${data?.invoice_id || moduleId}`,
    report: `/admin/reports/${data?.report_id || moduleId}`,
    chat: `/admin/internal-communication/${data?.chat_id || moduleId}`,
  };

  const route = routes[moduleType];
  return route || "/admin/notifications"; // fallback to notifications page
}

/**
 * Handle notification clicks
 */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const notificationData = event.notification.data || {};
  const moduleType = notificationData.module_type || notificationData.type;

  // Determine the redirect URL based on module_type
  const redirectUrl = getDetailPageRoute(
    moduleType,
    notificationData.id,
    notificationData,
  );
  // Notify all clients about the click
  self.clients.matchAll({ type: "window" }).then((clients) => {
    clients.forEach((client) => {
      client.postMessage({
        type: "NOTIFICATION_CLICKED",
        data: notificationData,
        redirectUrl: redirectUrl,
      });
    });
  });

  // Focus existing window or open/navigate to the detail page
  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clientList) => {
        // Check if there's already a window/tab open
        for (let i = 0; i < clientList.length; i++) {
          const client = clientList[i];
          if ("focus" in client) {
            client.focus();
            return;
          }
        }

        // If not, open a new window with the detail page
        if (clients.openWindow) {
          return clients.openWindow(redirectUrl);
        }
      }),
  );
});

/**
 * Handle notification close
 */
self.addEventListener("notificationclose", (event) => {});

/**
 * Handle push events directly (fallback)
 */
self.addEventListener("push", (event) => {
  if (event.data) {
    try {
      const payload = event.data.json();
    } catch {
      event.data.text();
    }
  }
});
