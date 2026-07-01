"use client";

import "react-datepicker/dist/react-datepicker.css";

import {
  Calendar as CalendarIcon,
  FileText,
  Loader2,
  PenLine,
  SquarePen,
  Trash2,
} from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  convertToDatePickerFormat,
  convertToPlaceholderFormat,
  formatDate,
  getErrorMessage,
} from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import DatePicker from "react-datepicker";
import MainLayout from "@/components/layouts/MainLayout";
import { MultiSelect } from "@/components/ui/multi-select";
import { ScrollArea } from "@/components/ui/scroll-area";
import dayjs from "dayjs";
import { getAuditLogs } from "@/services/commonService";
import { useForm } from "react-hook-form";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { toast } from "@/hooks/use-toast";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";

type AuditEntry = {
  id: number;
  date: string; // YYYY-MM-DD
  time: string; // display time e.g. 05:30 PM
  actor: string | null;
  role: string | null;
  action: string | null;
  actionType: string | null;
};

type AuditLogItem = {
  id: number;
  log_id: number;
  module: string;
  module_label: string;
  entity_id: number;
  entity_title: string;
  entity_reference: string;
  action_type: string;
  field_changed: string | null;
  old_value: string | null;
  new_value: string | null;
  notes: string | null;
  changed_by_id: number;
  changed_by_role_id: number;
  changed_by_role_name: string;
  changed_by_name: string;
  changed_by_email: string;
  created_at: string;
  tenant_id: number;
};

type AuditLogsApiResponse = {
  meta: {
    total: number;
    count: number;
    per_page: number;
    current_page: number;
    total_pages: number;
  };
  data: Record<string, AuditLogItem[]>;
};

type AuditFilterFormValues = {
  start_date: string;
  assign_operatives: (number | string)[];
};

