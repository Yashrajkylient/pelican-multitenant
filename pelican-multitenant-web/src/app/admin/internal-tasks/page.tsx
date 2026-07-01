"use client";

import { Archive, ArchiveRestore, Edit, Eye, MoreHorizontal } from "lucide-react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import InternalTaskForm from "@/components/internalTasks/InternalTaskForm";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "@/components/ui/StatusBadge";
import { exportToCSV } from "@/services/commonService";
import { formatDate, getErrorMessage } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useInternalTaskStore } from "@/store/useInternalTaskStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import type { InternalTask } from "@/types/internalTaskTypes";
import type { InternalTaskFormValues } from "@/schemas/internalTaskValidation";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import type { ConfirmModalState } from "@/types/uiTypes";

interface InternalTasksContentProps {
  hideHeader?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
  eventDate?: Date | null;
}

function InternalTasksContent(props: InternalTasksContentProps = {}) {
  const embed = useDashboardEmbedOptions();
  const hideHeader = props.hideHeader ?? embed?.hideHeader ?? false;
  const onAddButtonClick = props.onAddButtonClick ?? embed?.onAddButtonClick;
  const eventDate = props.eventDate ?? embed?.eventDate;
  const router = useRouter();
  const {
    tasks,
    meta,
    loading,
    detailLoading,
    actionLoading,
    fetchTasks,
    addTask,
    editTask,
    removeTask,
    fetchTaskById,
    categories,
    fetchCategories,
    unarchiveTask,
  } = useInternalTaskStore();
  const { tenantUsers, fetchTenantUsers } = useTenantUserStore();
  const taskPermission = useModulePermissions("internal_tasks");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [editingTask, setEditingTask] = useState<InternalTask | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const prevPageSizeRef = useRef(pageSize);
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
    await exportToCSV(params, "internal-tasks", "internal_tasks");
    setExportLoading(false);
  };

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
    if (categories.length === 0) {
      fetchCategories();
    }
  }, [fetchTenantUsers, fetchCategories, categories.length]);

  // Fetch tasks
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    // Reset to page 1 when pageSize changes to avoid invalid page numbers
    const pageSizeChanged = prevPageSizeRef.current !== pageSize;
    const pageToFetch =
      pageSizeChanged ||
      debouncedSearchQuery ||
      statusFilter !== "all" ||
      assigneeFilter !== "all" ||
      priorityFilter !== "all" ||
      categoryFilter !== "all"
        ? 1
        : meta.page;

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
      ...(priorityFilter !== "all" && { priority: priorityFilter }),
      ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
      ...(categoryFilter !== "all" && { category_id: categoryFilter }),
      sortBy: sortConfig.key ?? "",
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
      fetchTasks(params);
    }
  }, [
    debouncedSearchQuery,
    statusFilter,
    assigneeFilter,
    priorityFilter,
    categoryFilter,
    sortConfig,
    pageSize,
    isExport,
    fetchTasks,
    meta.page,
  ]);

  const handleAddNew = useCallback(() => {
    if (!taskPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add internal tasks.",
        variant: "destructive",
      });
      return;
    }
    setShowTaskForm(true);
  }, [taskPermission.canAdd]);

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

  const handleEdit = async (task: InternalTask) => {
    if (!taskPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit internal tasks.",
        variant: "destructive",
      });
      return;
    }
    try {
      const taskData = await fetchTaskById(task.id as number);
      setEditingTask(taskData);
      setShowTaskForm(true);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to load task data");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleCloseTask = () => {
    setEditingTask(null);
    setShowTaskForm(false);
  };

  const handleFormSubmit = async (data: InternalTaskFormValues) => {
    try {
      if (editingTask && !taskPermission.canEdit) {
        toast({
          title: "Insufficient permissions",
          description: "You do not have permission to edit internal tasks.",
          variant: "destructive",
        });
        return;
      }
      if (!editingTask && !taskPermission.canAdd) {
        toast({
          title: "Insufficient permissions",
          description: "You do not have permission to add internal tasks.",
          variant: "destructive",
        });
        return;
      }

      setIsSubmitting(true);
      if (editingTask) {
        await editTask(editingTask.id!, data);
        toast({ title: "Success", description: "Internal task updated successfully." });
      } else {
        await addTask(data);
        toast({ title: "Success", description: "Internal task created successfully." });
      }
      setShowTaskForm(false);
      setEditingTask(null);
      const pageToFetch =
        debouncedSearchQuery ||
        statusFilter !== "all" ||
        assigneeFilter !== "all" ||
        priorityFilter !== "all" ||
        categoryFilter !== "all"
          ? 1
          : meta.page;
      await fetchTasks({
        page: pageToFetch,
        pageSize,
        search: debouncedSearchQuery,
        ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...(priorityFilter !== "all" && { priority: priorityFilter }),
        ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
        ...(categoryFilter !== "all" && { category_id: categoryFilter }),
        sortBy: sortConfig.key ?? "",
        sortOrder: sortConfig.direction ?? "",
      });
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setAssigneeFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
    setCategoryFilter("all");
  };

  const formatAssigneeNames = (names: string[]) => {
    if (!names || names.length === 0) return "N/A";
    const visible = names.slice(0, 2);
    const remaining = names.length - visible.length;
    return remaining > 0 ? `${visible.join(", ")} +${remaining} more` : visible.join(", ");
  };

  // Common function for archive confirmation
  const handleArchiveConfirm = (task: InternalTask) => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the internal task "${task.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeTask(task.id!);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Task archived successfully." });
          }
          // Refetch tasks after archive
          const pageToFetch =
            debouncedSearchQuery ||
            statusFilter !== "all" ||
            assigneeFilter !== "all" ||
            priorityFilter !== "all" ||
            categoryFilter !== "all"
              ? 1
              : meta.page;
          await fetchTasks({
            page: pageToFetch,
            pageSize,
            search: debouncedSearchQuery,
            ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
            ...(statusFilter === "archived" && { is_archived: true }),
            ...(priorityFilter !== "all" && { priority: priorityFilter }),
            ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
            ...(categoryFilter !== "all" && { category_id: categoryFilter }),
            sortBy: sortConfig.key ?? "",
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
  const handleUnarchiveConfirm = (task: InternalTask) => {
    setConfirmModal({
      isOpen: true,
      title: "Unarchive Task",
      message: `Are you sure you want to unarchive "${task.title}"?`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveTask(task.id!);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Internal task unarchived successfully." });
          }
          // Refetch tasks after unarchive
          const pageToFetch =
            debouncedSearchQuery ||
            statusFilter !== "all" ||
            assigneeFilter !== "all" ||
            priorityFilter !== "all" ||
            categoryFilter !== "all"
              ? 1
              : meta.page;
          await fetchTasks({
            page: pageToFetch,
            pageSize,
            search: debouncedSearchQuery,
            ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
            ...(statusFilter === "archived" && { is_archived: true }),
            ...(priorityFilter !== "all" && { priority: priorityFilter }),
            ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
            ...(categoryFilter !== "all" && { category_id: categoryFilter }),
            sortBy: sortConfig.key ?? "",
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

  const taskColumns = [
    {
      header: "Title",
      accessorKey: "title",
      sortable: true,
      cell: (task: InternalTask) => (
        <div className="flex flex-col font-sans max-w-[200px] truncate">
          <div className="font-medium dark:text-slate-200 truncate">{task.title || "N/A"}</div>
        </div>
      ),
    },
    {
      header: "Category",
      accessorKey: "category",
      sortable: true,
      cell: (task: InternalTask) => <span>{task.category?.name || "N/A"}</span>,
    },
    {
      header: "Assignees",
      accessorKey: "assignees",
      cell: (task: InternalTask) => {
        const assignees = task.assignee_details ?? [];
        const names: string[] = Array.isArray(assignees)
          ? assignees
              .map(assignee => assignee?.name)
              .filter((name: string | undefined): name is string => Boolean(name))
          : [];
        return formatAssigneeNames(names);
      },
    },
    {
      header: "Start Date",
      accessorKey: "start_date",
      sortable: true,
      cell: (task: InternalTask) => (task.start_date ? formatDate(task.start_date) : "N/A"),
    },
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (task: InternalTask) => <StatusBadge status={task.status ?? ""} />,
    },
    {
      header: "Priority",
      accessorKey: "priority",
      sortable: true,
      cell: (task: InternalTask) => <StatusBadge status={task.priority ?? ""} />,
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (task: InternalTask) =>
        (() => {
          const canView = taskPermission.canView;
          const canEdit = taskPermission.canEdit;
          const canDelete = taskPermission.canDelete;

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
                    <DropdownMenuItem
                      onClick={() => router.push(`/admin/internal-tasks/${task.id}`)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {(canEdit || canDelete) && <DropdownMenuSeparator />}
                  </>
                )}

                {canEdit && !task.is_archived && (
                  <>
                    <DropdownMenuItem onClick={() => handleEdit(task)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {canDelete && <DropdownMenuSeparator />}
                  </>
                )}

                {/* Archive (formerly Delete) */}
                {!task.is_archived && canDelete && (
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => handleArchiveConfirm(task)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}

                {/* Unarchive */}
                {task.is_archived && canDelete && (
                  <DropdownMenuItem onClick={() => handleUnarchiveConfirm(task)}>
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
  const taskColumnsMobile = [
    {
      header: "Title",
      accessorKey: "title",
      sortable: true,
      cell: (task: InternalTask) => {
        const canView = taskPermission.canView;
        const canEdit = taskPermission.canEdit;
        const canDelete = taskPermission.canDelete;

        return (
          <div className="flex items-center justify-between gap-3">
            {/* LEFT: Title */}
            <div className="flex flex-col min-w-0 max-w-[260px]">
              <span className="font-medium truncate dark:text-slate-200 max-w-[200px]">
                {task.title || "N/A"}
              </span>
            </div>

            {/* RIGHT: Actions */}
            {(canView || canEdit || canDelete) && (
              <div className="flex-shrink-0">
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
                          onClick={() => router.push(`/admin/internal-tasks/${task.id}`)}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        {(canEdit || canDelete) && <DropdownMenuSeparator />}
                      </>
                    )}

                    {canEdit && !task.is_archived && (
                      <>
                        <DropdownMenuItem onClick={() => handleEdit(task)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        {canDelete && <DropdownMenuSeparator />}
                      </>
                    )}

                    {!task.is_archived && canDelete && (
                      <DropdownMenuItem
                        className="text-red-600"
                        onClick={() => handleArchiveConfirm(task)}
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        Archive
                      </DropdownMenuItem>
                    )}

                    {task.is_archived && canDelete && (
                      <DropdownMenuItem onClick={() => handleUnarchiveConfirm(task)}>
                        <ArchiveRestore className="mr-2 h-4 w-4" />
                        Unarchive
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
        );
      },
    },

    {
      header: "Category / Assignees",
      accessorKey: "category_assignees",
      sortable: false,
      cell: (task: InternalTask) => {
        const assignees = task.assignee_details ?? [];
        const names: string[] = Array.isArray(assignees)
          ? assignees
              .map(assignee => assignee?.name)
              .filter((name: string | undefined): name is string => Boolean(name))
          : [];

        return (
          <div className="flex flex-col gap-1 max-w-[220px]">
            {/* Category */}
            <div className="flex flex-col">
              <span className="font-medium text-sm text-slate-1000 truncate">
                {task.category?.name || "N/A"}
              </span>
            </div>

            {/* Assignees */}
            <div className="flex flex-col">
              <span className="text-sm text-slate-800 truncate">{formatAssigneeNames(names)}</span>
            </div>
          </div>
        );
      },
    },

    {
      header: "Start / Status / Priority",
      accessorKey: "start_status_priority",
      sortable: false,
      cell: (task: InternalTask) => (
        <div className="flex justify-between gap-2">
          {/* Status */}
          <div className="flex items-center gap-2">
            <StatusBadge status={task.status ?? ""} />

            {/* Priority */}

            <StatusBadge status={task.priority ?? ""} />
          </div>
          {/* Start Date */}
          <div className="text-sm text-slate-700">
            {task.start_date ? formatDate(task.start_date) : "N/A"}
          </div>
        </div>
      ),
    },
  ];

  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Internal Tasks",
          actionLabel: taskPermission.canAdd ? "Add Internal Task" : undefined,
          onAction: taskPermission.canAdd ? handleAddNew : undefined,
          onResetFilters: resetFilters,
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search Internal Tasks...",
      value: searchQuery,
      onChange: setSearchQuery,
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Categories",
        label: "Category",
        value: categoryFilter,
        onChange: setCategoryFilter,
        options: [
          { label: "All Categories", value: "all" },
          ...categories.map(category => ({
            value: Number(category.id),
            label: category.name,
          })),
        ],
      },
      {
        type: "select",
        placeholder: "All Assignees",
        label: "Assignee To",
        value: assigneeFilter,
        onChange: setAssigneeFilter,
        options: [
          { label: "All Assignees", value: "all" },
          ...tenantUsers.map(user => ({
            value: Number(user.id),
            label: user.name,
          })),
        ],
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
      {
        type: "select",
        placeholder: "All Priorities",
        label: "Priority",
        value: priorityFilter,
        onChange: setPriorityFilter,
        options: [
          { label: "All Priorities", value: "all" },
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
      setCurrentPage: page =>
        fetchTasks({
          page,
          pageSize,
          search: debouncedSearchQuery,
          ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
          ...(statusFilter === "archived" && { is_archived: true }),
          ...(priorityFilter !== "all" && { priority: priorityFilter }),
          ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
          ...(categoryFilter !== "all" && { category_id: categoryFilter }),
          sortBy: sortConfig.key ?? "",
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
          columns={taskColumns}
          data={tasks}
          emptyMessage="No internal tasks found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          onRowClick={
            taskPermission.canView
              ? item => router.push(`/admin/internal-tasks/${item.id}`)
              : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>

      {/* Mobile Table */}
      <div className="block lg:hidden">
        <DataTable
          columns={taskColumnsMobile}
          data={tasks}
          emptyMessage="No internal tasks found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          onRowClick={
            taskPermission.canView
              ? item => router.push(`/admin/internal-tasks/${item.id}`)
              : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>

      {showTaskForm && (
        <InternalTaskForm
          isOpen={showTaskForm}
          onClose={handleCloseTask}
          onSubmit={handleFormSubmit}
          initialData={editingTask}
          isSubmitting={isSubmitting}
          eventDate={eventDate}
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
    </>
  );

  return hideHeader ? content : <MainLayout>{content}</MainLayout>;
}

export default function InternalTasks() {
  return (
    <PermissionGuardWrapper module="internal_tasks" action="view">
      <InternalTasksContent />
    </PermissionGuardWrapper>
  );
}
