"use client";

import {
  Calendar,
  Clipboard,
  ClipboardList,
  FileClock,
  FileText,
  Layers,
  Layers2,
  Loader2,
  Mail,
  Search,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  GlobalSearchModule,
  GlobalSearchResponse,
  GlobalSearchResultItem,
} from "@/types/commonTypes";
import { forwardRef, useEffect, useState } from "react";

import type { LucideIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { globalSearch } from "@/services/commonService";
interface FloatingBoxDimensions {
  inputTop: number;
  inputLeft: number;
  inputHeight: number;
  width: number;
}
export interface ModuleMeta {
  label: string;
  icon: LucideIcon;
  badgeClass: string;
  route: string;
  getDetailRoute?: (item: GlobalSearchResultItem) => string | null;
}
interface GlobalSearchPanelProps {
  floatingBox: FloatingBoxDimensions;
  searchQuery: string;
  onResultNavigate: (item: GlobalSearchResultItem) => void;
}

const GlobalSearchPanel = forwardRef<HTMLDivElement, GlobalSearchPanelProps>(
  function GlobalSearchPanelInner(
    { floatingBox, searchQuery, onResultNavigate },
    ref
  ) {
    const [selectedModule, setSelectedModule] =
      useState<GlobalSearchModule>("all");
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState<string | null>(null);
    const [searchData, setSearchData] =
      useState<GlobalSearchResponse | null>(null);
    const [showModuleFilters, setShowModuleFilters] = useState(false);

    const handleHeaderToggle = () => {
      setShowModuleFilters((prev) => !prev);
    };

    const handleModuleClick = (module: GlobalSearchModule) => {
      setSelectedModule(module);
    };

    useEffect(() => {
      const trimmedQuery = searchQuery.trim();

      if (trimmedQuery.length < 2) {
        setSearchData(null);
        setSearchError(null);
        setSearchLoading(false);
        return;
      }

      setSearchLoading(true);
      setSearchError(null);
      let isCurrent = true;

      const handler = setTimeout(async () => {
        try {
          const response = await globalSearch({
            query: trimmedQuery,
            module: selectedModule === "all" ? undefined : selectedModule,
            limit: 10,
          });
          if (!isCurrent) return;
          setSearchData(response);
        } catch (error: unknown) {
          if (!isCurrent) return;
          const message =
            error instanceof Error
              ? error.message
              : "Failed to fetch search results. Try again.";
          setSearchError(message);
        } finally {
          if (isCurrent) setSearchLoading(false);
        }
      }, 300);

      return () => {
        isCurrent = false;
        clearTimeout(handler);
      };
    }, [searchQuery, selectedModule]);

    return (
      <div
        ref={ref}
        className="fixed z-[10000] h-[440px] rounded-[32px] border border-slate-100 bg-white shadow-2xl overflow-hidden"
        style={{
          top: floatingBox.inputTop + floatingBox.inputHeight + 12,
          left: floatingBox.inputLeft,
          width: floatingBox.width,
        }}
      >
        <div className="flex flex-col h-full p-4 space-y-4">

          {/* Header */}
          <button
            type="button"
            onClick={handleHeaderToggle}
            className="flex items-center justify-between rounded-2xl border border-transparent px-2 py-0.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:border-slate-200 dark:hover:bg-slate-800 focus:outline-none focus-visible:border-orange-200"
          >
            <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-400">
              <span className="text-slate-400">Type:</span>
              <span className="text-slate-600">
                {moduleMeta[selectedModule]?.label}
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              {showModuleFilters ? "Hide" : "Filter by records type"}
            </span>
          </button>

          {/* Module filter buttons */}
          {showModuleFilters && (
            <div className="flex flex-wrap gap-2">
              {moduleOptions.map((module) => (
                <button
                  key={module}
                  onClick={() => handleModuleClick(module)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    selectedModule === module
                      ? "border-orange-400 bg-orange-100 text-orange-600"
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800"
                  )}
                >
                  {moduleMeta[module]?.label || module}
                </button>
              ))}
            </div>
          )}

          {/* Results */}
          <ScrollArea className="flex-1 pr-1">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Results</p>

              {/* Loader */}
              {searchLoading && (
                <div className="flex items-center justify-center py-8 text-slate-500 text-sm">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching records...
                </div>
              )}

              {/* Error */}
              {!searchLoading && searchError && (
                <div className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                  {searchError}
                </div>
              )}

              {/* No results */}
              {!searchLoading &&
                !searchError &&
                (!searchData?.items?.length ? (
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
                    {searchQuery.trim().length < 2
                      ? "Start typing to search across all records."
                      : "No records found for this query."}
                  </div>
                ) : (
                  searchData.items.map((item) => {
                    const moduleKey = (item.module in moduleMeta
                      ? item.module
                      : "all") as GlobalSearchModule;

                    const ModuleIcon = moduleMeta[moduleKey].icon;

                    return (
                      <button
                        key={`${item.module}-${item.id}`}
                        onClick={() => onResultNavigate(item)}
                        className="w-full rounded-xl border border-slate-100 bg-white px-3 py-2 text-left transition hover:bg-slate-100 hover:border-slate-200 dark:hover:bg-slate-800 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md bg-blue-50 text-[#433DD6]">
                            <ModuleIcon className="h-5 w-5" />
                          </div>

                          <div className="flex-1 space-y-0.5">
                            <p className="font-semibold text-sm text-slate-900 leading-tight">
                              {item.title || item.name || "Untitled"}
                            </p>
                            <p className="text-[11px] tracking-wide text-slate-400">
                              {moduleMeta[moduleKey].label}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })
                ))}
            </div>
          </ScrollArea>
        </div>
      </div>
    );
  }
);

// Helper function to build detail routes
const buildDetailRoute =
  (basePath: string) => (item: GlobalSearchResultItem) => {
    if (item?.id === null || item?.id === undefined || item.id === "") {
      return null;
    }
    return `${basePath}/${item.id}`;
  };

// Module metadata configuration
export const moduleMeta: Record<GlobalSearchModule, ModuleMeta> = {
  all: {
    label: "All",
    icon: Search,
    badgeClass: "bg-slate-100 text-slate-600",
    route: "/admin/dashboard",
  },
  leads: {
    label: "Lead",
    icon: UserPlus,
    badgeClass: "bg-purple-100 text-purple-700",
    route: "/admin/leads",
    getDetailRoute: buildDetailRoute("/admin/leads"),
  },
  customers: {
    label: "Customer",
    icon: User,
    badgeClass: "bg-blue-100 text-blue-700",
    route: "/admin/customers",
    getDetailRoute: buildDetailRoute("/admin/customers"),
  },
  projects: {
    label: "Project",
    icon: Layers,
    badgeClass: "bg-amber-100 text-amber-700",
    route: "/admin/project",
    getDetailRoute: buildDetailRoute("/admin/project"),
  },
  tasks: {
    label: "Task",
    icon: ClipboardList,
    badgeClass: "bg-teal-100 text-teal-700",
    route: "/admin/tasks",
    getDetailRoute: buildDetailRoute("/admin/tasks"),
  },
  invoices: {
    label: "Invoice",
    icon: FileText,
    badgeClass: "bg-emerald-100 text-emerald-700",
    route: "/admin/invoices",
    getDetailRoute: buildDetailRoute("/admin/invoices"),
  },
  quotes: {
    label: "Quote",
    icon: FileClock,
    badgeClass: "bg-orange-100 text-orange-700",
    route: "/admin/quotes",
    getDetailRoute: buildDetailRoute("/admin/quotes"),
  },
  visits: {
    label: "Visit",
    icon: Calendar,
    badgeClass: "bg-cyan-100 text-cyan-700",
    route: "/admin/site-visits",
    getDetailRoute: buildDetailRoute("/admin/site-visits"),
  },
  milestones: {
    label: "Milestone",
    icon: Layers2,
    badgeClass: "bg-rose-100 text-rose-700",
    route: "/admin/project",
  },
  users: {
    label: "User",
    icon: Users,
    badgeClass: "bg-slate-100 text-slate-600",
    route: "/admin/users",
  },
  internal_tasks: {
    label: "Internal Task",
    icon: Clipboard,
    badgeClass: "bg-indigo-100 text-indigo-700",
    route: "/admin/internal-tasks",
    getDetailRoute: buildDetailRoute("/admin/internal-tasks"),
  },
  feedback: {
    label: "Feedback",
    icon: Mail,
    badgeClass: "bg-pink-100 text-pink-700",
    route: "/admin/feedback",
  },
};

// Module options for filtering
export const moduleOptions: GlobalSearchModule[] = [
  "all",
  "leads",
  "customers",
  "projects",
  "tasks",
  "visits",
  "quotes",
  "invoices",
  "feedback",
  "internal_tasks",
];

export default GlobalSearchPanel;