function AuditTrailsContent() {
  const { tenantUsers, fetchTenantUsers, loading: tenantLoading } = useTenantUserStore();
  const [groupedLogs, setGroupedLogs] = useState<Record<string, AuditEntry[]>>({});
  const [loading, setLoading] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [totalEntries, setTotalEntries] = useState<number>(0);

  const PAGE_SIZE = 20;
  const isFetchingRef = useRef(false);
  const prevFilterKeyRef = useRef<string | null>(null);
  const form = useForm<AuditFilterFormValues>({
    defaultValues: {
      start_date: "",
      assign_operatives: [],
    },
  });

  const datePickerRef = useRef<DatePicker | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Load operatives once from API
  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
  }, [fetchTenantUsers]);

  const startDateFilter = form.watch("start_date");
  const operativeIds = form.watch("assign_operatives");

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
    setHasMore(true);
    setGroupedLogs({});
    setTotalEntries(0);
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
  }, [startDateFilter, operativeIds]);

  useEffect(() => {
    const loadLogs = async () => {
      try {
        setLoading(true);

        const params: Record<string, unknown> = { page, pageSize: PAGE_SIZE };
        if (startDateFilter) params.start_date = startDateFilter;
        if (operativeIds?.length > 0)
          params.user_ids = operativeIds.map(id => Number(id)).join(",");

        const res: AuditLogsApiResponse = await getAuditLogs(params);

        const mapped: Record<string, AuditEntry[]> = res?.data
          ? Object.entries(res.data).reduce<Record<string, AuditEntry[]>>((acc, [date, items]) => {
              acc[date] = items.map(item => ({
                id: item.id,
                date: date,
                time: dayjs(item.created_at).format("hh:mm A"),
                actor: item.changed_by_name || null,
                role: item.changed_by_role_name || null,
                actionType: item.action_type || null,
                action: item.notes ? item.notes : `${item.module_label} ${item.action_type}`,
              }));
              return acc;
            }, {})
          : {};

        setGroupedLogs(prev => {
          if (page === 1) {
            return mapped;
          }
          // Merge with existing grouped logs
          const merged = { ...prev };
          Object.entries(mapped).forEach(([date, entries]) => {
            if (merged[date]) {
              merged[date] = [...merged[date], ...entries];
            } else {
              merged[date] = entries;
            }
          });
          return merged;
        });

        // Calculate total entries count
        const newTotalEntries = Object.values(mapped).reduce(
          (sum, entries) => sum + entries.length,
          0
        );
        setTotalEntries(prev => (page === 1 ? newTotalEntries : prev + newTotalEntries));

        if (res?.meta) {
          setHasMore(res.meta.current_page < res.meta.total_pages);
        } else {
          setHasMore(newTotalEntries === PAGE_SIZE);
        }
      } catch (error: unknown) {
        const message = getErrorMessage(error, "Failed to load audit logs.");
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    };

    // Build a simple key representing current filters
    const currentFilterKey = JSON.stringify({
      startDateFilter: startDateFilter || "",
      operativeIds: Array.isArray(operativeIds) ? operativeIds : [],
    });

    const prevKey = prevFilterKeyRef.current;
    if (prevKey !== null && prevKey !== currentFilterKey && page !== 1) {
      return;
    }

    loadLogs();
    prevFilterKeyRef.current = currentFilterKey;
  }, [page, startDateFilter, operativeIds]);

  const clearAll = () => {
    form.reset({
      start_date: "",
      assign_operatives: [],
    });
  };

  const renderActionIcon = (actionType: string | null) => {
    const normalized = (actionType || "").toLowerCase();

    if (["create", "created"].some(k => normalized.includes(k))) {
      return <PenLine className="h-4 w-4 text-indigo-600" aria-hidden="true" />;
    }

    if (["update", "updated"].some(k => normalized.includes(k))) {
      return <SquarePen className="h-4 w-4 text-indigo-600" aria-hidden="true" />;
    }

    if (["delete", "deleted"].some(k => normalized.includes(k))) {
      return <Trash2 className="h-4 w-4 text-indigo-600" aria-hidden="true" />;
    }

    // Fallback: generic document icon
    return <FileText className="h-4 w-4 text-indigo-600" aria-hidden="true" />;
  };

  const handleScroll: React.UIEventHandler<HTMLDivElement> = event => {
    const target = event.currentTarget;
    const distanceFromBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
    if (
      distanceFromBottom < 120 &&
      !isFetchingRef.current &&
      hasMore &&
      !loading &&
      totalEntries >= PAGE_SIZE
    ) {
      isFetchingRef.current = true;
      setPage(prev => prev + 1);
    }
  };

  return (
    <MainLayout>
      <Form {...form}>
        <div className="data-table-filters">
          <form className="labeloverlay-form-top trails-table">
            <div className="flex flex-wrap items-top gap-3 mb-2 z-50">
              {/* Start Date filter */}
              <FormField
                control={form.control}
                name="start_date"
                render={({ field }) => (
                  <FormItem className="space-y-0 relative w-[14rem] date-pikar overlay-block">
                    <FormLabel className="block text-sm font-medium mb-1  overlay-label">
                      Date
                    </FormLabel>
                    <div className="relative">
                      <DatePicker
                        ref={datePickerRef}
                        selected={
                          field.value &&
                          typeof field.value === "string" &&
                          field.value.trim() !== ""
                            ? new Date(field.value)
                            : null
                        }
                        onChange={date =>
                          field.onChange(date ? dayjs(date).format("YYYY-MM-DD") : "")
                        }
                        dateFormat={convertToDatePickerFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        placeholderText={convertToPlaceholderFormat(
                          useSettingsStore.getState().dateFormat
                        )}
                        className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                        popperPlacement="bottom-start"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 flex items-center pr-3 cal-icon"
                        onClick={() => datePickerRef.current?.setOpen(true)}
                      >
                        <CalendarIcon className="h-3.5 w-3.5 text-gray-400 pointer-events-none" />
                      </button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Assign Operatives filter */}
              <FormField
                control={form.control}
                name="assign_operatives"
                render={({ field }) => (
                  <FormItem className="space-y-0 relative w-[14rem] overlay-block">
                    <FormLabel className="block text-sm font-medium mb-1  overlay-label">
                      Users
                    </FormLabel>
                    <FormControl>
                      <MultiSelect
                        options={tenantUsers.map(user => ({
                          value: Number(user.id),
                          label: user.name,
                        }))}
                        value={Array.isArray(field.value) ? field.value : []}
                        onChange={field.onChange}
                        placeholder="Users"
                        isLoading={tenantLoading}
                        enableSearch={true}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="">
                <Button variant="default" className="mt-6" onClick={clearAll} type="button">
                  Clear All
                </Button>
              </div>
            </div>

            <ScrollArea
              className="h-[calc(100vh-220px)]"
              viewportRef={viewportRef}
              viewportProps={{ onScroll: handleScroll }}
            >
              <div className="space-y-6">
                {loading && totalEntries === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-12">
                    <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                    <p className="text-sm text-slate-500">Loading audit logs...</p>
                  </div>
                ) : Object.keys(groupedLogs).length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-12">
                    No audit entries found for the selected filters.
                  </p>
                ) : (
                  // Object.entries(groupedLogs)
                  //   .sort(([dateA], [dateB]) => (dateA < dateB ? 1 : dateA > dateB ? -1 : 0))
                  //   .map(([date, entries]) => (
                  //     <div key={date} className="space-y-3 border border-[#C4D3F2] rounded-[12px]">
                  //       <div className="flex items-center gap-3 p-4 bg-[#F7F9FD] rounded-tl-[12px] rounded-tr-[12px] border-b border-[#C4D3F2]">
                  //         <span className="text-base font-medium uppercase tracking-wide text-slate-800">
                  //           {formatDate(date)}
                  //         </span>
                  //       </div>

                  //       <div className="space-y-3 pt-0">
                  //         {entries.map((entry) => (
                  //           <div
                  //             key={entry.id}
                  //             className="flex items-start gap-3 pl-4 pr-4 pb-4 border-b border-[#C4D3F2] last:border-none"
                  //           ><div className="w-[50px]">
                  //             <div className="mt-1 h-[35px] p-0 w-[35px] flex items-center justify-center rounded-full border border-indigo-600 bg-indigo-50">
                  //                 {renderActionIcon(entry.actionType)}
                  //               </div>
                  //               </div>
                  //             <div className="w-[90%] gap-3">
                  //                 <p className="text-base font-medium text-slate-1000">
                  //                   {entry.action || "Activity"}
                  //                 </p>
                  //                 <p className="text-sm text-slate-500">
                  //                   Done by: {entry.actor || "Unknown user"}
                  //                   {entry.role ? `, ${entry.role}` : ""}
                  //                 </p>
                  //             </div>
                  //             <span className="text-xs block w-[100px] text-right text-slate-400 whitespace-nowrap mt-1">
                  //               {entry.time}
                  //             </span>
                  //           </div>
                  //         ))}
                  //       </div>
                  //     </div>
                  //   ))

                  Object.entries(groupedLogs)
                    .sort(([dateA], [dateB]) => (dateA < dateB ? 1 : -1))
                    .map(([date, entries]) => (
                      <div key={date} className="border border-t-0 border-[#C4D3F2] ">
                        {/* Sticky Date Header */}
                        <div
                          className="sticky top-0 flex items-center gap-3 p-4 bg-[#F7F9FD]
                        border-b border-t border-[#C4D3F2] mb-3"
                        >
                          <span className="text-base font-medium uppercase tracking-wide text-slate-800">
                            {formatDate(date)}
                          </span>
                        </div>

                        {/* Entries */}
                        <div className="space-y-3">
                          {entries.map(entry => (
                            <div
                              key={entry.id}
                              className="flex flex-wrap items-start gap-3 px-4 pb-4 border-b last:border-none"
                            >
                              <div className="w-full sm:w-[50px]">
                                <div className="mt-1 h-[35px] w-[35px] flex items-center justify-center rounded-full border border-indigo-600 bg-indigo-50">
                                  {renderActionIcon(entry.actionType)}
                                </div>
                              </div>
                              <div className="flex-1 w-full sm:w-[90%]">
                                <p className="text-base font-medium text-slate-900 break-all">
                                  {entry.action || "Activity"}
                                </p>
                                <p className="text-sm text-slate-500">
                                  Done by: {entry.actor || "Unknown user"}
                                  {entry.role ? `, ${entry.role}` : ""}
                                </p>
                              </div>

                              <span className="text-sm w-full sm:w-[100px] text-left sm:text-right text-slate-600 whitespace-nowrap">
                                {entry.time}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                )}

                {totalEntries > 0 && loading && (
                  <div className="flex items-center justify-center gap-2 py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                    <p className="text-xs text-slate-400">Loading more audit logs...</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </form>
        </div>
      </Form>
    </MainLayout>
  );
}

export default function AuditTrailsPage() {
  return (
    <PermissionGuardWrapper module="audit-trails" action="view" skipPermissionCheck>
      <AuditTrailsContent />
    </PermissionGuardWrapper>
  );
}
