"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Edit,
  Eye,
  MoreHorizontal,
  QrCode,
} from "lucide-react";
import { CalendarClock, Mail } from "lucide-react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import LeadForm from "@/components/leads/AddLeadForm";
import LeadQrDialog from "@/components/leads/LeadQrDialog";
import Link from "next/link";
import MainLayout from "../../../components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "../../../components/ui/StatusBadge";
import dayjs from "dayjs";
import { exportToCSV } from "@/services/commonService";
import { formatDate, getErrorMessage } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useLeadStore } from "@/store/useLeadStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import type { LeadFormValues } from "@/schemas/leadValidation";
import type { Lead } from "@/types/leadTypes";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import { getSearchParam } from "@/lib/nextNavigation";

type LeadsContentProps = {
  hideHeader?: boolean;
  hideDelete?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
};

/** Payload from `LeadForm` submit (includes optional `id` in edit mode) */
type LeadSubmitPayload = LeadFormValues & { id?: number };

function isDuplicateLeadApiError(
  err: unknown
): err is { existing_lead_id: number; message?: string } {
  if (typeof err !== "object" || err === null) return false;
  const rec = err as { existing_lead_id?: unknown; message?: unknown };
  return typeof rec.existing_lead_id === "number";
}

function LeadsContent(props: LeadsContentProps = {}) {
  const embed = useDashboardEmbedOptions();
  const hideHeader = props.hideHeader ?? embed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? embed?.hideDelete ?? false;
  const onAddButtonClick = props.onAddButtonClick ?? embed?.onAddButtonClick;
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<(string | number)[]>([]);
  const [leadTypeFilter, setLeadTypeFilter] = useState("all");
  const [followUpDateRange, setFollowUpDateRange] = useState<[Date | null, Date | null]>([
    null,
    null,
  ]);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [currentFormMode, setCurrentFormMode] = useState<"add" | "edit">("add");
  const [formKey, setFormKey] = useState(0);
  const [isExport, setIsExport] = useState<boolean>(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: "default" | "destructive";
    isLoading?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isQrDialogOpen, setIsQrDialogOpen] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const prevPageSizeRef = useRef(pageSize);
  const handleCloseModal = () => setConfirmModal(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    leads,
    addLead,
    loading,
    detailLoading,
    actionLoading,
    editLead,
    fetchLeads,
    meta,
    unarchiveLeads,
    deleteLeads,
    fetchLeadById,
  } = useLeadStore();
  const leadPermission = useModulePermissions("leads");
  const [paramFilter, setParamFilter] = useState<boolean>(true);
  const [exportLoading, setExportLoading] = useState<boolean>(false);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });

  const statusParam = useMemo(() => getSearchParam(searchParams, "status"), [searchParams]);
  const skipNext = useRef(false);
  const lastFetchParamsRef = useRef<string>("");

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

  useEffect(() => {
    if (statusParam) {
      setParamFilter(true);
      setStatusFilter([statusParam]);
    } else {
      setParamFilter(false);
      setStatusFilter([]);
    }
  }, [statusParam]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);

    if (!timer) {
      setDebouncedSearchQuery("");
      return;
    }

    return () => {
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Format dates for API - only send when both dates are selected
  const followUpStart = followUpDateRange[0];
  const followUpEnd = followUpDateRange[1];
  const formattedStartDate = useMemo(
    () => (followUpStart ? dayjs(followUpStart).format("YYYY-MM-DD") : undefined),
    [followUpStart]
  );
  const formattedEndDate = useMemo(
    () => (followUpEnd ? dayjs(followUpEnd).format("YYYY-MM-DD") : undefined),
    [followUpEnd]
  );

  const handleExport = async (params: Record<string, unknown>) => {
    await exportToCSV(params, "leads", "leads");
    setExportLoading(false);
  };

  // Fetch Leads
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    // Skip API call if only start date is selected (incomplete range)
    // Only proceed if both dates are selected OR if date range is cleared (both null)
    const isDateRangeIncomplete = followUpDateRange[0] !== null && followUpDateRange[1] === null;
    if (isDateRangeIncomplete) {
      return;
    }

    // Update ref for next comparison
    prevPageSizeRef.current = pageSize;

    // Build date filter params - only include if both dates are selected
    const dateFilterParams: Record<string, string> = {};
    if (formattedStartDate && formattedEndDate) {
      dateFilterParams.follow_up_date_start = formattedStartDate;
      dateFilterParams.follow_up_date_end = formattedEndDate;
    }

    // Handle status filter - check if archived is in the array
    const hasArchived = statusFilter.includes("archived");
    const nonArchivedStatuses = statusFilter.filter(s => s !== "archived");
    const params: Record<string, unknown> = {
      page: 1,
      pageSize,
      search: debouncedSearchQuery,
      ...(paramFilter && statusParam && statusParam !== "all"
        ? { status: statusParam }
        : nonArchivedStatuses.length > 0
          ? { status: nonArchivedStatuses.join(",") }
          : {}),

      ...(hasArchived && { is_archived: true }),
      ...(leadTypeFilter !== "all" && { lead_type: leadTypeFilter }),
      ...dateFilterParams,
      ...(priorityFilter !== "all" && { priority: priorityFilter }),

      sortBy: sortConfig.key ?? "",
      sortOrder: sortConfig.direction ?? "",
    };

    const paramsKey = JSON.stringify(params);
    if (!isExport) {
      if (lastFetchParamsRef.current === paramsKey) {
        return;
      }
      lastFetchParamsRef.current = paramsKey;
    }

    // If export — remove pagination + add extra param
    if (isExport) {
      delete params.page;
      delete params.pageSize;
      params.action = "export";
      skipNext.current = true;
      setIsExport(false);
      handleExport(params);
    } else {
      fetchLeads(params);
    }
  }, [
    debouncedSearchQuery,
    statusFilter,
    leadTypeFilter,
    followUpDateRange,
    priorityFilter,
    pageSize,
    sortConfig.key,
    sortConfig.direction,
    isExport,
    paramFilter,
    statusParam,
    formattedStartDate,
    formattedEndDate,
    fetchLeads,
  ]);

  // Handle add new lead
  const handleAddNew = useCallback(() => {
    if (!leadPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add leads.",
        variant: "destructive",
      });
      return;
    }
    setCurrentFormMode("add");
    setSelectedLead(null);
    setFormKey(prevKey => prevKey + 1);
    setShowLeadForm(true);
  }, [leadPermission.canAdd]);

  useEffect(() => {
    if (onAddButtonClick) {
      onAddButtonClick(handleAddNew);
    }
  }, [onAddButtonClick, handleAddNew]);

  // Handle edit lead with prefilled data
  const handleEdit = async (lead: Lead) => {
    if (!leadPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit leads.",
        variant: "destructive",
      });
      return;
    }
    try {
      setCurrentFormMode("edit");

      // Fetch full lead data from API/store
      if (lead.id === undefined || lead.id === null) {
        throw new Error("Lead ID is missing.");
      }
      const fullLeadData = await fetchLeadById(lead.id);

      if (fullLeadData && typeof fullLeadData === "object") {
        setSelectedLead(fullLeadData as Lead);
      } else {
        setSelectedLead(null);
      }

      setShowLeadForm(true);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Unable to load lead details.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
    }
  };

  // Handle opening delete confirmation modal
  const handleDelete = (lead: Lead) => {
    const leadId = lead.id;
    if (leadId === undefined || leadId === null) return;
    if (!leadPermission.canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to archive leads.",
        variant: "destructive",
      });
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the lead "${lead.name}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await deleteLeads(leadId);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Lead archived successfully." });
          }
        } catch (error: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(error, "Something went wrong while archiving."),
            variant: "destructive",
          });
        } finally {
          handleCloseModal();
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleUnarchive = (lead: Lead) => {
    const leadId = lead.id;
    if (leadId === undefined || leadId === null) return;
    if (!leadPermission.canDelete) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to unarchive leads.",
        variant: "destructive",
      });
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will unarchive the lead "${lead.name}".`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveLeads(leadId);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Lead unarchived successfully." });
            // Build date filter params - only include if both dates are selected
            const dateFilterParams: Record<string, string> = {};
            if (formattedStartDate && formattedEndDate) {
              dateFilterParams.follow_up_date_start = formattedStartDate;
              dateFilterParams.follow_up_date_end = formattedEndDate;
            }

            // Fetch leads again with current filters
            const hasArchived = statusFilter.includes("archived");
            const nonArchivedStatuses = statusFilter.filter(s => s !== "archived");

            fetchLeads({
              page: meta.page,
              pageSize,
              search: debouncedSearchQuery,
              ...(nonArchivedStatuses.length > 0 && { status: nonArchivedStatuses.join(",") }),
              ...(hasArchived && { is_archived: true }),
              ...(leadTypeFilter !== "all" && { lead_type: leadTypeFilter }),
              ...dateFilterParams,
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              sortBy: sortConfig.key ?? "",
              sortOrder: sortConfig.direction ?? "",
            });
          }
        } catch (error: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(error, "Something went wrong while unarchiving."),
            variant: "destructive",
          });
        } finally {
          handleCloseModal();
          setConfirmLoading(false);
        }
      },
    });
  };

  const toTitleCase = (input?: string | null) => {
    if (typeof input !== "string" || !input) return "";
    return input
      .toLowerCase()
      .split(/[\s_]+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Lead columns this is for desktop view
  const desktopColumns = [
    {
      header: "Customer Name",
      accessorKey: "name",
      sortable: true,
      cell: (lead: Lead) => (
        <div className="flex flex-col font-sans max-w-[200px] truncate">
          <div className="font-medium dark:text-slate-200 truncate">{lead.name}</div>
        </div>
      ),
    },
    {
      header: "Email Address",
      accessorKey: "email",
      cell: (lead: Lead) => (
        <div
          className="flex flex-col gap-1 font-sans max-w-[220px] truncate"
          title={lead.email || ""}
        >
          {lead.email && <div className="flex items-center text-sm truncate">{lead.email}</div>}
        </div>
      ),
      sortable: true,
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: (lead: Lead) => <StatusBadge status={lead.status} />,
      sortable: true,
    },
    {
      header: "Follow-up date",
      accessorKey: "follow_up_date",
      cell: (lead: Lead) => {
        const formatted = lead.follow_up_date ? formatDate(lead.follow_up_date) : "N/A";
        return <div className="flex flex-wrap gap-1">{formatted}</div>;
      },
      sortable: true,
    },
    {
      header: "Lead Type",
      accessorKey: "lead_type",
      cell: (lead: Lead) => (
        <div className="flex flex-wrap gap-1">
          {lead.lead_type ? toTitleCase(String(lead.lead_type)) : ""}
        </div>
      ),
      sortable: true,
    },
    {
      header: "Priority",
      accessorKey: "priority",
      cell: (lead: Lead) => <StatusBadge status={lead.priority} />,
      sortable: true,
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (lead: Lead) =>
        (() => {
          const canView = leadPermission.canView;
          const canEdit = leadPermission.canEdit;
          const canConvert = leadPermission.canConvert;
          const canDelete = leadPermission.canDelete;
          const hasRowActions =
            canView ||
            (canEdit &&
              !lead.is_archived &&
              lead.status !== "converted" &&
              lead.status !== "lost") ||
            (canConvert &&
              !lead.is_archived &&
              lead.status !== "converted" &&
              lead.status !== "lost") ||
            (canDelete && (!lead.is_archived || lead.is_archived));

          if (!hasRowActions) {
            return null;
          }

          const canEditLead =
            canEdit && !lead.is_archived && lead.status !== "converted" && lead.status !== "lost";
          const canConvertLead =
            canConvert &&
            !lead.is_archived &&
            lead.status !== "converted" &&
            lead.status !== "lost";
          const canArchiveLead =
            canDelete &&
            !hideDelete &&
            !lead.is_archived &&
            lead.status !== "converted" &&
            lead.status !== "lost";
          const canUnarchiveLead = canDelete && !hideDelete && lead.is_archived;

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
                    <DropdownMenuItem onClick={() => router.push(`/admin/leads/${lead.id}`)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {(canEditLead || canConvertLead || canArchiveLead || canUnarchiveLead) && (
                      <DropdownMenuSeparator />
                    )}
                  </>
                )}

                {canEditLead && (
                  <>
                    <DropdownMenuItem onClick={() => handleEdit(lead)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {(canConvertLead || canArchiveLead || canUnarchiveLead) && (
                      <DropdownMenuSeparator />
                    )}
                  </>
                )}

                {canConvertLead && (
                  <>
                    <DropdownMenuItem onClick={() => router.push(`/admin/leads/${lead.id}`)}>
                      <ArrowLeftRight className="mr-2 h-4 w-4" />
                      Convert to Customer
                    </DropdownMenuItem>
                    {(canArchiveLead || canUnarchiveLead) && <DropdownMenuSeparator />}
                  </>
                )}

                {canArchiveLead && (
                  <>
                    <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(lead)}>
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                    {canUnarchiveLead && <DropdownMenuSeparator />}
                  </>
                )}

                {canUnarchiveLead && (
                  <DropdownMenuItem onClick={() => handleUnarchive(lead)}>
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
  // Lead columns this is for mobile view
  const mobileColumns = [
    {
      header: "Customer",
      accessorKey: "customer",
      sortable: true,
      cell: (lead: Lead) => {
        const initials = lead.name
          ?.trim()
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((word: string) => word[0].toUpperCase())
          .join("");

        const canView = leadPermission.canView;
        const canEdit = leadPermission.canEdit;
        const canConvert = leadPermission.canConvert;
        const canDelete = leadPermission.canDelete;

        const hasRowActions =
          canView ||
          (canEdit && !lead.is_archived && lead.status !== "converted" && lead.status !== "lost") ||
          (canConvert &&
            !lead.is_archived &&
            lead.status !== "converted" &&
            lead.status !== "lost") ||
          canDelete;

        return (
          <div className="flex items-center justify-between gap-3 ">
            {/* LEFT: Initials + Name */}
            <div className="flex flex-wrap items-center gap-2 truncate">
              <span className="user-name">{initials}</span>

              <span className="font-medium truncate dark:text-slate-200 max-w-[200px]">
                {lead.name}
              </span>
            </div>

            {/* RIGHT: Actions */}
            {hasRowActions && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                  {canView && (
                    <DropdownMenuItem onClick={() => router.push(`/admin/leads/${lead.id}`)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                  )}

                  {canEdit &&
                    !lead.is_archived &&
                    lead.status !== "converted" &&
                    lead.status !== "lost" && (
                      <DropdownMenuItem onClick={() => handleEdit(lead)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                    )}

                  {canConvert &&
                    !lead.is_archived &&
                    lead.status !== "converted" &&
                    lead.status !== "lost" && (
                      <DropdownMenuItem onClick={() => router.push(`/admin/leads/${lead.id}`)}>
                        <ArrowLeftRight className="mr-2 h-4 w-4" />
                        Convert to Customer
                      </DropdownMenuItem>
                    )}

                  {canDelete && !lead.is_archived && (
                    <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(lead)}>
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  )}

                  {canDelete && lead.is_archived && (
                    <DropdownMenuItem onClick={() => handleUnarchive(lead)}>
                      <ArchiveRestore className="mr-2 h-4 w-4" />
                      Unarchive
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      },
    },
    {
      header: "Email Address",
      accessorKey: "email",
      cell: (lead: Lead) => (
        <div className="flex flex-col gap-1 font-sans max-w-[220px]" title={lead.email || ""}>
          {lead.email && (
            <div className="flex items-center gap-1 text-sm truncate email">
              <Mail className="h-4 w-4 text-gray-500 shrink-0" />
              <span className="truncate">{lead.email}</span>
            </div>
          )}
        </div>
      ),
      sortable: true,
    },
    {
      header: "Follow-up date",
      accessorKey: "follow_up_date",
      cell: (lead: Lead) => {
        const formatted = lead.follow_up_date ? formatDate(lead.follow_up_date) : "N/A";

        return (
          <div className="flex items-center gap-1 text-sm">
            <CalendarClock className="h-4 w-4 text-gray-500 shrink-0" />
            <span>{formatted}</span>
          </div>
        );
      },
      sortable: true,
    },

    {
      header: "Lead Type",
      accessorKey: "lead_type",
      cell: (lead: Lead) => (
        <div className="flex flex-wrap gap-1 text-sm">
          {lead.lead_type ? toTitleCase(String(lead.lead_type)) : ""}
        </div>
      ),
      sortable: true,
    },
    {
      header: "Status / Priority",
      accessorKey: "status_priority",
      cell: (lead: Lead) => (
        <div className="flex items-center gap-2 status-bag">
          <StatusBadge status={lead.status} />
          <StatusBadge status={lead.priority} />
        </div>
      ),
      sortable: false,
    },
  ];

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter([]);
    setLeadTypeFilter("all");
    setPriorityFilter("all");
    setFollowUpDateRange([null, null]);
  };

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Leads",
          actionLabel: leadPermission.canAdd ? "Add Lead" : undefined,
          onAction: leadPermission.canAdd ? handleAddNew : undefined,
          onResetFilters: resetFilters,
          extraActions: leadPermission.canView
            ? [
                {
                  ariaLabel: "Show lead capture QR",
                  icon: <QrCode className="h-6 w-6" />,
                  size: "icon",
                  variant: "outline",
                  className:
                    "rounded-full border-[#D8D6FF] bg-white text-[#131341] shadow-sm hover:bg-[#f4f2ff]",
                  onClick: () => setIsQrDialogOpen(true),
                },
              ]
            : [],
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search Leads...",
      value: searchQuery,
      onChange: setSearchQuery,
    },
    filterProps: [
      {
        type: "multiSelect",
        placeholder: "Select Status",
        label: "Status",
        value: statusFilter,
        onChange: (values: (string | number)[]) => {
          setStatusFilter(values);
          setParamFilter(false);
        },
        options: [
          { label: "New", value: "new" },
          { label: "Contacted", value: "contacted" },
          { label: "Follow Up Scheduled", value: "follow_up_scheduled" },
          { label: "On Hold", value: "on_hold" },
          { label: "Lost", value: "lost" },
          { label: "Converted", value: "converted" },
          { label: "Archived", value: "archived" },
        ],
      },
      {
        type: "dateRange",
        placeholder: "Select date range",
        label: "Follow-up date",
        startDate: followUpDateRange[0],
        endDate: followUpDateRange[1],
        onChange: setFollowUpDateRange,
      },
      {
        type: "select",
        placeholder: "Lead Type",
        label: "Lead Type",
        value: leadTypeFilter,
        onChange: setLeadTypeFilter,
        options: [
          { label: "All Type", value: "all" },
          { label: "Commercial", value: "commercial" },
          { label: "Residential", value: "residential" },
        ],
      },
      {
        type: "select",
        placeholder: "All Priorities",
        label: "Priority",
        value: priorityFilter,
        onChange: setPriorityFilter,
        options: [
          { label: "All Priority", value: "all" },
          { label: "Low", value: "low" },
          { label: "Medium", value: "medium" },
          { label: "High", value: "high" },
          { label: "Urgent", value: "urgent" },
        ],
      },
    ],
    paginationProps: {
      currentPage: meta.page,
      totalPages: meta.totalPages,
      setCurrentPage: page => {
        const dateFilterParams: Record<string, string> = {};
        if (formattedStartDate && formattedEndDate) {
          dateFilterParams.follow_up_date_start = formattedStartDate;
          dateFilterParams.follow_up_date_end = formattedEndDate;
        }

        const hasArchived = statusFilter.includes("archived");
        const nonArchivedStatuses = statusFilter.filter(s => s !== "archived");

        fetchLeads({
          page,
          pageSize,
          search: debouncedSearchQuery,
          ...(nonArchivedStatuses.length > 0 && { status: nonArchivedStatuses.join(",") }),
          ...(hasArchived && { is_archived: true }),
          ...(leadTypeFilter !== "all" && { lead_type: leadTypeFilter }),
          ...dateFilterParams,
          ...(priorityFilter !== "all" && { priority: priorityFilter }),
          sortBy: sortConfig.key ?? "",
          sortOrder: sortConfig.direction ?? "",
        });
      },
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

  // Handle form submission
  const handleFormSubmit = async (data: LeadSubmitPayload) => {
    try {
      setIsSubmitting(true);
      if (currentFormMode === "add") {
        await addLead(data as unknown as Lead);
      } else {
        if (data.id === undefined || data.id === null) {
          throw new Error("Lead ID is required to update.");
        }
        await editLead(data.id, data as unknown as Lead);
      }

      toast({
        title: "Success",
        description:
          currentFormMode === "add" ? "Lead created successfully." : "Lead updated successfully.",
      });

      // if (createdLead?.duplicate_warnings) {
      //   toast({
      //     title: "Duplicate Lead",
      //     description: createdLead.duplicate_warnings,
      //   });
      // }

      setShowLeadForm(false);
    } catch (error: unknown) {
      if (isDuplicateLeadApiError(error)) {
        toast({
          title: "Duplicate Lead",
          description: (
            <span>
              {error.message ?? "This lead may already exist."}{" "}
              <Link
                href={`/admin/leads/${error.existing_lead_id}`}
                className="font-medium text-blue-600 hover:underline"
              >
                View Lead
              </Link>
            </span>
          ),
          variant: "destructive",
          duration: 10000,
        });
      } else {
        toast({
          title: "Error",
          description: getErrorMessage(error, "Something went wrong while saving the lead."),
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };
  // const isMobile = typeof window !== "undefined" && window.innerWidth < 1024;
  // const columns = isMobile ? mobileColumns : desktopColumns;
  const content = (
    <>
      <FullScreenLoader isLoading={detailLoading || actionLoading} />
      {/* Leads Table */}
      {/* <DataTable
        columns={leadColumns}
        data={leads}
        emptyMessage="No leads found"
        isLoading={loading || exportLoading}
        isSearch={true}
        tableFilterProps={tableFilterProps}
        onRowClick={
          leadPermission.canView ? item => router.push(`/admin/leads/${item.id}`) : undefined
        }
        onSort={handleSort}
        sortConfig={sortConfig}
      /> */}
      {/* Desktop Table */}
      <div className="hidden lg:block">
        <DataTable
          columns={desktopColumns}
          data={leads}
          emptyMessage="No leads found"
          isLoading={loading || exportLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            leadPermission.canView ? item => router.push(`/admin/leads/${item.id}`) : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>

      {/* Mobile Table */}
      <div className="block lg:hidden">
        <DataTable
          columns={mobileColumns}
          data={leads}
          emptyMessage="No leads found"
          isLoading={loading || exportLoading}
          isSearch={true}
          tableFilterProps={tableFilterProps}
          onRowClick={
            leadPermission.canView ? item => router.push(`/admin/leads/${item.id}`) : undefined
          }
        />
      </div>

      {/* Lead Form */}
      {showLeadForm &&
        ((currentFormMode === "add" && leadPermission.canAdd) ||
          (currentFormMode === "edit" && leadPermission.canEdit)) && (
          <LeadForm
            key={selectedLead?.id || formKey}
            isOpen={showLeadForm}
            onClose={() => setShowLeadForm(false)}
            mode={currentFormMode}
            leadData={selectedLead}
            onSubmit={handleFormSubmit}
            isSubmitting={isSubmitting}
          />
        )}

      {/* Delete Confirmation Modal */}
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

      {leadPermission.canView && (
        <LeadQrDialog open={isQrDialogOpen} onOpenChange={setIsQrDialogOpen} />
      )}
    </>
  );

  return hideHeader ? content : <MainLayout>{content}</MainLayout>;
}

export default function Leads() {
  return (
    <PermissionGuardWrapper module="leads" action="view">
      <Suspense fallback={<div>Loading...</div>}>
        <LeadsContent />
      </Suspense>
    </PermissionGuardWrapper>
  );
}
