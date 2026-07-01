import "react-datepicker/dist/react-datepicker.css";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Filter, MoreVertical, Plus, SquareCheckBig } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, convertToDatePickerFormat, getStatusColor, getErrorMessage } from "@/lib/utils";
import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";

import ActivityTypeModal from "@/components/dashboard/ActivityTypeModal";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import DatePicker from "react-datepicker";
import { MODULE_PERMISSIONS } from "@/config/modulePermissions";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import SiteVisitForm from "@/components/siteVisits/SiteVisitForm";
import StatusBadge from "@/components/ui/StatusBadge";
import TaskForm from "@/components/tasks/TaskForm";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import { useSettingsStore } from "@/store/useSettingsStore";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { useSession } from "next-auth/react";

type SiteVisitFormSubmitData = Parameters<
  NonNullable<ComponentProps<typeof SiteVisitForm>["onSubmit"]>
>[0];
type TaskFormSubmitData = Parameters<NonNullable<ComponentProps<typeof TaskForm>["onSubmit"]>>[0];

interface Task {
  id: number;
  name: string;
  status?: string;
}
interface Visit {
  id: number;
  name: string;
  status: string;
  tasks: Task[];
}
interface Activity {
  id: number;
  title: string;
  status: string;
  progress: number;
  date: string;
  visits: Visit[];
  standalone_tasks?: Task[];
}
interface ActivityTrackerProps {
  readonly activities: readonly Activity[];
  readonly onRefresh?: () => void;
  readonly onFilterChange?: (filters?: {
    date?: string;
    status?: string;
    assignee_id?: string;
  }) => void;
  readonly onLoadMore?: (filters?: {
    date?: string;
    status?: string;
    assignee_id?: string;
  }) => void;
  readonly hasMore?: boolean;
  readonly isLoadingMore?: boolean;
  readonly isLoading?: boolean;
}

export type NavigateType = "visit" | "task";

export type NavigateIds = {
  projectId?: number;
  visitId?: number;
  taskId?: number;
};

export type NavigateFn = (type: NavigateType, ids: NavigateIds) => void;
interface TaskItemProps {
  readonly task: Readonly<Task>;
  readonly activityId: number;
  readonly visitId: number;
  readonly onTaskComplete: (task: Task, checked: boolean) => void;
  readonly canEditTask: boolean;
  readonly onNavigate: NavigateFn;
}

function TaskItem({
  task,
  activityId,
  visitId,
  onTaskComplete,
  canEditTask,
  onNavigate,
}: Readonly<TaskItemProps>) {
  const statusKey = (task.status || "pending").toLowerCase().replace(/\s+/g, "-");
  // Color the left border by TASK status, not visit status
  const borderColor = getStatusColor(statusKey, "border");
  return (
    <AccordionItem
      key={task.id}
      value={`task-${activityId}-${visitId}-${task.id}`}
      className={cn("border-0 border-l-2 bg-[#F7F9FD] px-3 py-2", borderColor)}
    >
      <div
        className="flex items-start justify-between cursor-pointer"
        onClick={() =>
          onNavigate("task", {
            projectId: activityId,
            visitId,
            taskId: task.id,
          })
        }
      >
        <div className="flex-1 text-left">
          <span className="text-xs text-gray-500">Task</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700 truncate" title={task.name}>
              {task.name}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {canEditTask && (
            <label className="flex items-center gap-2 cursor-pointer">
              <Checkbox
                onClick={e => e.stopPropagation()}
                className="flex-shrink-0"
                checked={task.status === "completed"}
                onCheckedChange={checked => onTaskComplete(task, checked as boolean)}
              />
              <span className="text-sm text-gray-600">Complete</span>
            </label>
          )}
        </div>
      </div>
    </AccordionItem>
  );
}

interface StandaloneTaskItemProps {
  readonly task: Readonly<Task>;
  readonly activityId: number;
  readonly onTaskComplete: (task: Task, checked: boolean) => void;
  readonly canEditTask: boolean;
  readonly onNavigate: NavigateFn;
}

