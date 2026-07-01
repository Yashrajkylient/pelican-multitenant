"use client";

import { createContext, useContext } from "react";

export type DashboardEmbedOptions = {
  hideHeader?: boolean;
  hideDelete?: boolean;
  hideCheckbox?: boolean;
  eventDate?: Date | null;
  onAddButtonClick?: (handler: () => void) => void;
};

const DashboardEmbedContext = createContext<DashboardEmbedOptions | null>(null);

export function DashboardEmbedProvider({
  value,
  children,
}: {
  value: DashboardEmbedOptions;
  children: React.ReactNode;
}) {
  return <DashboardEmbedContext.Provider value={value}>{children}</DashboardEmbedContext.Provider>;
}

export function useDashboardEmbedOptions(): DashboardEmbedOptions | null {
  return useContext(DashboardEmbedContext);
}
