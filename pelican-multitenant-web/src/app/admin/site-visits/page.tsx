"use client";

import { Archive, ArchiveRestore, Bookmark, Edit, Eye, MoreHorizontal } from "lucide-react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatTime, getErrorMessage, mapSortKeyToApiKey } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import SiteVisitForm from "@/components/siteVisits/SiteVisitForm";
import StatusBadge from "@/components/ui/StatusBadge";
import dayjs from "dayjs";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import type { SiteVisit, SiteVisitOperative } from "@/types/siteVisitTypes";
import type { VisitFormValues } from "@/schemas/siteVisitValidation";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import type { ConfirmModalState } from "@/types/uiTypes";
import ConflictAlertModal, {
  type TimeSlotConflictInfo,
} from "@/components/ui/conflict-alert-modal";

interface SiteVisitsContentProps {
  hideHeader?: boolean;
  hideDelete?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
  eventDate?: Date | null;
}

function SiteVisitsContent(props: SiteVisitsContentProps = {}) {
  const embed = useDashboardEmbedOptions();
  const hideHeader = props.hideHeader ?? embed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? embed?.hideDelete ?? false;
  const onAddButtonClick = props.onAddButtonClick ?? embed?.onAddButtonClick;
  const eventDate = props.eventDate ?? embed?.eventDate;
  const router = useRouter();
  const {
    siteVisits,
    siteVisit,
    meta,
    loading,
    detailLoading,
    actionLoading,
    fetchSiteVisits,
    fetchSiteVisitById,
    addSiteVisit,
    editSiteVisit,
    removeSiteVisit,
    unarchiveSiteVisit,
    saveSiteVisitAsTemplate,
  } = useSiteVisitStore();

  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [editingVisit, setEditingVisit] = useState<SiteVisit | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictInfo, setConflictInfo] = useState<TimeSlotConflictInfo | null>(null);
  const [conflictSubmitting, setConflictSubmitting] = useState(false);
  const conflictPendingPayloadRef = useRef<VisitFormValues | null>(null);
  const [pageSize, setPageSize] = useState<number>(10);
  const prevPageSizeRef = useRef(pageSize);
  const formattedDateFilter = dayjs(dateFilter).format("YYYY-MM-DD");
  const visitPermission = useModulePermissions("visits");
  const [isExport, setIsExport] = useState<boolean>(false);
  const [exportLoading, setExportLoading] = useState<boolean>(false);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });

  const handleCloseModal = () => setConfirmModal(null);
  const skipNext = useRef(false);

  const handleExport = async (params: Record<string, unknown>) => {
    await exportToCSV(params, "visits", "site_visits");
    setExportLoading(false);
  };

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch site visits
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    // Reset to page 1 when pageSize changes to avoid invalid page numbers
    const pageSizeChanged = prevPageSizeRef.current !== pageSize;
    const pageToFetch =
      pageSizeChanged || debouncedSearchQuery || statusFilter !== "all" || dateFilter
        ? 1
        : meta.page;

    // Update ref for next comparison
    prevPageSizeRef.current = pageSize;

    const params: Record<string, unknown> = {
      page: pageToFetch,
      pageSize,
      search: debouncedSearchQuery,
      // Only include if not "all"
      ...(statusFilter !== "all" && statusFilter !== "archived" && statusFilter !== ""
        ? { status: statusFilter }
        : {}),
      ...(statusFilter === "archived" && { is_archived: true }),
      ...(dateFilter && { date: formattedDateFilter }),
      sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
      sortOrder: sortConfig.direction ?? "",
    };

    if (isExport) {
      delete params.page;
      delete params.pageSize;
      params.action = "export";
      skipNext.current = true;
      setIsExport(false);
      handleExport(params);
    } else {
      fetchSiteVisits(params);
    }
  }, [
    debouncedSearchQuery,
    statusFilter,
    dateFilter,
    sortConfig,
    pageSize,
    isExport,
    fetchSiteVisits,
    formattedDateFilter,
    meta.page,
  ]);

  useEffect(() => {
    if (siteVisit) {
      setEditingVisit(siteVisit);
    }
  }, [siteVisit]);

  const handleAddNew = useCallback(() => {
    if (!visitPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add site visits.",
        variant: "destructive",
      });
      return;
    }
    setEditingVisit(null);
    setShowForm(true);
  }, [visitPermission.canAdd]);

  useEffect(() => {
    if (onAddButtonClick) {
      onAddButtonClick(handleAddNew);
    }
  }, [onAddButtonClick, handleAddNew]);

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return {
        key,
        direction: "asc",
      };
    });
    meta.page = 1;
  };

  const handleEdit = async (visit: SiteVisit) => {
    if (!visitPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit site visits.",
        variant: "destructive",
      });
      return;
    }
    await fetchSiteVisitById(visit.id);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setEditingVisit(null);
    setShowForm(false);
  };

  const handleSaveAsTemplate = async (visit: SiteVisit) => {
    try {
      if (!visit?.id) return;

      await saveSiteVisitAsTemplate(visit.id);

      toast({
        title: "Success",
        description: "Visit saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save visit as template."),
        variant: "destructive",
      });
    }
  };

  const handleFormSubmit = async (data: VisitFormValues) => {
    if (editingVisit && !visitPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit site visits.",
        variant: "destructive",
      });
      return;
    }

    if (!editingVisit && !visitPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add site visits.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (editingVisit) {
        await editSiteVisit(editingVisit.id, data);
        toast({ title: "Success", description: "Site visit updated successfully." });
      } else {
        await addSiteVisit(data);
        toast({ title: "Success", description: "Site visit created successfully." });
      }

      // if (createdVisit?.data?.duplicate_warnings) {
      //   toast({
      //     title: "Duplicate Site Visit",
      //     description: createdVisit.data.duplicate_warnings,
      //   });
      // }

      fetchSiteVisits({
        page: meta.page,
        pageSize,
        search: debouncedSearchQuery,
        ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...(dateFilter && { date: formattedDateFilter }),
        sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
        sortOrder: sortConfig.direction ?? "",
      });
      setShowForm(false);
    } catch (error: unknown) {
      const errObj = error as Record<string, unknown>;
      const conflict = (errObj as { conflict?: unknown }).conflict as
        | Record<string, unknown>
        | undefined;
      const conflictType = (errObj as { conflict_type?: unknown }).conflict_type;
      const statusCode = (errObj as { statusCode?: unknown }).statusCode;
      const isTimeSlotConflict =
        (statusCode === 409 || statusCode === 400) &&
        (conflictType === "time_slot_conflict" || Boolean(conflict));

      if (isTimeSlotConflict && conflict) {
        conflictPendingPayloadRef.current = data;
        const assigneeName = String(conflict.assignee_name ?? "this user");
        const conflictingTitle = String(conflict.conflicting_title ?? "another booking");
        const startDate = String(conflict.conflicting_start_date ?? "");
        const startTime = String(conflict.conflicting_start_time ?? "");
        setConflictInfo({
          heading: "Conflict Alert",
          message: `You are trying to arrange an activity for the user ${assigneeName}${
            startTime || startDate
              ? ` at ${startTime || "??:??"}, on ${startDate || "??/??/??"}`
              : ""
          }. This user is already scheduled for the ${
            String(conflict.conflict_type ?? "visit") === "task" ? "Task" : "Visit"
          } “${conflictingTitle}” at this time and date. What would you like to do?`,
        });
        setConflictModalOpen(true);
      } else {
        const message = getErrorMessage(error, "Something went wrong");
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setDateFilter(undefined);
    setStatusFilter("all");
  };

  const formatAssigneeNames = (names: string[]) => {
    if (!names || names.length === 0) return "N/A";
    const visible = names.slice(0, 2);
    const remaining = names.length - visible.length;
    return remaining > 0 ? `${visible.join(", ")} +${remaining} more` : visible.join(", ");
  };
  // this is for mobile view
  const formatAssigneeNamesmobile = (names: string[]) => {
    if (!names || names.length === 0) return "N/A";
    const visible = names.slice(0, 1);
    const remaining = names.length - visible.length;
    return remaining > 0 ? `${visible.join(", ")} and ${remaining} other` : visible.join(", ");
  };

  // Common function for archive confirmation
  const handleArchiveConfirm = (visit: SiteVisit) => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the site visit "${visit.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeSiteVisit(visit.id);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({
              title: "Success",
              description: "Site visit archived successfully.",
            });
          }
          fetchSiteVisits({
            page: meta.page,
            pageSize,
            search: debouncedSearchQuery,
            ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
            ...(statusFilter === "archived" && { is_archived: true }),
            ...(dateFilter && { date: formattedDateFilter }),
            sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
            sortOrder: sortConfig.direction ?? "",
          });
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while archiving.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          handleCloseModal();
        }
      },
    });
  };

  // Common function for unarchive confirmation
  const handleUnarchiveConfirm = (visit: SiteVisit) => {
    setConfirmModal({
      isOpen: true,
      title: "Unarchive Site Visit",
      message: `Are you sure you want to unarchive "${visit.title}"?`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveSiteVisit(visit.id);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({
              title: "Success",
              description: "Site visit unarchived successfully.",
            });
          }
          fetchSiteVisits({
            page: meta.page,
            pageSize,
            search: debouncedSearchQuery,
            ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
            ...(statusFilter === "archived" && { is_archived: true }),
            ...(dateFilter && { date: formattedDateFilter }),
            sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
            sortOrder: sortConfig.direction ?? "",
          });
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while unarchiving.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          handleCloseModal();
        }
      },
    });
  };

  const visitColumns = [
    {
      header: "Title",
      accessorKey: "title",
      sortable: true,
      cell: (visit: SiteVisit) => (
        <div className="flex flex-col font-sans max-w-[200px] truncate">
          <div className="font-medium dark:text-slate-200 truncate">{visit.title || "N/A"}</div>
        </div>
      ),
    },
    {
      header: "Assignees",
      accessorKey: "assignees",
      // sortable: true,
      cell: (visit: SiteVisit) => {
        const names = Array.isArray(visit.operatives)
          ? (visit.operatives
              .map((a: SiteVisitOperative | undefined) => a?.name)
              .filter((name: string | undefined) => Boolean(name)) as string[])
          : [];
        return formatAssigneeNames(names);
      },
    },
    {
      header: "Project Title",
      accessorKey: "project_title",
      sortable: true,
      cell: (visit: SiteVisit) => <span>{visit.project_title ? visit.project_title : "N/A"}</span>,
    },
    {
      header: "Start Date",
      accessorKey: "date",
      sortable: true,
      cell: (visit: SiteVisit) => (visit.date ? formatDate(visit.date) : "-"),
    },
    {
      header: "Start Time",
      accessorKey: "time",
      sortable: true,
      cell: (visit: SiteVisit) => (visit.time ? formatTime(visit.time) : "-"),
    },
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (visit: SiteVisit) => <StatusBadge status={visit.status} />,
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (visit: SiteVisit) =>
        (() => {
          const canView = visitPermission.canView;
          const canEdit = visitPermission.canEdit;
          const canDelete = visitPermission.canDelete;

          if (!canView && !canEdit && !canDelete) return null;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                {canView && (
                  <>
                    <DropdownMenuItem onClick={() => router.push(`/admin/site-visits/${visit.id}`)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {(canEdit || canDelete) && <DropdownMenuSeparator />}
                  </>
                )}

                {canEdit && !visit.is_archived && (
                  <>
                    <DropdownMenuItem onClick={() => handleEdit(visit)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {canDelete && <DropdownMenuSeparator />}
                  </>
                )}

                {/* Archive (formerly Delete) */}
                {canDelete && !hideDelete && !visit.is_archived && (
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => handleArchiveConfirm(visit)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}
                {canView && (
                  <>
                    <DropdownMenuItem onClick={() => handleSaveAsTemplate(visit)}>
                      <Bookmark className="mr-2 h-4 w-4" />
                      Save as Template
                    </DropdownMenuItem>
                  </>
                )}

                {/* Unarchive */}
                {canDelete && !hideDelete && visit.is_archived && (
                  <DropdownMenuItem onClick={() => handleUnarchiveConfirm(visit)}>
                    <ArchiveRestore className="mr-2 h-4 w-4" />
                    Unarchive
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })(),
    },
  ];

  const visitMobile = [
    {
      header: "Visit Details",
      accessorKey: "visit_details",
      sortable: false,
      cell: (visit: SiteVisit) => {
        const canView = visitPermission.canView;
        const canEdit = visitPermission.canEdit;
        const canDelete = visitPermission.canDelete;

        const hasActions = canView || canEdit || canDelete;

        return (
          <div className="flex items-center justify-between gap-4 w-full">
            {/* LEFT SECTION */}
            <div className="flex flex-col gap-1">
              {/* Date */}
              <div className="text-base text-black dark:text-slate-300">
                {/* <span className="font-medium">Date:</span>{" "} */}
                {visit.date ? formatDate(visit.date) : "-"}
              </div>

              {/* Time */}
              <div className="text-sm text-slate-800 dark:text-slate-300">
                {/* <span className="font-medium">Time:</span>{" "} */}
                {visit.time ? formatTime(visit.time) : "-"}
              </div>

              {/* Status */}
            </div>

            {/* RIGHT SECTION – ACTIONS */}
            <div className="flex">
              <div className="mt-1">
                <StatusBadge status={visit.status ?? ""} />
              </div>
              {hasActions && (
                <div className="shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent align="end">
                      {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                      {canView && (
                        <>
                          <DropdownMenuItem
                            onClick={() => router.push(`/admin/site-visits/${visit.id}`)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </DropdownMenuItem>
                          {(canEdit || canDelete) && <DropdownMenuSeparator />}
                        </>
                      )}

                      {canEdit && !visit.is_archived && (
                        <>
                          <DropdownMenuItem onClick={() => handleEdit(visit)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          {canDelete && <DropdownMenuSeparator />}
                        </>
                      )}

                      {/* Archive */}
                      {canDelete && !hideDelete && !visit.is_archived && (
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => handleArchiveConfirm(visit)}
                        >
                          <Archive className="mr-2 h-4 w-4" />
                          Archive
                        </DropdownMenuItem>
                      )}

                      {canView && (
                        <DropdownMenuItem onClick={() => handleSaveAsTemplate(visit)}>
                          <Bookmark className="mr-2 h-4 w-4" />
                          Save as Template
                        </DropdownMenuItem>
                      )}

                      {/* Unarchive */}
                      {canDelete && !hideDelete && visit.is_archived && (
                        <DropdownMenuItem onClick={() => handleUnarchiveConfirm(visit)}>
                          <ArchiveRestore className="mr-2 h-4 w-4" />
                          Unarchive
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      header: "Title / Project",
      accessorKey: "title_project",
      sortable: true,
      cell: (visit: SiteVisit) => (
        <div className="flex flex-col gap-1 max-w-[220px] truncate">
          {/* Visit Title */}
          <div className="font-medium text-sm text-slate-1000 truncate">{visit.title || "N/A"}</div>

          {/* Project Title */}
          <div className="text-sm text-slate-800 truncate">{visit.project_title || "N/A"}</div>
        </div>
      ),
    },

    {
      header: "Assignees",
      accessorKey: "assignees",
      sortable: false,
      cell: (visit: SiteVisit) => {
        const names: string[] = Array.isArray(visit.operatives)
          ? visit.operatives
              .map((a: SiteVisitOperative | undefined) => a?.name)
              .filter((name: string | undefined): name is string => Boolean(name))
          : [];

        return (
          <div className="flex justify-between gap-1 text-sm border-t pt-2 border-[#ECF1FA]">
            {/* Label */}
            <div className=" font-medium text-slate-800">Operative:</div>

            {/* Names */}
            <div className=" text-slate-1000">
              {names.length > 0 ? formatAssigneeNamesmobile(names) : "N/A"}
            </div>
          </div>
        );
      },
    },
  ];

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Site Visits",
          actionLabel: visitPermission.canAdd ? "Add Site Visit" : undefined,
          onAction: visitPermission.canAdd ? handleAddNew : undefined,
          onResetFilters: resetFilters,
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search Site Visits...",
      value: searchQuery,
      onChange: setSearchQuery,
    },
    filterProps: [
      {
        type: "date",
        placeholder: "Select Date",
        label: "Date",
        value: dateFilter,
        onChange: setDateFilter,
      },
      {
        type: "select",
        placeholder: "All Status",
        label: "Status",
        value: statusFilter,
        onChange: setStatusFilter,
        options: [
          { label: "All Status", value: "all" },
          { label: "Pending", value: "pending" },
          { label: "In Progress", value: "in_progress" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
          { label: "Archived", value: "archived" },
        ],
      },
    ],
    paginationProps: {
      currentPage: meta.page,
      totalPages: meta.totalPages,
      setCurrentPage: page =>
        fetchSiteVisits({
          page,
          pageSize,
          search: debouncedSearchQuery,
          ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
          ...(statusFilter === "archived" && { is_archived: true }),
          ...(dateFilter && { date: formattedDateFilter }),
          sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
          sortOrder: sortConfig.direction ?? "",
        }),
      pageSize,
      setPageSize,
      pageSizeOptions: [10, 25, 50, 100],
      totalResults: meta.total,
    },
    onExport: () => {
      setExportLoading(true);
      setIsExport(true);
    },
  };

  const content = (
    <>
      <FullScreenLoader isLoading={detailLoading || actionLoading} />
      <div className="hidden lg:block">
        <DataTable
          columns={visitColumns}
          data={siteVisits}
          emptyMessage="No site visits found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          onRowClick={
            visitPermission.canView
              ? item => router.push(`/admin/site-visits/${item.id}`)
              : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>
      <div className="block lg:hidden">
        <DataTable
          columns={visitMobile}
          data={siteVisits}
          emptyMessage="No site visits found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          onRowClick={
            visitPermission.canView
              ? item => router.push(`/admin/site-visits/${item.id}`)
              : undefined
          }
        />
      </div>

      {showForm &&
        ((editingVisit && visitPermission.canEdit) ||
          (!editingVisit && visitPermission.canAdd)) && (
          <SiteVisitForm
            isOpen={showForm}
            onClose={handleCloseForm}
            onSubmit={handleFormSubmit}
            projectId={editingVisit?.project_id}
            initialData={editingVisit}
            isSubmitting={isSubmitting}
            context="visit"
            eventDate={eventDate}
            preventInteractDismiss={conflictModalOpen}
          />
        )}

      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={handleCloseModal}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          isLoading={confirmLoading}
        />
      )}

      <ConflictAlertModal
        isOpen={conflictModalOpen}
        info={conflictInfo}
        isLoading={conflictSubmitting}
        onProceed={async () => {
          const payload = conflictPendingPayloadRef.current;
          if (!payload) return;
          try {
            setConflictSubmitting(true);
            if (editingVisit) {
              await editSiteVisit(editingVisit.id, {
                ...payload,
                proceed_anyway: true,
              } as unknown as Partial<SiteVisit> & {
                proceed_anyway: true;
              });
              toast({ title: "Success", description: "Site visit updated successfully." });
            } else {
              await addSiteVisit({ ...payload, proceed_anyway: true } as unknown as Parameters<
                typeof addSiteVisit
              >[0] & {
                proceed_anyway: true;
              });
              toast({ title: "Success", description: "Site visit created successfully." });
            }
            fetchSiteVisits({
              page: meta.page,
              pageSize,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(dateFilter && { date: formattedDateFilter }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "visits"),
              sortOrder: sortConfig.direction ?? "",
            });
            setConflictModalOpen(false);
            setConflictInfo(null);
            conflictPendingPayloadRef.current = null;
            setShowForm(false);
          } catch (err: unknown) {
            toast({
              title: "Error",
              description: getErrorMessage(err, "Something went wrong"),
              variant: "destructive",
            });
          } finally {
            setConflictSubmitting(false);
          }
        }}
        onGoBackAndEdit={() => {
          setConflictModalOpen(false);
        }}
        onCancel={() => {
          setConflictModalOpen(false);
          setConflictInfo(null);
          conflictPendingPayloadRef.current = null;
        }}
      />
    </>
  );

  return hideHeader ? content : <MainLayout>{content}</MainLayout>;
}

export default function SiteVisits() {
  return (
    <PermissionGuardWrapper module="visits" action="view">
      <SiteVisitsContent />
    </PermissionGuardWrapper>
  );
}
