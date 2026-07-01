"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { UnsavedChangesProvider } from "@/contexts/UnsavedChangesContext";
import FloatingNavbar from "./FloatingNavbar";
import FloatingPageHeader from "./FloatingPageHeader";
import FloatingTopNav from "./FloatingTopNav";

interface FloatingLayoutProps {
  children: React.ReactNode;
}

interface SidebarContextType {
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);

export const useSidebarContext = () => {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebarContext must be used within FloatingLayout");
  }
  return context;
};

const SIDEBAR_COLLAPSED_KEY = "pelican_sidebar_collapsed";

export default function FloatingLayout({ children }: FloatingLayoutProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    setIsCollapsed(saved === "true");
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    sessionStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isCollapsed));
  }, [isCollapsed, hydrated]);

  if (!hydrated) {
    return null;
  }

  return (
    <SidebarContext.Provider value={{ isCollapsed, setIsCollapsed }}>
      <UnsavedChangesProvider>
        <div className="min-h-screen">
          <FloatingNavbar />
          <FloatingTopNav />

          {/* Main Content */}
          <main
            className={`bg-white pr-0 py-4 min-h-screen transition-all duration-300 ${
              isCollapsed ? "pl-20" : "pl-72"
            }`}
          >
            <div className="w-full">
              <div className="min-h-[calc(100vh-2rem)] p-4">
                <FloatingPageHeader />
                {children}
              </div>
            </div>
          </main>
        </div>
      </UnsavedChangesProvider>
    </SidebarContext.Provider>
  );
}
