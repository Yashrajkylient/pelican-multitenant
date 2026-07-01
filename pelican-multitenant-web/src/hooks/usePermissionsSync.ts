"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot, updateDoc, Unsubscribe, Timestamp } from "firebase/firestore";
import { useSession } from "next-auth/react";
import { getFirestoreDB, getNotificationCollectionName } from "@/lib/firebaseClient";
import { useToast } from "@/hooks/use-toast";
import { debouncedSessionUpdate } from "@/lib/sessionUpdateDebounce";

interface UsePermissionsSyncParams {
  tenantId?: number | null;
  userId?: number | null;
}

const DEBOUNCE_DELAY = 3000;
const REFRESH_DEBOUNCE = 500;
const RESET_DELAY = 2000;
const EVENT_DELAY = 500;

export function usePermissionsSync({ tenantId, userId }: UsePermissionsSyncParams) {
  const { update } = useSession();
  const { toast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const isProcessingRef = useRef(false);
  const previousFlagRef = useRef<boolean | undefined>(undefined);
  const lastProcessedTimestampRef = useRef(0);
  const refreshDebounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!tenantId || !userId) return;

    let unsubscribe: Unsubscribe | null = null;

    const setupListener = async () => {
      try {
        const firestore = getFirestoreDB();
        const collectionName = getNotificationCollectionName();
        const docId = `${tenantId}_${userId}`;
        const docRef = doc(firestore, collectionName, docId);

        unsubscribe = onSnapshot(
          docRef,
          async snapshot => {
            if (!snapshot.exists()) return;

            const data = snapshot.data();
            const permissionsChanged = data?.permissionsChanged;
            const shouldSync = permissionsChanged === true;
            const now = Date.now();
            const timeSinceLastProcess = now - lastProcessedTimestampRef.current;

            if (
              shouldSync &&
              !isProcessingRef.current &&
              previousFlagRef.current !== true &&
              timeSinceLastProcess >= DEBOUNCE_DELAY
            ) {
              isProcessingRef.current = true;
              setSyncing(true);
              lastProcessedTimestampRef.current = now;

              (async () => {
                try {
                  await updateDoc(docRef, {
                    permissionsChanged: false,
                    updatedAt: Timestamp.now(),
                  });

                  window.dispatchEvent?.(new CustomEvent("permissions:sync-starting"));

                  if (update) {
                    await debouncedSessionUpdate(update, { refreshUser: true });
                  }

                  window.dispatchEvent?.(new CustomEvent("permissions:updated"));
                  setTimeout(() => {
                    window.dispatchEvent?.(new CustomEvent("permissions:sync-completed"));
                  }, EVENT_DELAY);

                  toast({
                    title: "Permissions Updated",
                    description: "Your access permissions have been updated.",
                    duration: 3000,
                  });
                } catch {
                  toast({
                    title: "Update Error",
                    description:
                      "An error occurred while updating your access. Please refresh the page.",
                    variant: "destructive",
                  });
                  window.dispatchEvent?.(new CustomEvent("permissions:sync-completed"));
                } finally {
                  setSyncing(false);
                  setTimeout(() => {
                    isProcessingRef.current = false;
                  }, RESET_DELAY);
                }
              })();
            }

            if (
              previousFlagRef.current === true &&
              permissionsChanged === false &&
              !isProcessingRef.current &&
              timeSinceLastProcess >= DEBOUNCE_DELAY
            ) {
              if (refreshDebounceTimeoutRef.current) {
                clearTimeout(refreshDebounceTimeoutRef.current);
              }

              refreshDebounceTimeoutRef.current = setTimeout(() => {
                window.dispatchEvent?.(new CustomEvent("permissions:sync-starting"));
                lastProcessedTimestampRef.current = Date.now();

                if (update) {
                  debouncedSessionUpdate(update, { refreshUser: true })
                    .then(() => {
                      setTimeout(() => {
                        window.dispatchEvent?.(new CustomEvent("permissions:sync-completed"));
                      }, EVENT_DELAY);
                    })
                    .catch(() => {
                      window.dispatchEvent?.(new CustomEvent("permissions:sync-completed"));
                    });
                }
              }, REFRESH_DEBOUNCE);
            }

            previousFlagRef.current = shouldSync;
          },
          _err => {}
        );
      } catch (error) {}
    };

    setupListener();

    return () => {
      if (refreshDebounceTimeoutRef.current) {
        clearTimeout(refreshDebounceTimeoutRef.current);
      }
      if (unsubscribe) {
        unsubscribe();
      }
      isProcessingRef.current = false;
    };
  }, [tenantId, userId, update, toast]);

  return { syncing };
}