function StandaloneTaskItem({
  task,
  activityId,
  onTaskComplete,
  canEditTask,
  onNavigate,
}: Readonly<StandaloneTaskItemProps>) {
  const statusKey = (task.status || "pending").toLowerCase().replace(/\s+/g, "-");
  const borderColor = getStatusColor(statusKey, "border");
  return (
    <div
      key={task.id}
      className={cn(
        "flex items-start justify-between cursor-pointer border-0 border-l-4 rounded-r px-4 py-3",
        borderColor
      )}
      onClick={() =>
        onNavigate("task", {
          projectId: activityId,
          taskId: task.id,
        })
      }
    >
      <div className="flex-1 text-left min-w-0 overflow-hidden">
        <span className="text-xs text-gray-500">Task</span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700 truncate block" title={task.name}>
            {task.name}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {canEditTask && (
          <label
            className="flex items-center gap-2 cursor-pointer"
            onClick={e => e.stopPropagation()}
          >
            <Checkbox
              className="flex-shrink-0"
              checked={task.status === "completed"}
              onCheckedChange={checked => onTaskComplete(task, checked as boolean)}
            />
            <span className="text-sm text-gray-600">Complete</span>
          </label>
        )}
      </div>
    </div>
  );
}

interface VisitItemProps {
  readonly visit: Readonly<Visit>;
  readonly activityId: number;
  readonly onEditVisit: (visitId: number) => void;
  readonly onTaskComplete: (task: Task, checked: boolean) => void;
  readonly canEditVisit: boolean;
  readonly canEditTask: boolean;
  readonly onNavigate: NavigateFn;
}

