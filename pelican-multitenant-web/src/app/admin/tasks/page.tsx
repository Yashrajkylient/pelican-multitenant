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
import { formatDate, getErrorMessage, mapSortKeyToApiKey } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";

import BulkActionDialog from "@/components/tasks/BulkActionDialog";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "@/components/ui/StatusBadge";
import type { Task } from "@/types/taskTypes";
import TaskForm, { type TaskSubmitPayload } from "@/components/tasks/TaskForm";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import { useTaskStore } from "@/store/useTaskStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import type { ConfirmModalState } from "@/types/uiTypes";
import ConflictAlertModal, {
  type TimeSlotConflictInfo,
} from "@/components/ui/conflict-alert-modal";

interface TasksContentProps {
  hideHeader?: boolean;
  hideDelete?: boolean;
  hideCheckbox?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
  eventDate?: Date | null;
}

function TasksContent(props: TasksContentProps = {}) {
  const embed = useDashboardEmbedOptions();
  const hideHeader = props.hideHeader ?? embed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? embed?.hideDelete ?? false;
  const onAddButtonClick = props.onAddButtonClick ?? embed?.onAddButtonClick;
  const hideCheckbox = props.hideCheckbox ?? embed?.hideCheckbox ?? false;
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
    unarchiveTask,
    saveTaskAsTemplate,
  } = useTaskStore();

  const { tenantUsers, fetchTenantUsers } = useTenantUserStore();

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictInfo, setConflictInfo] = useState<TimeSlotConflictInfo | null>(null);
  const [conflictSubmitting, setConflictSubmitting] = useState(false);
  const conflictPendingPayloadRef = useRef<TaskSubmitPayload | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const prevPageSizeRef = useRef(pageSize);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<(string | number)[]>([]);
  const taskPermission = useModulePermissions("tasks");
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
    await exportToCSV(params, "tasks", "tasks");
    setExportLoading(false);
  };

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
  }, [fetchTenantUsers]);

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
      priorityFilter !== "all"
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
      ...(priorityFilter !== "all" && { priority: priorityFilter }),
      ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
      sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
      sortOrder: sortConfig.direction ?? "",
    };

    // If export — remove pagination + add extra param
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
    sortConfig,
    pageSize,
    isExport,
    fetchTasks,
    meta.page,
  ]);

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

  const handleAddNew = useCallback(() => {
    if (!taskPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add tasks.",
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

  const handleEdit = async (task: Task) => {
    if (!taskPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit tasks.",
        variant: "destructive",
      });
      return;
    }
    setEditingTask(task);
    setShowTaskForm(true);
  };

  const handleCloseTask = () => {
    setEditingTask(null);
    setShowTaskForm(false);
  };

  const handleSaveAsTemplate = async (task: Task) => {
    try {
      if (!task?.id) return;

      await saveTaskAsTemplate(task.id);

      toast({
        title: "Success",
        description: "Task saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save task as template."),
        variant: "destructive",
      });
    }
  };

  const handleFormSubmit = async (data: TaskSubmitPayload) => {
    if (editingTask && !taskPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit tasks.",
        variant: "destructive",
      });
      return;
    }

    if (!editingTask && !taskPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add tasks.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (editingTask) {
        const taskPayload: Partial<Task> = {
          ...data,
          project_id: data.project_id,
          customer_id: data.customer_id,
          template_id: data.template_id,
          milestone_id: data.milestone_id,
          visit_id: data.visit_id,
          assignees: data.assignees?.map(id => ({ user_id: id, name: "" })),
          notes: data.notes,
          attachments: undefined,
        };
        await editTask(editingTask.id!, taskPayload);
        toast({ title: "Success", description: "Task updated successfully." });
      } else {
        await addTask(data as unknown as import("@/schemas/taskValidation").TaskFormValues);
        toast({ title: "Success", description: "Task created successfully." });
      }
      // Refetch tasks after add/edit
      fetchTasks({
        page: meta.page,
        pageSize: meta.limit,
        search: debouncedSearchQuery,
        ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...(priorityFilter !== "all" && { priority: priorityFilter }),
        ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
        sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
        sortOrder: sortConfig.direction ?? "",
      });
      setShowTaskForm(false);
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
            String(conflict.conflict_type ?? "task") === "visit" ? "Visit" : "Task"
          } “${conflictingTitle}” at this time and date. What would you like to do?`,
        });
        setConflictModalOpen(true);
      } else {
        const message = getErrorMessage(error, "Something went wrong while saving the task.");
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

  const handleBulkAction = (selectedIds: (string | number)[]) => {
    if (!taskPermission.canChangeStatus && !taskPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to perform bulk actions.",
        variant: "destructive",
      });
      return;
    }
    setSelectedTasks(selectedIds);
    setBulkDialogOpen(true);
  };

  const resetFilters = () => {
    setSearchQuery("");
    setAssigneeFilter("all");
    setPriorityFilter("all");
    setStatusFilter("all");
  };

  const formatAssigneeNames = (names: string[]) => {
    if (!names || names.length === 0) return "N/A";
    const visible = names.slice(0, 2);
    const remaining = names.length - visible.length;
    return remaining > 0 ? `${visible.join(", ")} +${remaining} more` : visible.join(", ");
  };
  const formatAssigneeNamesMobile = (names: string[]) => {
    if (!names || names.length === 0) return "N/A";
    const visible = names.slice(0, 1);
    const remaining = names.length - visible.length;
    return remaining > 0 ? `${visible.join(", ")} and ${remaining} others` : visible.join(", ");
  };

  // Common function for archive confirmation
  const handleArchiveConfirm = (task: Task) => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the task "${task.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeTask(task.id!);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({
              title: "Success",
              description: "Task archived successfully.",
            });
            // Refetch tasks
            fetchTasks({
              page: meta.page,
              pageSize: meta.limit,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
              sortOrder: sortConfig.direction ?? "",
            });
          }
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
  const handleUnarchiveConfirm = (task: Task) => {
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
            toast({
              title: "Success",
              description: "Task unarchived successfully.",
            });
            // Refetch tasks after unarchive
            fetchTasks({
              page: meta.page,
              pageSize: meta.limit,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
              sortOrder: sortConfig.direction ?? "",
            });
          }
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
      cell: (task: Task) => (
        <div className="flex flex-col font-sans max-w-[200px] truncate">
          <div className="font-medium dark:text-slate-200 truncate">{task.title || "N/A"}</div>
        </div>
      ),
    },
    {
      header: "Assignees",
      accessorKey: "assignees",
      // sortable: true,
      cell: (task: Task) => {
        const names: string[] = Array.isArray(task.assignees)
          ? task.assignees
              .map(assignee => assignee?.name)
              .filter((name: string | undefined): name is string => Boolean(name))
          : [];
        return formatAssigneeNames(names);
      },
    },
    {
      header: "Project Title",
      accessorKey: "project_title",
      sortable: true,
      cell: (task: Task) => <span>{task.project_title ? task.project_title : "N/A"}</span>,
    },
    {
      header: "Due Date",
      accessorKey: "due_date",
      sortable: true,
      cell: (task: Task) => (task.due_date ? formatDate(task.due_date) : "N/A"),
    },
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (task: Task) => <StatusBadge status={task.status ?? ""} />,
    },
    {
      header: "Priority",
      accessorKey: "priority",
      sortable: true,
      cell: (task: Task) => <StatusBadge status={task.priority ?? ""} />,
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (task: Task) =>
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
                    <DropdownMenuItem onClick={() => router.push(`/admin/tasks/${task.id}`)}>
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
                {!hideDelete && !task.is_archived && canDelete && (
                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => handleArchiveConfirm(task)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}

                {canView && (
                  <DropdownMenuItem onClick={() => handleSaveAsTemplate(task)}>
                    <Bookmark className="mr-2 h-4 w-4" />
                    Save as Template
                  </DropdownMenuItem>
                )}

                {/* Unarchive */}
                {!hideDelete && task.is_archived && taskPermission.canDelete && (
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
      header: "Task",
      accessorKey: "task_combined",
      sortable: true,
      cell: (task: Task) => {
        const canView = taskPermission.canView;
        const canEdit = taskPermission.canEdit;
        const canDelete = taskPermission.canDelete;

        const hasActions = canView || canEdit || canDelete;

        const names: string[] = Array.isArray(task.assignees)
          ? task.assignees
              .map(assignee => assignee?.name)
              .filter((name: string | undefined): name is string => Boolean(name))
          : [];

        return (
          <div className="">
            {/* LEFT CONTENT */}
            <div className="justify-between w-full flex text-sm text-slate-800">
              {/* Task Title */}
              <div className="max-w-[200px] font-semibold truncate text-base text-slate-1000">
                {task.title || "N/A"}
              </div>
              <div>
                {hasActions && (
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
                          <DropdownMenuItem onClick={() => router.push(`/admin/tasks/${task.id}`)}>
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
                      {!hideDelete && !task.is_archived && canDelete && (
                        <DropdownMenuItem
                          className="text-red-600"
                          onClick={() => {
                            setConfirmModal({
                              isOpen: true,
                              title: "Are you sure?",
                              message: `This will archive the task "${task.title}".`,
                              confirmText: "Archive",
                              variant: "destructive",
                              onConfirm: async () => {
                                setConfirmLoading(true);
                                try {
                                  const err = await removeTask(task.id!);
                                  if (err) {
                                    toast({
                                      title: "Error",
                                      description: err,
                                      variant: "destructive",
                                    });
                                  } else {
                                    toast({
                                      title: "Success",
                                      description: "Task archived successfully.",
                                    });
                                  }
                                  // Refetch tasks
                                  fetchTasks({
                                    page: meta.page,
                                    pageSize: meta.limit,
                                    search: debouncedSearchQuery,
                                    ...(statusFilter !== "all" &&
                                      statusFilter !== "archived" && { status: statusFilter }),
                                    ...(statusFilter === "archived" && { is_archived: true }),
                                    ...(priorityFilter !== "all" && { priority: priorityFilter }),
                                    ...(assigneeFilter !== "all" && {
                                      assignee_id: assigneeFilter,
                                    }),
                                    sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
                                    sortOrder: sortConfig.direction ?? "",
                                  });
                                } catch (err: unknown) {
                                  toast({
                                    title: "Error",
                                    description:
                                      err instanceof Error
                                        ? err.message
                                        : "Something went wrong while archiving.",
                                    variant: "destructive",
                                  });
                                } finally {
                                  setConfirmLoading(false);
                                  handleCloseModal();
                                }
                              },
                            });
                          }}
                        >
                          <Archive className="mr-2 h-4 w-4" />
                          Archive
                        </DropdownMenuItem>
                      )}

                      {canView && (
                        <DropdownMenuItem onClick={() => handleSaveAsTemplate(task)}>
                          <Bookmark className="mr-2 h-4 w-4" />
                          Save as Template
                        </DropdownMenuItem>
                      )}

                      {/* Unarchive */}
                      {!hideDelete && task.is_archived && taskPermission.canDelete && (
                        <DropdownMenuItem
                          onClick={() => {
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
                                    toast({
                                      title: "Error",
                                      description: err,
                                      variant: "destructive",
                                    });
                                  } else {
                                    toast({
                                      title: "Success",
                                      description: "Task unarchived successfully.",
                                    });
                                  }
                                  // Refetch tasks after unarchive
                                  fetchTasks({
                                    page: meta.page,
                                    pageSize: meta.limit,
                                    search: debouncedSearchQuery,
                                    ...(statusFilter !== "all" &&
                                      statusFilter !== "archived" && { status: statusFilter }),
                                    ...(statusFilter === "archived" && { is_archived: true }),
                                    ...(priorityFilter !== "all" && { priority: priorityFilter }),
                                    ...(assigneeFilter !== "all" && {
                                      assignee_id: assigneeFilter,
                                    }),
                                    sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
                                    sortOrder: sortConfig.direction ?? "",
                                  });
                                } catch (err: unknown) {
                                  toast({
                                    title: "Error",
                                    description:
                                      err instanceof Error
                                        ? err.message
                                        : "Something went wrong while unarchiving.",
                                    variant: "destructive",
                                  });
                                } finally {
                                  setConfirmLoading(false);
                                  handleCloseModal();
                                }
                              },
                            });
                          }}
                        >
                          <ArchiveRestore className="mr-2 h-4 w-4" />
                          Unarchive
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </div>
            <div className="flex items-center text-sm">
              {/* Assignees */}
              <div className="truncate max-w-[300px]">
                {formatAssigneeNamesMobile(names)} &nbsp; | &nbsp;
                {task.project_title || "N/A"}
              </div>
            </div>
            {/* RIGHT ACTIONS */}
          </div>
        );
      },
    },
    {
      header: "Details",
      accessorKey: "details",
      cell: (task: Task) => (
        <div className="flex justify-between gap-2">
          <div className="flex items-center gap-2">
            <StatusBadge status={task.status ?? ""} />
            <StatusBadge status={task.priority ?? ""} />
          </div>
          <span className="text-sm text-slate-700">
            {task.due_date ? formatDate(task.due_date) : "N/A"}
          </span>
        </div>
      ),
    },
  ];
  const tableFilterProps: TableFilterProps = {
    pageTitleobj: hideHeader
      ? null
      : {
          title: "Tasks",
          actionLabel: taskPermission.canAdd ? "Add Task" : undefined,
          onAction: taskPermission.canAdd ? handleAddNew : undefined,
          onResetFilters: resetFilters,
          extraActions: [],
        },
    onResetFilters: hideHeader ? resetFilters : undefined,
    searchProps: { placeholder: "Search Tasks...", value: searchQuery, onChange: setSearchQuery },
    filterProps: [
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
          sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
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
          emptyMessage="No tasks found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          selectable={!hideCheckbox && (taskPermission.canChangeStatus || taskPermission.canEdit)}
          onBulkAction={handleBulkAction}
          onCancelBulk={() => {}}
          onRowClick={
            taskPermission.canView ? item => router.push(`/admin/tasks/${item.id}`) : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      </div>
      <div className="block lg:hidden">
        <DataTable
          columns={taskColumnsMobile}
          data={tasks}
          emptyMessage="No tasks found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          selectable={!hideCheckbox && (taskPermission.canChangeStatus || taskPermission.canEdit)}
          onBulkAction={handleBulkAction}
          onCancelBulk={() => {}}
          onRowClick={
            taskPermission.canView ? item => router.push(`/admin/tasks/${item.id}`) : undefined
          }
        />
      </div>

      {showTaskForm &&
        ((editingTask && taskPermission.canEdit) || (!editingTask && taskPermission.canAdd)) && (
          <TaskForm
            isOpen={showTaskForm}
            onClose={handleCloseTask}
            onSubmit={handleFormSubmit}
            projectId={editingTask?.project_id}
            initialData={editingTask}
            isSubmitting={isSubmitting}
            context="task"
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

      {bulkDialogOpen && (taskPermission.canChangeStatus || taskPermission.canEdit) && (
        <BulkActionDialog
          isOpen={bulkDialogOpen}
          onClose={() => setBulkDialogOpen(false)}
          tenantUsers={tenantUsers
            .filter(user => user.id !== undefined)
            .map(user => ({ id: user.id!, name: user.name }))}
          tenantLoading={false}
          selectedTaskIds={selectedTasks.map(id => Number(id))}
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
            if (editingTask) {
              const taskPayload: Partial<Task> & { proceed_anyway: true } = {
                ...(payload as unknown as Partial<Task>),
                proceed_anyway: true,
                assignees: payload.assignees?.map(id => ({ user_id: id, name: "" })),
                attachments: undefined,
              };
              await editTask(editingTask.id!, taskPayload as unknown as Partial<Task>);
              toast({ title: "Success", description: "Task updated successfully." });
            } else {
              await addTask({ ...payload, proceed_anyway: true } as unknown as Parameters<
                typeof addTask
              >[0] & {
                proceed_anyway: true;
              });
              toast({ title: "Success", description: "Task created successfully." });
            }

            fetchTasks({
              page: meta.page,
              pageSize: meta.limit,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(assigneeFilter !== "all" && { assignee_id: assigneeFilter }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "tasks"),
              sortOrder: sortConfig.direction ?? "",
            });
            setConflictModalOpen(false);
            setConflictInfo(null);
            conflictPendingPayloadRef.current = null;
            setShowTaskForm(false);
          } catch (e: unknown) {
            toast({
              title: "Error",
              description: getErrorMessage(e, "Something went wrong"),
              variant: "destructive",
            });
          } finally {
            setConflictSubmitting(false);
          }
        }}
        onGoBackAndEdit={() => setConflictModalOpen(false)}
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

export default function Tasks() {
  return (
    <PermissionGuardWrapper module="tasks" action="view">
      <TasksContent />
    </PermissionGuardWrapper>
  );
}
