"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const LOGOUT_STORAGE_KEY = "pelican-logout";

/**
 * Listens for logout in another tab. When one tab logs out it sets localStorage;
 * this tab receives the storage event and redirects to login without loader or full-page refresh.
 */
export default function MultiTabLogoutSyncClient() {
  const router = useRouter();

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOGOUT_STORAGE_KEY) {
        router.replace("/login");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [router]);

  return null;
}

export { LOGOUT_STORAGE_KEY };
