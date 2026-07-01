"use client";

import { useEffect, useState } from "react";
import { doc, getDoc, onSnapshot, Unsubscribe } from "firebase/firestore";
import { getFirestoreDB, getNotificationCollectionName } from "@/lib/firebaseClient";

interface UseUnreadCountParams {
  tenantId?: number | null;
  userId?: number | null;
}

interface UseUnreadCountReturn {
  unreadCount: number | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Hook to fetch and subscribe to unread notification count from Firestore
 *
 * @param tenantId - The tenant ID (provided after login via useAuth or from context)
 * @param userId - The user ID (provided after login via useAuth)
 * @returns { unreadCount, loading, error }
 *
 * Behavior:
 * - Waits until both tenantId and userId are available before subscribing
 * - Fetches once using getDoc, then opens a real-time listener via onSnapshot
 * - Falls back to 0 on missing doc or error
 * - Cleans up listener on unmount or when userId/tenantId changes
 * - Handles permission errors gracefully (logs and returns 0)
 */
export function useUnreadCount({ tenantId, userId }: UseUnreadCountParams): UseUnreadCountReturn {
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Do not subscribe if user or tenant not yet available
    if (!tenantId || !userId) {
      setUnreadCount(0);
      setLoading(false);
      return;
    }

    let unsubscribe: Unsubscribe | null = null;

    const subscribeToCounter = async () => {
      try {
        setLoading(true);
        setError(null);

        const firestore = getFirestoreDB();
        const collectionName = getNotificationCollectionName();
        const docId = `${tenantId}_${userId}`;
        const docRef = doc(firestore, collectionName, docId);

        // Fetch once to get initial value
        try {
          const snapshot = await getDoc(docRef);
          if (snapshot.exists()) {
            const data = snapshot.data();
            setUnreadCount(data?.unreadCount ?? 0);
          } else {
            setUnreadCount(0);
          }
        } catch (error) {
          setUnreadCount(0);
        }

        // Set up real-time listener
        unsubscribe = onSnapshot(
          docRef,
          snapshot => {
            if (snapshot.exists()) {
              const data = snapshot.data();
              setUnreadCount(data?.unreadCount ?? 0);
            } else {
              setUnreadCount(0);
            }
            setLoading(false);
          },
          err => {
            setError(err as Error);
            setUnreadCount(0); // Fallback on error
            setLoading(false);
          }
        );
      } catch (error) {
        setError(error as Error);
        setUnreadCount(0);
        setLoading(false);
      }
    };

    subscribeToCounter();

    // Cleanup: unsubscribe on unmount or when dependencies change
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [tenantId, userId]);

  return { unreadCount, loading, error };
}
