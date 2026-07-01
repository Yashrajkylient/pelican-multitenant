import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileClock, FileText, Layers, Lock, UserPlus } from "lucide-react";

import { MODULE_PERMISSIONS } from "@/config/modulePermissions";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "next/navigation";

interface SummaryData {
  quotes: { approved: number; invoiced: number; rejected: number };
  projects: { completed: number; pending: number; cancelled: number };
  leads: { new: number; converted: number };
  invoices: { paid: number; overdue: number };
}
interface SummaryCardsProps {
  data: SummaryData;
  isLoading?: boolean;
}

export function SummaryCards({ data, isLoading = false }: SummaryCardsProps) {
  const router = useRouter();

  const goToFilter = (url: string, key?: string, value?: string, hasPermission?: boolean) => {
    if (!hasPermission) return;
    if (key && value) {
      router.push(`${url}?${key}=${value}`);
    } else {
      router.push(url);
    }
  };

  const { can } = usePermissions();
  const canViewQuotes = can("quotes", MODULE_PERMISSIONS.quotes.canView);
  const canViewProjects = can("projects", MODULE_PERMISSIONS.projects.canView);
  const canViewLeads = can("leads", MODULE_PERMISSIONS.leads.canView);
  const canViewInvoices = can("invoices", MODULE_PERMISSIONS.invoices.canView);

  if (isLoading) {
    return (
      <div className="home-top-section grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="bg-[#F7F9FD] rounded-t-lg py-3 px-2">
            <Skeleton className="h-6 w-28" />
          </CardHeader>
          <CardContent className="space-y-2 px-2 py-2">
            <Skeleton className="h-9 w-full rounded" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-1/2 rounded" />
              <Skeleton className="h-9 w-1/2 rounded" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="bg-[#F7F9FD] rounded-t-lg py-3 px-2">
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent className="space-y-2 px-2 py-2">
            <Skeleton className="h-9 w-full rounded" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-1/2 rounded" />
              <Skeleton className="h-9 w-1/2 rounded" />
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 grid-cols-2 lg:grid-cols-2 md:col-span-2 lg:col-span-2">
          <Card>
            <CardHeader className="bg-[#F7F9FD] rounded-t-lg py-3 px-2">
              <Skeleton className="h-6 w-24" />
            </CardHeader>
            <CardContent className="space-y-2 px-2 py-2">
              <Skeleton className="h-9 w-full rounded" />
              <Skeleton className="h-9 w-full rounded" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="bg-[#F7F9FD] rounded-t-lg py-3 px-2">
              <Skeleton className="h-6 w-28" />
            </CardHeader>
            <CardContent className="space-y-2 px-2 py-2">
              <Skeleton className="h-9 w-full rounded" />
              <Skeleton className="h-9 w-full rounded" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="home-top-section grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Quotes Card */}
      <Card className={cn(!canViewQuotes && "opacity-60 relative")}>
        {!canViewQuotes && (
          <div className="absolute top-2 right-2 z-10">
            <Lock className="h-4 w-4 text-gray-500" />
          </div>
        )}
        <CardHeader
          className={cn("bg-[#F7F9FD] rounded-t-lg py-3 px-2", canViewQuotes && "cursor-pointer")}
          onClick={() => goToFilter("/admin/quotes", undefined, undefined, canViewQuotes)}
        >
          <div className="flex items-center gap-2">
            <FileClock className="h-5 w-5 text-gray-700" />
            <CardTitle className="text-lg font-semibold text-gray-900">Quotes</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-0 px-2 py-2">
          <div
            className={cn(
              "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 mb-1.5 rounded",
              canViewQuotes && "cursor-pointer"
            )}
            onClick={() => goToFilter("/admin/quotes", "status", "approved", canViewQuotes)}
          >
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-700"></div>
              <span className="text-sm text-gray-700">Approved</span>
            </div>
            <span className="text-sm font-semibold text-gray-900">{data.quotes.approved}</span>
          </div>
          <div className="flex gap-2">
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded flex-1",
                canViewQuotes && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/quotes", "status", "invoiced", canViewQuotes)}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <span className="text-sm text-gray-700">Invoiced</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{data.quotes.invoiced}</span>
            </div>
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded flex-1",
                canViewQuotes && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/quotes", "status", "rejected", canViewQuotes)}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-600"></div>
                <span className="text-sm text-gray-700">Rejected</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{data.quotes.rejected}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Projects Card */}
      <Card className={cn(!canViewProjects && "opacity-60 relative")}>
        {!canViewProjects && (
          <div className="absolute top-2 right-2 z-10">
            <Lock className="h-4 w-4 text-gray-500" />
          </div>
        )}
        <CardHeader
          className={cn("bg-[#F7F9FD] rounded-t-lg py-3 px-2", canViewProjects && "cursor-pointer")}
          onClick={() => goToFilter("/admin/project", undefined, undefined, canViewProjects)}
        >
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-gray-700" />
            <CardTitle className="text-lg font-semibold text-gray-900">Projects</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-0 px-2 py-2">
          <div
            className={cn(
              "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 mb-1.5 rounded",
              canViewProjects && "cursor-pointer"
            )}
            onClick={() => goToFilter("/admin/project", "status", "completed", canViewProjects)}
          >
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-700"></div>
              <span className="text-sm text-gray-700">Completed</span>
            </div>
            <span className="text-sm font-semibold text-gray-900">{data.projects.completed}</span>
          </div>
          <div className="flex gap-2">
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded flex-1",
                canViewProjects && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/project", "status", "pending", canViewProjects)}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-blue-800"></div>
                <span className="text-sm text-gray-700">Pending</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{data.projects.pending}</span>
            </div>
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded flex-1",
                canViewProjects && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/project", "status", "cancelled", canViewProjects)}
            >
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-600"></div>
                <span className="text-sm text-gray-700">Cancelled</span>
              </div>
              <span className="text-sm font-semibold text-gray-900">{data.projects.cancelled}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leads & Invoices Container */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-2 md:col-span-2 lg:col-span-2">
        {/* Leads Card */}
        <Card className={cn(!canViewLeads && "opacity-60 relative")}>
          {!canViewLeads && (
            <div className="absolute top-2 right-2 z-10">
              <Lock className="h-4 w-4 text-gray-500" />
            </div>
          )}
          <CardHeader
            className={cn("bg-[#F7F9FD] rounded-t-lg py-3 px-2", canViewLeads && "cursor-pointer")}
            onClick={() => goToFilter("/admin/leads", undefined, undefined, canViewLeads)}
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-gray-700" />
              <CardTitle className="text-lg font-semibold text-gray-900">Leads</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 px-2 py-2">
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 mb-1.5 rounded",
                canViewLeads && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/leads", "status", "new", canViewLeads)}
            >
              <span className="text-sm text-gray-700">New</span>
              <span className="text-sm font-semibold text-gray-900">{data.leads.new}</span>
            </div>
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded",
                canViewLeads && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/leads", "status", "converted", canViewLeads)}
            >
              <span className="text-sm text-gray-700">Converted</span>
              <span className="text-sm font-semibold text-gray-900">{data.leads.converted}</span>
            </div>
          </CardContent>
        </Card>

        {/* Invoices Card */}
        <Card className={cn(!canViewInvoices && "opacity-60 relative")}>
          {!canViewInvoices && (
            <div className="absolute top-2 right-2 z-10">
              <Lock className="h-4 w-4 text-gray-500" />
            </div>
          )}
          <CardHeader
            className={cn(
              "bg-[#F7F9FD] rounded-t-lg py-3 px-2",
              canViewInvoices && "cursor-pointer"
            )}
            onClick={() => goToFilter("/admin/invoices", undefined, undefined, canViewInvoices)}
          >
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-gray-700" />
              <CardTitle className="text-lg font-semibold text-gray-900">Invoices</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-0 px-2 py-2">
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 mb-1.5 rounded",
                canViewInvoices && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/invoices", "status", "paid", canViewInvoices)}
            >
              <span className="text-sm text-gray-700">Paid</span>
              <span className="text-sm font-semibold text-gray-900">{data.invoices.paid}</span>
            </div>
            <div
              className={cn(
                "flex justify-between items-center py-1.5 bg-[#F7F9FD] px-2 rounded",
                canViewInvoices && "cursor-pointer"
              )}
              onClick={() => goToFilter("/admin/invoices", "status", "overdue", canViewInvoices)}
            >
              <span className="text-sm text-gray-700">Overdue</span>
              <span className="text-sm font-semibold text-gray-900">{data.invoices.overdue}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
