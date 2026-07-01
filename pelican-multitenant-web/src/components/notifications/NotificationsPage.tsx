"use client";

import { getNotificationIcon, getTimeAgo } from "@/lib/notificationUtils";
import { getNotificationDetailRoute } from "@/lib/notificationRouteMapper";
import { useEffect, useState, useCallback } from "react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import { useRouter } from "next/navigation";
import MainLayout from "../layouts/MainLayout";
import { useNotificationStore } from "@/store/useNotificationStore";

type NotificationFilterType =
  | "all"
  | "show_unread"
  | "project"
  | "task"
  | "invoice"
  | "chat"
  | "report"
  | "visit"
  | "lead"
  | "customer"
  | "internal_task"
  | "quote"
  | "feedback";

export default function NotificationsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<NotificationFilterType>("all");
  // pagination state (page is 1-based)
  const [currentPage, setCurrentPage] = useState<number>(1);

  const { notifications, meta, fetchNotifications } = useNotificationStore();

  // Helper to build API params (the backend expects limit & offset)
  const buildParams = useCallback(
    (page = 1) => {
      const limit = 50; // use API default/requested limit
      const offset = (page - 1) * limit;
      const params: Record<string, string> = { limit: String(limit), offset: String(offset) };

      if (filter === "show_unread") {
        params.isRead = "false";
      } else if (filter !== "all") {
        params.category = filter;
      }

      // priority is not present in UI yet but maintain the key if needed
      // type is kept in state for future search but do NOT send it as per instructions

      return params;
    },
    [filter]
  );

  // Fetch when filter or page changes
  useEffect(() => {
    const params = buildParams(currentPage);
    fetchNotifications(params).catch(() => {});
  }, [buildParams, currentPage, fetchNotifications]);

  // Listen for push notification events to refresh the table
  useEffect(() => {
    const handleNotificationReceived = () => {
      // Reset to page 1 when new notification arrives
      setCurrentPage(1);
      const params = buildParams(1);
      fetchNotifications(params).catch(() => {});
    };

    window.addEventListener("notification:received", handleNotificationReceived);

    return () => {
      window.removeEventListener("notification:received", handleNotificationReceived);
    };
  }, [fetchNotifications, buildParams]);

  // Sync currentPage when meta updates (e.g., after fetch)
  useEffect(() => {
    if (meta?.page && meta.page !== currentPage) {
      setCurrentPage(meta.page);
    }
  }, [meta?.page, currentPage]);

  // Define columns for DataTable
  const columns = [
    {
      header: "Type",
      accessorKey: "category",
      cell: (row: Record<string, unknown>) => {
        const category = row.category ?? row.type ?? "";
        const isRead = row.is_read ?? row.isRead ?? false;
        const Icon = getNotificationIcon(String(category ?? ""));
        return (
          <div
            className={`p-2 rounded-full inline-flex ${!isRead ? "bg-orange-100" : "bg-gray-100"}`}
          >
            <Icon className="h-5 w-5 text-slate-600" />
          </div>
        );
      },
    },
    {
      header: "Title",
      accessorKey: "title",
      cell: (row: Record<string, unknown>) => (
        <div className={`${(row.is_read ?? row.isRead) ? "" : "font-medium"}`}>
          {String(row.title ?? "")}
        </div>
      ),
    },
    {
      header: "Description",
      accessorKey: "body",
      cell: (row: Record<string, unknown>) => (
        <div className="text-sm line-clamp-2 max-w-xs">
          {String(row.body ?? row.description ?? "")}
        </div>
      ),
    },
    {
      header: "Time",
      accessorKey: "created_at",
      cell: (row: Record<string, unknown>) => (
        <div className={`text-sm`}>
          {getTimeAgo(String(row.created_at ?? row.timestamp ?? new Date().toISOString()))}
        </div>
      ),
    },
    {
      header: "Action",
      accessorKey: "action",
      cell: (row: Record<string, unknown>) => {
        // Get the route based on category and notification data
        const detailRoute = getNotificationDetailRoute(
          String(row.category ?? ""),
          (row.data as Record<string, unknown>) ?? {}
        );

        return (
          <button
            onClick={e => {
              e.stopPropagation();
              const redirectUrl =
                detailRoute || String(row.action_url ?? "") || "/admin/notifications";
              const safeUrl = redirectUrl.startsWith("/") ? redirectUrl : "/admin/notifications";
              router.push(safeUrl);
            }}
            className="px-2 py-1 text-xs font-medium text-white bg-orange-500 hover:bg-orange-600 rounded transition-colors whitespace-nowrap"
          >
            {(() => {
              const cat = String(row.category ?? row.type ?? "").toLowerCase();
              if (cat.includes("quote")) return "Open quote";
              if (cat.includes("task")) return "Open task";
              if (cat.includes("payment")) return "Open invoice";
              if (cat.includes("invoice")) return "Open invoice";
              if (cat.includes("project")) return "Open project";
              if (cat.includes("visit")) return "Open visit";
              if (cat.includes("lead")) return "Open lead";
              if (cat.includes("customer")) return "Open customer";
              if (cat.includes("report")) return "Open report";
              if (cat.includes("chat") || cat.includes("message")) return "Open chat";
              return "View Details";
            })()}
          </button>
        );
      },
    },
  ];

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: {
      title: "Notifications",
    },
    searchProps: {
      placeholder: "Search notifications...",
      value: "",
      onChange: () => {},
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Notifications",
        label: "Type",
        value: filter,
        onChange: (v: string) => {
          setFilter(v as NotificationFilterType);
          setCurrentPage(1);
        },
        options: [
          { label: "All", value: "all" },
          { label: "Show unread", value: "show_unread" },
          { label: "Lead", value: "lead" },
          { label: "Customer", value: "customer" },
          { label: "Project", value: "project" },
          { label: "Task", value: "task" },
          { label: "Visit", value: "visit" },
          { label: "Internal Task", value: "internal_task" },
          { label: "Quote", value: "quote" },
          { label: "Invoice", value: "invoice" },
          { label: "Chat", value: "chat" },
          { label: "Feedback", value: "feedback" },
          { label: "Report", value: "report" },
        ],
      },
    ],
    paginationProps: {
      currentPage: meta.page,
      totalPages: meta.totalPages || 1,
      setCurrentPage: (page: number) => {
        // DataTable's pagination expects a callback that will change the page — we call fetchNotifications for the page
        const params = buildParams(page);
        fetchNotifications(params).catch(() => {});
      },
    },
  };

  return (
    <MainLayout>
      <div className="container mx-auto py-6">
        <div>
          <DataTable
            columns={columns}
            data={(notifications as Record<string, unknown>[]) || []}
            emptyMessage={"No notifications found"}
            tableFilterProps={tableFilterProps}
            isLoading={false}
            isSearch={false}
            onRowClick={(item: Record<string, unknown>) => {
              // Use the same routing logic as header notifications
              const detailRoute = getNotificationDetailRoute(
                String(item.category ?? ""),
                (item.data as Record<string, unknown>) ?? {}
              );
              const redirectUrl =
                detailRoute || String(item.action_url ?? "") || "/admin/notifications";
              const safeUrl = redirectUrl.startsWith("/") ? redirectUrl : "/admin/notifications";
              router.push(safeUrl);
            }}
          />
        </div>
      </div>
    </MainLayout>
  );
}
