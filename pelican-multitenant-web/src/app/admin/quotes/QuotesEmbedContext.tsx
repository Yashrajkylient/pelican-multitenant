"use client";

import { createContext, useContext } from "react";

export interface QuotesEmbedContextValue {
  customerId?: string | number | null;
  hideHeader?: boolean;
}

const QuotesEmbedContext = createContext<QuotesEmbedContextValue | null>(null);

export function QuotesEmbedProvider({
  value,
  children,
}: {
  value: QuotesEmbedContextValue;
  children: React.ReactNode;
}) {
  return <QuotesEmbedContext.Provider value={value}>{children}</QuotesEmbedContext.Provider>;
}

export function useQuotesEmbedContext() {
  return useContext(QuotesEmbedContext);
}
