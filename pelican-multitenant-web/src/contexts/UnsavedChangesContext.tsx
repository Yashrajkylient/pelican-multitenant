"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

type NavigationHandler = (url: string) => void;

interface UnsavedChangesContextValue {
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (value: boolean) => void;
  requestNavigation: (url: string) => void;
  registerNavigationHandler: (handler: NavigationHandler | null) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: React.ReactNode }) {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const handlerRef = useRef<NavigationHandler | null>(null);

  const registerNavigationHandler = useCallback((handler: NavigationHandler | null) => {
    handlerRef.current = handler;
  }, []);

  const requestNavigation = useCallback((url: string) => {
    if (handlerRef.current) {
      handlerRef.current(url);
    }
  }, []);

  return (
    <UnsavedChangesContext.Provider
      value={{
        hasUnsavedChanges,
        setHasUnsavedChanges,
        requestNavigation,
        registerNavigationHandler,
      }}
    >
      {children}
    </UnsavedChangesContext.Provider>
  );
}

export function useUnsavedChanges() {
  const ctx = useContext(UnsavedChangesContext);
  return ctx;
}