function VisitItem({
  visit,
  activityId,
  onEditVisit,
  onTaskComplete,
  canEditVisit,
  canEditTask,
  onNavigate,
}: Readonly<VisitItemProps>) {
  const hasTasks = visit.tasks && visit.tasks.length > 0;
  return (
    <AccordionItem
      key={visit.id}
      value={`visit-${activityId}-${visit.id}`}
      className={cn(
        "border-0 border-l-4 bg-[#F7F9FD] px-4 py-3",
        getStatusColor(visit.status, "border")
      )}
    >
      <div className="flex items-start justify-between">
        <div
          className="flex-1 cursor-pointer"
          onClick={() =>
            onNavigate("visit", {
              projectId: activityId,
              visitId: visit.id,
            })
          }
        >
          <span className="text-xs text-gray-500">Visit</span>
          <div>
            <span
              className="text-sm font-medium text-gray-900 block mb-1 truncate"
              title={visit.name}
            >
              {visit.name}
            </span>
            <div className="flex items-center justify-between">
              <StatusBadge status={visit.status} />
              <span className="text-xs font-medium text-gray-700 px-2 py-0.5">
                {visit.tasks?.length || 0} Tasks
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {canEditVisit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={e => e.stopPropagation()}
                >
                  <MoreVertical className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEditVisit(visit.id)}>Edit</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <AccordionTrigger className="hover:no-underline w-auto p-0 h-8" />
        </div>
      </div>
      <AccordionContent className="pb-2">
        {hasTasks ? (
          <div className="mt-2">
            <Accordion type="multiple" className="space-y-2">
              {visit.tasks.map(task => (
                <TaskItem
                  key={task.id}
                  task={task}
                  activityId={activityId}
                  visitId={visit.id}
                  onTaskComplete={onTaskComplete}
                  canEditTask={canEditTask}
                  onNavigate={onNavigate}
                />
              ))}
            </Accordion>
          </div>
        ) : (
          <div className="text-sm text-gray-500 mt-2 pl-4">No tasks available for this visit</div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

export function ActivityTracker({
  activities,
  onRefresh,
  onFilterChange,
  onLoadMore,
  hasMore,
  isLoadingMore,
  isLoading = false,
}: Readonly<ActivityTrackerProps>) {
  const { fetchSiteVisitById, editSiteVisit, addSiteVisit, siteVisit } = useSiteVisitStore();
  const { editTask, addTask } = useTaskStore();

  const [showActivityTypeModal, setShowActivityTypeModal] = useState(false);
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingVisitId, setEditingVisitId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [_loadingVisitData, setLoadingVisitData] = useState(false);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [dateFilter, setDateFilter] = useState<Date | null>(() => new Date());
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const datePickerRef = useRef<DatePicker | null>(null);
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const datePickerFormat = convertToDatePickerFormat(dateFormat);
  const { tenantUsers, fetchTenantUsers } = useTenantUserStore();
  const isInitialMount = useRef(true);
  const { data: session } = useSession();
  const router = useRouter();

  /**
   * Common navigation handler
   */
  const navigateToDetail = (
    type: "visit" | "task",
    ids: { projectId?: number; visitId?: number; taskId?: number }
  ) => {
    switch (type) {
      case "visit":
        router.push(`/admin/site-visits/${ids.visitId}`);
        break;

      case "task":
        router.push(`/admin/tasks/${ids.taskId}`);
        break;
    }
  };

  // Fetch tenant users on component mount
  useEffect(() => {
    if (session?.user && session?.user?.tenantId) {
      fetchTenantUsers();
    }
  }, [fetchTenantUsers, session?.user, session?.user?.tenantId]);

  // Notify parent when filters change (with debouncing, skip initial mount)
  useEffect(() => {
    // Skip on initial mount to prevent duplicate API call unless we already have filters applied.
    if (isInitialMount.current) {
      isInitialMount.current = false;
      const hasInitialFilters =
        dateFilter !== null || statusFilter !== "all" || assigneeFilter !== "all";
      if (!hasInitialFilters) return;
    }

    if (!onFilterChange) return;

    const timer = setTimeout(() => {
      const filterParams: { date?: string; status?: string; assignee_id?: string } = {};

      if (dateFilter) {
        filterParams.date = dayjs(dateFilter).format("YYYY-MM-DD");
      }

      if (statusFilter && statusFilter !== "all") {
        filterParams.status = statusFilter;
      }

      if (assigneeFilter && assigneeFilter !== "all") {
        filterParams.assignee_id = assigneeFilter;
      }

      onFilterChange(Object.keys(filterParams).length > 0 ? filterParams : undefined);
    }, 300); // 300ms debounce

    return () => clearTimeout(timer);
  }, [dateFilter, statusFilter, assigneeFilter, onFilterChange]);

  const handleEditVisit = async (visitId: number) => {
    try {
      setLoadingVisitData(true);
      setEditingVisitId(visitId);
      await fetchSiteVisitById(visitId);
      setShowVisitForm(true);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to load visit data");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
      setEditingVisitId(null);
    } finally {
      setLoadingVisitData(false);
    }
  };

  const handleVisitFormSubmit = async (data: SiteVisitFormSubmitData) => {
    if (editingVisitId && !canEditVisit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit site visits.",
        variant: "destructive",
      });
      return;
    }
    if (!editingVisitId && !canAddVisit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to create site visits.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (editingVisitId) {
        // Edit mode
        await editSiteVisit(editingVisitId, data);
        toast({ title: "Success", description: "Site visit updated successfully." });
        setShowVisitForm(false);
        setEditingVisitId(null);
      } else {
        // Add mode
        await addSiteVisit(data);
        toast({ title: "Success", description: "Site visit created successfully." });
        setShowVisitForm(false);
      }

      // Refresh activity tracker data only on success so form is not overwritten on error
      if (onRefresh) {
        onRefresh();
      }
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        editingVisitId ? "Failed to update site visit" : "Failed to create site visit"
      );
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
      // Do not call onRefresh() here so the form keeps the user's data and does not go blank
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTaskFormSubmit = async (data: TaskFormSubmitData) => {
    const rec = data as Record<string, unknown> & { id?: number };
    if (rec.id && !canEditTask) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit tasks.",
        variant: "destructive",
      });
      return;
    }
    if (!rec.id && !canAddTask) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to create tasks.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (rec.id) {
        // Edit mode (if needed in future)
        await editTask(rec.id, data as unknown as Parameters<typeof editTask>[1]);
        toast({ title: "Success", description: "Task updated successfully." });
      } else {
        // Add mode
        await addTask(data as unknown as Parameters<typeof addTask>[0]);
        toast({ title: "Success", description: "Task created successfully." });
      }
      setShowTaskForm(false);
      // Refresh activity tracker data
      if (onRefresh) {
        onRefresh();
      }
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to create task");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivityTypeSelect = (type: "project" | "visit" | "task") => {
    setShowActivityTypeModal(false);
    if (type === "visit") {
      setEditingVisitId(null);
      setShowVisitForm(true);
    } else if (type === "task") {
      setShowTaskForm(true);
    }
  };

  const handleTaskComplete = (task: Task, checked: boolean) => {
    const newStatus = checked ? "completed" : "pending";
    setConfirmModal({
      isOpen: true,
      title: newStatus === "completed" ? "Mark Task as Complete" : "Mark Task as Pending",
      message:
        newStatus === "completed"
          ? `Are you sure you want to mark "${task.name}" as completed?`
          : `Are you sure you want to mark "${task.name}" as pending?`,
      confirmText: newStatus === "completed" ? "Yes, Complete" : "Yes, Mark Pending",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await editTask(task.id, { status: newStatus });
          toast({
            title: "Task Updated",
            description: `"${task.name}" has been marked as ${newStatus}.`,
          });
          // Refresh activity tracker data
          if (onRefresh) {
            onRefresh();
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Could not update the task's status.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          setConfirmModal(null);
        }
      },
    });
  };

  const handleCloseModal = () => {
    setConfirmModal(null);
  };

  const { can } = usePermissions();
  const _canViewVisits = can("visits", MODULE_PERMISSIONS.visits.canView); // Keep for future internal filtering if needed

  const canAddVisit = can("visits", MODULE_PERMISSIONS.visits.canAdd);
  const canAddTask = can("tasks", MODULE_PERMISSIONS.tasks.canAdd);

  const canEditVisit = can("visits", MODULE_PERMISSIONS.visits.canEdit);
  const canEditTask = can("tasks", MODULE_PERMISSIONS.tasks.canEdit);

  const canAddNewActivity = canAddVisit || canAddTask;
  const visibleActivities = activities;

  const mainVisits = useMemo(() => {
    return visibleActivities.flatMap(activity =>
      (activity.visits || []).map(visit => ({
        activityId: activity.id,
        visit,
      }))
    );
  }, [visibleActivities]);

  const standaloneTasks = useMemo(() => {
    return visibleActivities.flatMap(activity =>
      (activity.standalone_tasks || []).map(task => ({
        activityId: activity.id,
        task,
      }))
    );
  }, [visibleActivities]);

  const hasActiveFilters =
    dateFilter !== null || statusFilter !== "all" || assigneeFilter !== "all";

  // Get current filter params
  const getCurrentFilters = () => {
    const filterParams: { date?: string; status?: string; assignee_id?: string } = {};

    if (dateFilter) {
      filterParams.date = dayjs(dateFilter).format("YYYY-MM-DD");
    }

    if (statusFilter && statusFilter !== "all") {
      filterParams.status = statusFilter;
    }

    if (assigneeFilter && assigneeFilter !== "all") {
      filterParams.assignee_id = assigneeFilter;
    }

    return Object.keys(filterParams).length > 0 ? filterParams : undefined;
  };

  // Handle load more
  const handleLoadMore = () => {
    if (onLoadMore && !isLoadingMore) {
      onLoadMore(getCurrentFilters());
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setDateFilter(null);
    setStatusFilter("all");
    setAssigneeFilter("all");
  };

  return (
    <>
      <Card className="bg-white flex flex-col h-full max-h-[600px] rounded-none border-0 shadow-none sm:rounded-lg sm:border sm:shadow-sm lg:col-span-2 text-card-foreground">
        <CardHeader className="flex-shrink-0 bg-[#F7F9FD] relative z-10 rounded-t-lg pl-2 pr-2 sm:p-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
              <div className="flex items-center gap-2 w-full">
                <SquareCheckBig className="h-5 w-5 sm:block hidden" />
                <CardTitle className="text-lg font-semibold text-gray-900">
                  Activity Tracker
                </CardTitle>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setShowFilters(!showFilters)}
                  className="h-10 w-10 relative"
                >
                  <Filter className="h-4 w-4" />
                  {hasActiveFilters && (
                    <span className="absolute -top-1 -right-1 h-3 w-3 bg-primary rounded-full border-2 border-white"></span>
                  )}
                </Button>
                {canAddNewActivity && (
                  <Button
                    type="button"
                    variant="default"
                    onClick={() => setShowActivityTypeModal(true)}
                    className="flex-1 md:flex-none"
                  >
                    <Plus className="w-4 h-4" />
                    New Activity
                  </Button>
                )}
              </div>
            </div>

            {/* Filter Row */}
            {showFilters && (
              <div className="flex flex-wrap gap-3 p-3 bg-white rounded-lg border labeloverlay-form-top">
                {/* Date Filter */}
                <div className="flex-1 min-w-[200px] overlay-block date-pikar">
                  <label className="text-sm font-medium mb-1.5 block">Date</label>
                  <div className="relative date-pikar-padd">
                    <DatePicker
                      ref={datePickerRef}
                      selected={dateFilter}
                      onChange={date => setDateFilter(date)}
                      dateFormat={datePickerFormat}
                      placeholderText={datePickerFormat.toLowerCase()}
                      className="w-full rounded-md border px-3 py-2 text-sm outline-none"
                      popperPlacement="bottom-start"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 flex items-center pr-3"
                      onClick={() => datePickerRef.current?.setOpen(true)}
                    >
                      <CalendarIcon className="h-4 w-4 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Status Filter */}
                <div className="flex-1 min-w-[200px]">
                  <label className="text-sm font-medium mb-1.5 block">Status</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Assignee Filter */}
                <div className="flex-1 min-w-[200px]">
                  <label className="text-sm font-medium mb-1.5 block">Assignee</label>
                  <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All Assignees" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Assignees</SelectItem>
                      {tenantUsers
                        .filter(user => user.id)
                        .map(user => (
                          <SelectItem key={user.id} value={user.id!.toString()}>
                            {user.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Clear All Button */}
                <div className="">
                  <label>&nbsp;</label>
                  <Button
                    type="button"
                    variant="default"
                    onClick={clearFilters}
                    className="mt-[1.61rem]"
                  >
                    Clear All
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardHeader>
        <ScrollArea className="h-full">
          <CardContent className="flex-1 mt-2 px-0 pb-2 min-h-[400px] space-y-2">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="bg-[#F7F9FD] border-l-4 border-slate-200 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <Skeleton className="h-3 w-12" />
                        <Skeleton className="h-5 w-40 mt-2" />
                        <div className="flex items-center justify-between mt-2">
                          <Skeleton className="h-5 w-20 rounded-full" />
                          <Skeleton className="h-4 w-16" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-8 w-8 rounded" />
                        <Skeleton className="h-5 w-5 rounded" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : mainVisits.length > 0 || standaloneTasks.length > 0 ? (
              <>
                <Accordion type="multiple" className="space-y-2 pb-4">
                  {mainVisits.map(({ activityId, visit }) => (
                    <VisitItem
                      key={`${activityId}-${visit.id}`}
                      visit={visit}
                      activityId={activityId}
                      onEditVisit={handleEditVisit}
                      onTaskComplete={handleTaskComplete}
                      canEditVisit={canEditVisit}
                      canEditTask={canEditTask}
                      onNavigate={navigateToDetail}
                    />
                  ))}
                </Accordion>

                {standaloneTasks.length > 0 && (
                  <div className="px-4 pb-4 space-y-2">
                    {standaloneTasks.map(({ activityId, task }) => (
                      <StandaloneTaskItem
                        key={`${activityId}-${task.id}`}
                        task={task}
                        activityId={activityId}
                        onTaskComplete={handleTaskComplete}
                        canEditTask={canEditTask}
                        onNavigate={navigateToDetail}
                      />
                    ))}
                  </div>
                )}

                {/* Show More Button */}
                {hasMore && (
                  <div className="flex justify-center py-4">
                    <Button
                      variant="outline"
                      onClick={handleLoadMore}
                      disabled={isLoadingMore}
                      className="w-full max-w-xs"
                    >
                      {isLoadingMore ? "Loading..." : "Show More"}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] pb-4">
                <p className="text-sm text-gray-500 text-center">
                  {isLoadingMore ? "Loading activities..." : "No activities available."}
                </p>
              </div>
            )}
          </CardContent>
        </ScrollArea>
      </Card>

      {/* Activity Type Selection Modal */}
      <ActivityTypeModal
        isOpen={showActivityTypeModal}
        onClose={() => setShowActivityTypeModal(false)}
        onSelectType={handleActivityTypeSelect}
        showProject={false}
      />

      {/* Visit Add/Edit Dialog */}
      {showVisitForm && (
        <SiteVisitForm
          isOpen={showVisitForm}
          onClose={() => {
            setShowVisitForm(false);
            setEditingVisitId(null);
          }}
          onSubmit={handleVisitFormSubmit}
          projectId={editingVisitId && siteVisit ? siteVisit.project_id : undefined}
          initialData={editingVisitId && siteVisit ? siteVisit : undefined}
          isSubmitting={isSubmitting}
          context="visit"
        />
      )}

      {/* Task Add Dialog */}
      {showTaskForm && (
        <TaskForm
          isOpen={showTaskForm}
          onClose={() => setShowTaskForm(false)}
          onSubmit={handleTaskFormSubmit}
          isSubmitting={isSubmitting}
          context="task"
        />
      )}

      {/* Confirmation Modal for Task Completion */}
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
}
