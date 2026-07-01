"use client";

import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, Database, Filter, Lock } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { MODULE_PERMISSIONS } from "@/config/modulePermissions";
import { DashboardEmbedProvider } from "@/components/dashboard/DashboardEmbedContext";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import Customers from "@/app/admin/customers/page";
import Leads from "@/app/admin/leads/page";
import Projects from "@/app/admin/project/page";
import SiteVisits from "@/app/admin/site-visits/page";
import Tasks from "@/app/admin/tasks/page";
import Quotes from "@/app/admin/quotes/page";
import InvoicesPage from "@/app/admin/invoices/page";
import InternalTasks from "@/app/admin/internal-tasks/page";

type TableType =
  | "invoice"
  | "quote"
  | "customer"
  | "lead"
  | "project"
  | "site-visit"
  | "task"
  | "internal-task";

export interface RecordsTableRef {
  triggerAdd: (type: string) => void;
}
interface RecordsTableProps {
  eventDate?: Date | null;
}

export const RecordsTable = forwardRef<RecordsTableRef, RecordsTableProps>((props, ref) => {
  const [selectedType, setSelectedType] = useState<TableType | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const { eventDate } = props;
  const router = useRouter();
  const addButtonRefs = {
    customer: useRef<(() => void) | null>(null),
    lead: useRef<(() => void) | null>(null),
    project: useRef<(() => void) | null>(null),
    "site-visit": useRef<(() => void) | null>(null),
    task: useRef<(() => void) | null>(null),
    "internal-task": useRef<(() => void) | null>(null),
  };

  const { can } = usePermissions();
  const canViewInvoices = can("invoices", MODULE_PERMISSIONS.invoices.canView);
  const canViewQuotes = can("quotes", MODULE_PERMISSIONS.quotes.canView);
  const canViewCustomers = can("customers", MODULE_PERMISSIONS.customers.canView);
  const canViewLeads = can("leads", MODULE_PERMISSIONS.leads.canView);
  const canViewProjects = can("projects", MODULE_PERMISSIONS.projects.canView);
  const canViewVisits = can("visits", MODULE_PERMISSIONS.visits.canView);
  const canViewTasks = can("tasks", MODULE_PERMISSIONS.tasks.canView);
  const canViewInternalTasks = can("internal_tasks", MODULE_PERMISSIONS.internal_tasks.canView);

  const availableTypes: { type: TableType; label: string }[] = [];
  if (canViewInvoices) availableTypes.push({ type: "invoice", label: "Invoices" });
  if (canViewQuotes) availableTypes.push({ type: "quote", label: "Quotes" });
  if (canViewCustomers) availableTypes.push({ type: "customer", label: "Customers" });
  if (canViewLeads) availableTypes.push({ type: "lead", label: "Leads" });
  if (canViewProjects) availableTypes.push({ type: "project", label: "Projects" });
  if (canViewVisits) availableTypes.push({ type: "site-visit", label: "Visits" });
  if (canViewTasks) availableTypes.push({ type: "task", label: "Tasks" });
  if (canViewInternalTasks) availableTypes.push({ type: "internal-task", label: "Internal Tasks" });

  // Set default selected type if none selected or invalid
  if (!selectedType && availableTypes.length > 0) {
    setSelectedType(availableTypes[0].type);
  }

  // If selected type is somehow invalid (permission revoked), reset it
  if (selectedType && !availableTypes.find(t => t.type === selectedType)) {
    if (availableTypes.length > 0) {
      setSelectedType(availableTypes[0].type);
    } else {
      setSelectedType(null);
    }
  }

  const getTableTitle = () => {
    return availableTypes.find(t => t.type === selectedType)?.label || "Records";
  };

  const triggerAdd = (type: string) => {
    // Map type to TableType
    const typeMap: Record<string, TableType> = {
      lead: "lead",
      customer: "customer",
      project: "project",
      visit: "site-visit",
      task: "task",
      quote: "quote",
      invoice: "invoice",
      "internal-task": "internal-task", // just in case
    };

    const tableType = typeMap[type];
    if (!tableType) return;

    // For Quotes and Invoices, navigate to add route
    if (tableType === "quote") {
      router.push("/admin/quotes/add");
      return;
    }
    if (tableType === "invoice") {
      router.push("/admin/invoices/add");
      return;
    }

    // For other types, switch to the entity type first, then trigger add
    setSelectedType(tableType);

    // Wait a bit for the component to render, then trigger add
    setTimeout(() => {
      const buttonRef = addButtonRefs[tableType as keyof typeof addButtonRefs];
      if (buttonRef?.current) {
        buttonRef.current();
      }
    }, 100);
  };

  // Expose triggerAdd method via ref
  useImperativeHandle(ref, () => ({
    triggerAdd,
  }));

  const renderTableContent = () => {
    if (!selectedType) return null;

    const embedValue = {
      hideHeader: true,
      hideDelete: true,
      eventDate: eventDate,
      onAddButtonClick: (handler: () => void) => {
        const ref = addButtonRefs[selectedType as keyof typeof addButtonRefs];
        if (ref) ref.current = handler;
      },
      // Some pages support this; harmless for others
      hideCheckbox: true,
    } as const;

    switch (selectedType) {
      case "customer":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <Customers />
          </DashboardEmbedProvider>
        );
      case "lead":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <Leads />
          </DashboardEmbedProvider>
        );
      case "project":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <Projects />
          </DashboardEmbedProvider>
        );
      case "site-visit":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <SiteVisits />
          </DashboardEmbedProvider>
        );
      case "task":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <Tasks />
          </DashboardEmbedProvider>
        );
      case "quote":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <Quotes />
          </DashboardEmbedProvider>
        );
      case "invoice":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <InvoicesPage />
          </DashboardEmbedProvider>
        );
      case "internal-task":
        return (
          <DashboardEmbedProvider value={embedValue}>
            <InternalTasks />
          </DashboardEmbedProvider>
        );
      default:
        return null;
    }
  };

  const hasNoAccess = availableTypes.length === 0;

  return (
    <Card className={cn("bg-white relative", hasNoAccess && "opacity-60")}>
      {hasNoAccess && (
        <div className="absolute top-2 right-2 z-10">
          <Lock className="h-4 w-4 text-gray-500" />
        </div>
      )}
      <CardHeader className="pb-1">
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Database className="h-5 w-5" />
            Records
          </CardTitle>
          {!hasNoAccess && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setShowFilters(!showFilters)}
              >
                <Filter className="h-4 w-4" />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8">
                    {getTableTitle()}
                    <ChevronDown className="h-4 w-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {availableTypes.map(item => (
                    <DropdownMenuItem key={item.type} onClick={() => setSelectedType(item.type)}>
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </CardHeader>
      <div className="pb-6">
        {hasNoAccess ? (
          <div className="flex items-center justify-center h-[400px] text-gray-500">
            <div className="text-center">
              <Lock className="h-8 w-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm">No access to view records</p>
            </div>
          </div>
        ) : (
          <div
            className={`records-table-container px-4 ${showFilters ? "filters-visible" : "filters-hidden"}`}
            data-hide-header="true"
          >
            {renderTableContent()}
          </div>
        )}
      </div>
    </Card>
  );
});

RecordsTable.displayName = "RecordsTable";
