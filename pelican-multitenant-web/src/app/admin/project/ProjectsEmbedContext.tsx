"use client";

import { createContext, useContext } from "react";

export interface ProjectsEmbedContextValue {
  customerId?: string | number | null;
  hideHeader?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
}

const ProjectsEmbedContext = createContext<ProjectsEmbedContextValue | null>(null);

export function ProjectsEmbedProvider({
  value,
  children,
}: {
  value: ProjectsEmbedContextValue;
  children: React.ReactNode;
}) {
  return <ProjectsEmbedContext.Provider value={value}>{children}</ProjectsEmbedContext.Provider>;
}

export function useProjectsEmbedContext() {
  return useContext(ProjectsEmbedContext);
}
