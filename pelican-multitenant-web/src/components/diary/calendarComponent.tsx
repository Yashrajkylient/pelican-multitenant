"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DiaryActivity, DiaryActivityItem } from "@/components/diary/DiaryActivityItem";
import { DiaryFetchParams } from "@/types/diaryTypes";
import type {
  ActivitiesModalState,
  AssociatedVisitInput,
  ConfirmationModalState,
  DiaryEntryWithTimes,
  DiaryUserSummary,
} from "@/types/diaryUiTypes";
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { endOfDay, endOfMonth, format, startOfDay, startOfMonth } from "date-fns";
import { getInternalTaskById, updateInternalTask } from "@/services/internalTaskService";

import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import FullCalendar from "@fullcalendar/react";
import FullScreenLoader from "../ui/FullScreenLoader";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SiteVisit } from "@/types/siteVisitTypes";
import { Skeleton } from "@/components/ui/skeleton";
import { Task } from "@/types/taskTypes";
import { DiaryActivityTask, DiaryActivityVisit } from "@/components/diary/DiaryActivityItem";
import type {
  EventClickArg,
  EventContentArg,
  EventDropArg,
  EventInput,
  MoreLinkArg,
} from "@fullcalendar/core";
import type { ResourceApi, ResourceInput } from "@fullcalendar/resource";
import type { DateClickArg, EventResizeDoneArg } from "@fullcalendar/interaction";
import dayGridPlugin from "@fullcalendar/daygrid";
import { getSiteVisitById } from "@/services/siteVisitService";
import { getTaskById } from "@/services/taskService";
import interactionPlugin from "@fullcalendar/interaction";
import multiMonthPlugin from "@fullcalendar/multimonth";
import resourceDayGridPlugin from "@fullcalendar/resource-daygrid";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import scrollGridPlugin from "@fullcalendar/scrollgrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import { toast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import { ConfirmationModal } from "../ui/confirm-modal";
import { getErrorMessage } from "@/lib/utils";

const normalizeStatusValue = (status?: string | null) =>
  status ? status.replace(/_/g, " ").toLowerCase().trim() : "";

const formatActivityStatus = (status?: string | null) => {
  const normalized = normalizeStatusValue(status);
  const titleCase = normalized
    .split(" ")
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return titleCase || "Pending";
};

const buildDiaryEntryDate = (entry: DiaryEntryWithTimes) => {
  if (entry.start_date) {
    const time = entry.start_time || "00:00";
    return `${entry.start_date}T${time}`;
  }
  return entry.start || new Date().toISOString();
};

const ensureIsoDateTime = (date?: string | null, time?: string | null) => {
  if (!date) return undefined;
  const trimmed = date.trim();
  if (trimmed.includes("T")) {
    return trimmed;
  }
  return `${trimmed}T${time || "00:00"}`;
};

const buildTaskDate = (task?: Task | null) => {
  if (!task) return undefined;
  const startDateTime = ensureIsoDateTime(task.start_date, task.start_time);
  if (startDateTime) {
    return startDateTime;
  }
  const dueDateTime = ensureIsoDateTime(task.due_date, task.due_time);
  if (dueDateTime) {
    return dueDateTime;
  }
  return task.created_at;
};

const buildVisitDate = (visit?: SiteVisit | null) => {
  if (!visit) return undefined;
  const visitDateTime = ensureIsoDateTime(visit.date, visit.time);
  if (visitDateTime) {
    return visitDateTime;
  }
  const endDateTime = ensureIsoDateTime(visit.end_date, visit.end_time);
  if (endDateTime) {
    return endDateTime;
  }
  return visit.created_at;
};

const mapAssociatedVisitsToDiaryVisits = (
  associatedVisits: AssociatedVisitInput[] | undefined,
  fallbackStatus: string
): DiaryActivityVisit[] => {
  if (!associatedVisits?.length) {
    return [];
  }

  return associatedVisits.map((associatedVisit, index) => {
    const visitStatus = formatActivityStatus(associatedVisit?.status || fallbackStatus);

    const nestedTasks =
      associatedVisit?.tasks?.map(
        (task, taskIndex): DiaryActivityTask => ({
          id: task?.id ?? `${associatedVisit?.id ?? index}-task-${taskIndex}`,
          name: task?.title || task?.name || "Task",
          status: formatActivityStatus(task?.status || visitStatus),
        })
      ) ?? [];

    return {
      id: associatedVisit?.id ?? `associated-visit-${index}`,
      name: associatedVisit?.title || associatedVisit?.reason_name || "Site Visit",
      status: visitStatus,
      progress: null,
      tasks: nestedTasks,
    };
  });
};

const buildTaskActivity = (
  task: Task | null,
  entry: DiaryEntryWithTimes,
  referenceId: number | string,
  activityType: string
): DiaryActivity => {
  if (!task) {
    throw new Error("Task details could not be loaded.");
  }

  const status = formatActivityStatus(task.status || entry.status);
  const sourceId = referenceId ?? task.id ?? entry.task_id ?? entry.id;

  const associatedVisits = mapAssociatedVisitsToDiaryVisits([], status);

  const dateStr = buildTaskDate(task) ?? buildDiaryEntryDate(entry) ?? "";
  return {
    id: task.project_id ?? sourceId ?? entry.id ?? `${entry.user_id}-${entry.start}`,
    title: task.title || entry.title || "Task",
    status,
    progress: null,
    date: dateStr,
    visits: associatedVisits,
    source: {
      type: activityType === "task" ? "task" : "internal-task",
      id: sourceId,
    },
    start_date: task.start_date ?? dateStr.split("T")[0] ?? "",
    end_date: task.due_date ?? dateStr.split("T")[0] ?? "",
  };
};

const buildVisitActivity = (
  visit: SiteVisit | null,
  entry: DiaryEntryWithTimes,
  referenceId: number | string
): DiaryActivity => {
  if (!visit) {
    throw new Error("Visit details could not be loaded.");
  }

  const status = formatActivityStatus(visit.status || entry.status);
  const visitProgress =
    typeof visit?.progress_percentage === "number" ? Number(visit.progress_percentage) : null;
  const visitTasks =
    visit.tasks?.map((task, index) => ({
      id: task.id ?? `${visit.id}-task-${index}`,
      name: task.title || "Task",
      status: formatActivityStatus((task as { status?: string | null })?.status || status),
    })) ?? [];

  const dateStr = buildVisitDate(visit) ?? buildDiaryEntryDate(entry) ?? "";
  return {
    id: visit.project_id ?? referenceId ?? entry.id ?? `${entry.user_id}-${entry.start}`,
    title: visit.title || entry.title || "Site Visit",
    status,
    progress: visitProgress,
    date: dateStr,
    visits: [
      {
        id: referenceId ?? visit.id ?? `${entry.id}-visit`,
        name: visit.title || entry.title || "Site Visit",
        status,
        progress: visitProgress,
        tasks: visitTasks,
      },
    ],
    source: {
      type: "visit",
      id: referenceId ?? visit.id ?? entry.visit_id ?? entry.id,
    },
    start_date: visit.date ?? dateStr.split("T")[0] ?? "",
    end_date: visit.end_date ?? dateStr.split("T")[0] ?? "",
  };
};

const normalizeEntryType = (value?: string | null) => value?.toLowerCase().trim() ?? "";

const shouldUseTaskDetails = (entry: DiaryEntryWithTimes) =>
  Boolean(entry.task_id) || normalizeEntryType(entry.type) === "task";
const shouldUseInternalTaskDetails = (entry: DiaryEntryWithTimes) => {
  return Boolean(entry.internal_task_id) || normalizeEntryType(entry.type) === "Internal Task";
};
const shouldUseVisitDetails = (entry: DiaryEntryWithTimes) =>
  Boolean(entry.visit_id) || normalizeEntryType(entry.type).includes("visit");

const fetchActivityDetailsForEntry = async (entry: DiaryEntryWithTimes): Promise<DiaryActivity> => {
  if (shouldUseInternalTaskDetails(entry)) {
    const taskReferenceId = entry.internal_task_id ?? entry.id;
    if (!taskReferenceId) {
      throw new Error("Missing task identifier.");
    }

    const response = await getInternalTaskById(taskReferenceId);
    const taskData = (response?.data ?? response) as Task | null;
    return buildTaskActivity(taskData, entry, taskReferenceId, "internal-task");
  }

  if (shouldUseTaskDetails(entry)) {
    const taskReferenceId = entry.task_id ?? entry.id;
    if (!taskReferenceId) {
      throw new Error("Missing task identifier.");
    }

    const response = await getTaskById(taskReferenceId);
    const taskData = (response?.data ?? response) as Task | null;
    return buildTaskActivity(taskData, entry, taskReferenceId, "task");
  }

  if (shouldUseVisitDetails(entry)) {
    const visitReferenceId = entry.visit_id ?? entry.id;
    if (!visitReferenceId) {
      throw new Error("Missing visit identifier.");
    }

    const response = await getSiteVisitById(visitReferenceId);
    const visitData = (response?.data ?? response) as SiteVisit | null;
    return buildVisitActivity(visitData, entry, visitReferenceId);
  }

  throw new Error("Unsupported diary entry type.");
};

const DiaryActivitiesDialog = ({
  state,
  onOpenChange,
  onAddActivityClick,
}: {
  state: ActivitiesModalState;
  onOpenChange: () => void;
  onAddActivityClick: (e?: DateClickArg) => void;
}) => {
  const router = useRouter();
  const [activities, setActivities] = useState<DiaryActivity[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  useEffect(() => {
    if (!state.isOpen) {
      setActivities([]);
      setDetailsError(null);
      setDetailsLoading(false);
      return;
    }

    if (!state.entries.length) {
      setActivities([]);
      setDetailsError(null);
      setDetailsLoading(false);
      return;
    }

    let isCancelled = false;

    const loadDetails = async () => {
      setDetailsLoading(true);
      let fetchError: string | null = null;
      try {
        const resolvedActivities = await Promise.all(
          state.entries.map(async entry => {
            try {
              return await fetchActivityDetailsForEntry(entry);
            } catch (error: unknown) {
              fetchError =
                error instanceof Error
                  ? error.message
                  : "Some activity details could not be loaded.";
              return null;
            }
          })
        );

        if (!isCancelled) {
          const validActivities = resolvedActivities.filter((activity): activity is DiaryActivity =>
            Boolean(activity)
          );
          setActivities(validActivities);
          setDetailsError(fetchError);
        }
      } catch (error: unknown) {
        if (!isCancelled) {
          setActivities([]);
          setDetailsError(
            error instanceof Error ? error.message : "Failed to load activity details."
          );
        }
      } finally {
        if (!isCancelled) {
          setDetailsLoading(false);
        }
      }
    };

    loadDetails();

    return () => {
      isCancelled = true;
    };
  }, [state.isOpen, state.entries]);

  const hasActivities = activities.length > 0;

  const handleEditActivity = useCallback(
    (activity: DiaryActivity) => {
      const sourceType = activity.source?.type;
      const sourceId = activity.source?.id;
      if (!sourceType || !sourceId) {
        toast({
          title: "Edit unavailable",
          description: "No edit action is available for this activity.",
        });
        return;
      }

      const id = String(sourceId);

      if (sourceType === "task") {
        router.push(`/admin/tasks/${id}`);
        return;
      }

      if (sourceType === "visit") {
        router.push(`/admin/site-visits/${id}`);
        return;
      }

      if (sourceType === "internal-task") {
        router.push(`/admin/internal-tasks/${id}`);
        return;
      }

      toast({
        title: "Edit unavailable",
        description: "Only tasks and visits can be edited from this view.",
      });
    },
    [router]
  );

  return (
    <Dialog open={state.isOpen} onOpenChange={open => !open && onOpenChange()}>
      <DialogContent className="max-w-lg overflow-hidden rounded-3xl border-0 p-0 shadow-lg bg-white gap-0">
        <DialogHeader className="space-y-2 px-6 py-5 text-center text-slate-900 items-center">
          <DialogTitle className="text-xl font-semibold">Activities</DialogTitle>
          {state.user && <div className="text-sm opacity-90">{state.dateLabel}</div>}
        </DialogHeader>
        <ScrollArea className="max-h-[420px]">
          <div className="px-6 pb-4">
            <div className="pb-4">
              <Button variant="default" className="w-[100%]" onClick={() => onAddActivityClick()}>
                <span className="font-semibold text-lg">+</span> New Activity
              </Button>
            </div>
            <div className="border-slate-200 border rounded-md bg-[#F7F8FF] px-3 py-2">
              <div className="text-lg font-semibold text-slate-900 mb-2">
                {state.user?.name || "Selected User"}
              </div>
              <div className="">
                {detailsLoading ? (
                  <div className="space-y-2 p-4">
                    {Array.from({ length: state.entries.length || 1 }).map((_, i) => (
                      <div
                        key={i}
                        className="rounded-lg px-4 border-l-4 border-t-0 border-r-0 border-b-0 bg-white border-slate-300 mb-2"
                      >
                        <div className="flex items-start justify-between py-2">
                          <div className="flex-1">
                            <Skeleton className="h-3 w-12 mb-2" />
                            <div className="mb-2">
                              <Skeleton className="h-5 w-3/4 mb-1" />
                              <div className="flex items-center justify-between">
                                <Skeleton className="h-5 w-20" />
                                <Skeleton className="h-5 w-16" />
                              </div>
                            </div>
                            <div className="flex items-center justify-between mb-2">
                              <Skeleton className="h-2 w-full mr-2 rounded-full" />
                              <Skeleton className="h-4 w-10" />
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Skeleton className="h-8 w-8 rounded" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : hasActivities ? (
                  <Accordion type="multiple" className="space-y-2">
                    {activities.map((activity, activityIndex) => (
                      <DiaryActivityItem
                        key={`diary-activity-${String(activity.id)}-${activityIndex}`}
                        activity={activity}
                        activityIndex={activityIndex}
                        onEditActivity={handleEditActivity}
                      />
                    ))}
                  </Accordion>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-white/60 px-4 py-6 text-center text-sm text-slate-500">
                    No activity details available for this selection.
                  </div>
                )}
                {detailsError && <p className="mt-3 text-xs text-red-500">{detailsError}</p>}
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

interface CalendarInnerProps {
  calendarRef: RefObject<FullCalendar | null>;
  calendarResources: ResourceInput[];
  selectedDate: Date;
  calendarEvents: EventInput[];
  renderEventContent: (eventInfo: EventContentArg) => React.ReactNode;
  eventClassNames: string[] | ((event: EventContentArg) => string[]);
  handleEventClick: (info: EventClickArg) => void;
  ResourceHeader: React.ComponentType<{ resource: ResourceApi }>;
  fullCalendarView: string;
  WEEK_STARTS_ON: number;
  scrollToCurrentTime: () => void;
  setCalendarEventsData: React.Dispatch<React.SetStateAction<DiaryEntryWithTimes[]>>;
  selectedUserIds: Array<number | string>;
  entries: DiaryEntryWithTimes[];
  onAddActivityClick: (e?: DateClickArg) => void;
}

export default function CalendarInner({
  calendarRef,
  calendarResources,
  calendarEvents,
  renderEventContent,
  eventClassNames,
  handleEventClick,
  selectedDate,
  ResourceHeader,
  scrollToCurrentTime,
  fullCalendarView,
  WEEK_STARTS_ON,
  selectedUserIds: _selectedUserIds,
  entries: diaryEntries,
  setCalendarEventsData,
  onAddActivityClick,
}: CalendarInnerProps) {
  const [loading, setLoading] = useState(false);
  const [dialogState, setDialogState] = useState<ActivitiesModalState>({
    isOpen: false,
    entries: [],
  });
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState<ConfirmationModalState>(null);
  const [visitNotifyCustomer, setVisitNotifyCustomer] = useState(false);
  const visitNotifyCustomerRef = useRef(visitNotifyCustomer);
  visitNotifyCustomerRef.current = visitNotifyCustomer;
  const { editSiteVisit } = useSiteVisitStore();

  const { editTask } = useTaskStore();

  const handleCloseModal = () => setConfirmModal(null);

  const visibleUsers = useMemo(() => {
    if (fullCalendarView.includes("Day")) return 4;
    if (fullCalendarView.includes("Week")) return 2;
    if (fullCalendarView.includes("Month")) return 2;
    return 2;
  }, [fullCalendarView]);

  const _minWidth = `${visibleUsers * 220}px`;

  const getInitialView = () => {
    if (fullCalendarView.includes("Month")) {
      return "resourceDayGridMonth";
    }
    if (fullCalendarView.includes("Week")) {
      return "resourceTimeGridWeek";
    }
    if (fullCalendarView.includes("Day")) {
      return "resourceTimeGridDay";
    }
    return "dayGridMonth";
  };

  const handleMoreLinkClick = (info: MoreLinkArg) => {
    if (!info?.allSegs) return undefined;

    if (info.allSegs.length <= 3) return undefined;

    const clickedDate = info.date;
    const entries = info.allSegs
      .map(seg => seg.event.extendedProps.fullData || seg.event.extendedProps)
      .filter((value): value is DiaryEntryWithTimes => typeof value === "object" && value !== null);

    // Extract user information from the first entry or resource
    const firstEntry = entries[0];
    const resource = (info as MoreLinkArg & { resource?: ResourceApi }).resource;
    const user: DiaryUserSummary | undefined = resource
      ? {
          id: Number(resource.id ?? firstEntry?.user_id ?? 0),
          name: resource.title || firstEntry?.user_name || "Unknown User",
          role:
            (resource.extendedProps as { role?: string | null } | undefined)?.role ??
            firstEntry?.type ??
            null,
          email: (resource.extendedProps as { email?: string | null } | undefined)?.email ?? null,
          avatar:
            (resource.extendedProps as { avatar?: string | null } | undefined)?.avatar ?? null,
        }
      : firstEntry
        ? {
            id: firstEntry.user_id || 0,
            name: firstEntry.user_name || "Unknown User",
            role: null,
            email: null,
            avatar: null,
          }
        : undefined;

    const dateLabel = format(clickedDate ?? new Date(), "EEEE, MMM d");

    setDialogState({
      isOpen: true,
      user,
      dateLabel,
      entries,
    });

    return "none";
  };

  const onCloseDialog = () => setDialogState({ isOpen: false, entries: [] });

  const _buildMonthDiaryParams = (
    anchorDate: Date,
    userIds: (number | string)[]
  ): DiaryFetchParams => {
    const start = startOfMonth(anchorDate);
    const end = endOfMonth(anchorDate);
    return {
      startDate: format(startOfDay(start), "yyyy-MM-dd'T'00:00:00"),
      endDate: format(endOfDay(end), "yyyy-MM-dd'T'23:59:59"),
      userIds,
    };
  };

  type CalendarEventDef = {
    resourceIds?: string[];
    extendedProps: {
      fullData: DiaryEntryWithTimes;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };

  const changeTaskDateNTime = async (
    start: Date,
    end: Date | null,
    eventData: CalendarEventDef
  ) => {
    setLoading(true);
    const taskId = eventData.extendedProps.fullData.task_id;
    if (taskId == null) {
      toast({ title: "Error", description: "Missing task identifier.", variant: "destructive" });
      setLoading(false);
      return;
    }
    const targetUserId =
      eventData.resourceIds?.length && eventData.resourceIds[0] != null
        ? Number(eventData.resourceIds[0])
        : Number(eventData.extendedProps.fullData.user_id);
    if (!Number.isFinite(targetUserId)) {
      toast({
        title: "Error",
        description: "Missing assignee for this task move.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    const tasks = diaryEntries.filter(
      entry => entry.task_id === eventData.extendedProps.fullData.task_id
    );
    const assigneeIds: number[] = [];
    if (tasks.length > 1) {
      tasks.forEach(item => {
        if (item.user_id === eventData.extendedProps.fullData.user_id) {
          assigneeIds.push(targetUserId);
        } else {
          assigneeIds.push(Number(item.user_id));
        }
      });
    } else {
      assigneeIds.push(targetUserId);
    }
    const data = {
      start_date: format(new Date(start), "yyyy/MM/dd"),
      start_time: format(new Date(start), "HH:mm:ss"),
      due_date: end ? format(new Date(end), "yyyy/MM/dd") : "",
      due_time: end ? format(new Date(end), "HH:mm:ss") : "",
      title: eventData.extendedProps.fullData.title,
      assignees: assigneeIds,
    };

    try {
      await editTask(taskId, {
        ...data,
        assignees: assigneeIds.map(user_id => ({ user_id, name: "" })),
      });
      setCalendarEventsData(prevEvents => {
        const newData = [...prevEvents];
        const eventId = eventData.extendedProps?.fullData?.task_id;
        const index = newData.findIndex(item => item.task_id === eventId);
        const resolvedEnd = end ?? start;
        if (index !== -1) {
          newData[index] = {
            ...newData[index],
            start_date: format(new Date(start), "yyyy-MM-dd"),
            end_date: format(new Date(resolvedEnd), "yyyy-MM-dd"),
            start_time: format(new Date(start), "HH:mm:ss"),
            end_time: format(new Date(resolvedEnd), "HH:mm:ss"),
            user_id: targetUserId,
            start: format(new Date(start), "yyyy-MM-dd'T'HH:mm:ss"),
            end: format(new Date(resolvedEnd), "yyyy-MM-dd'T'HH:mm:ss"),
          };
        }
        return newData;
      });
      toast({
        title: "Event date & time updated successfully",
        variant: "default",
      });
    } catch (err) {
      const message = getErrorMessage(err, "Something went wrong");
      toast({
        title: message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const changeVisitDateNTime = async (
    start: Date,
    end: Date | null,
    eventData: CalendarEventDef,
    options?: { notifyCustomer?: boolean }
  ) => {
    setLoading(true);
    const visitId = eventData.extendedProps.fullData.visit_id;
    if (visitId == null) {
      toast({ title: "Error", description: "Missing visit identifier.", variant: "destructive" });
      setLoading(false);
      return;
    }
    const targetUserId =
      eventData.resourceIds?.length && eventData.resourceIds[0] != null
        ? Number(eventData.resourceIds[0])
        : Number(eventData.extendedProps.fullData.user_id);
    if (!Number.isFinite(targetUserId)) {
      toast({
        title: "Error",
        description: "Missing assignee for this visit move.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    const visits = diaryEntries.filter(
      entry => entry.visit_id === eventData.extendedProps.fullData.visit_id
    );
    const assigneeIds: number[] = [];
    if (visits.length > 1) {
      visits.forEach(item => {
        if (item.user_id === eventData.extendedProps.fullData.user_id) {
          assigneeIds.push(targetUserId);
        } else {
          assigneeIds.push(Number(item.user_id));
        }
      });
    } else {
      assigneeIds.push(targetUserId);
    }
    const data = {
      date: format(new Date(start), "yyyy-MM-dd"),
      time: format(new Date(start), "HH:mm:ss"),
      end_date: end ? format(new Date(end), "yyyy-MM-dd") : "",
      end_time: end ? format(new Date(end), "HH:mm:ss") : "",
      title: eventData.extendedProps.fullData.title,
      assign_operatives: assigneeIds,
      notification_send: Boolean(options?.notifyCustomer),
    };

    try {
      await editSiteVisit(visitId, data);
      setCalendarEventsData(prevEvents => {
        const newData = [...prevEvents];
        const eventId = eventData.extendedProps?.fullData?.visit_id;
        const index = newData.findIndex(item => item.visit_id === eventId);
        const resolvedEnd = end ?? start;
        if (index !== -1) {
          newData[index] = {
            ...newData[index],
            start_date: format(new Date(start), "yyyy-MM-dd"),
            end_date: format(new Date(resolvedEnd), "yyyy-MM-dd"),
            start_time: format(new Date(start), "HH:mm:ss"),
            end_time: format(new Date(resolvedEnd), "HH:mm:ss"),
            user_id: targetUserId,
            start: format(new Date(start), "yyyy-MM-dd'T'HH:mm:ss"),
            end: format(new Date(resolvedEnd), "yyyy-MM-dd'T'HH:mm:ss"),
          };
        }
        return newData;
      });
      toast({
        title: "Event date & time updated successfully",
        variant: "default",
      });
    } catch (err) {
      const message = getErrorMessage(err, "Something went wrong");
      toast({
        title: message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const changeInternalTaskDateNTime = async (
    start: Date,
    end: Date | null,
    eventData: CalendarEventDef
  ) => {
    setLoading(true);
    const internalTaskId = eventData.extendedProps.fullData.internal_task_id;
    if (internalTaskId == null) {
      toast({
        title: "Error",
        description: "Missing internal task identifier.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    const targetUserId =
      eventData.resourceIds?.length && eventData.resourceIds[0] != null
        ? Number(eventData.resourceIds[0])
        : Number(eventData.extendedProps.fullData.user_id);
    if (!Number.isFinite(targetUserId)) {
      toast({
        title: "Error",
        description: "Missing assignee for this internal task move.",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }
    const internalTasks = diaryEntries.filter(
      entry => entry.internal_task_id === eventData.extendedProps.fullData.internal_task_id
    );
    const assigneeIds: number[] = [];
    if (internalTasks.length > 1) {
      internalTasks.forEach(item => {
        if (item.user_id === eventData.extendedProps.fullData.user_id) {
          assigneeIds.push(targetUserId);
        } else {
          assigneeIds.push(Number(item.user_id));
        }
      });
    } else {
      assigneeIds.push(targetUserId);
    }
    const data = {
      start_date: format(new Date(start), "yyyy/MM/dd"),
      start_time: format(new Date(start), "HH:mm:ss"),
      end_date: end ? format(new Date(end), "yyyy/MM/dd") : "",
      end_time: end ? format(new Date(end), "HH:mm:ss") : "",
      title: eventData.extendedProps.fullData.title,
      assignees: assigneeIds,
    };

    try {
      await updateInternalTask(internalTaskId, data);
      setCalendarEventsData(prevEvents => {
        const newData = [...prevEvents];
        const eventId = eventData.extendedProps?.fullData?.internal_task_id;
        const index = newData.findIndex(item => item.internal_task_id === eventId);
        const resolvedEnd = end ?? start;
        if (index !== -1) {
          newData[index] = {
            ...newData[index],
            start_date: format(new Date(start), "yyyy-MM-dd"),
            end_date: format(new Date(resolvedEnd), "yyyy-MM-dd"),
            start_time: format(new Date(start), "HH:mm:ss"),
            end_time: format(new Date(resolvedEnd), "HH:mm:ss"),
            user_id: targetUserId,
            start: format(new Date(start), "yyyy-MM-dd'T'HH:mm:ss"),
            end: format(new Date(resolvedEnd), "yyyy-MM-dd'T'HH:mm:ss"),
          };
        }
        return newData;
      });
      toast({
        title: "Event date & time updated successfully",
        variant: "default",
      });
    } catch (err) {
      const message = getErrorMessage(err, "Something went wrong");
      toast({
        title: message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEventDrop = (info: EventDropArg | EventResizeDoneArg) => {
    const event = info.event;
    const newStart = event.start;
    const newEnd = event.end;
    const eventType = (event.extendedProps as { type?: string } | undefined)?.type;
    const fullData = (event.extendedProps as { fullData?: DiaryEntryWithTimes } | undefined)
      ?.fullData;

    if (!newStart) {
      toast({
        title: "Error",
        description: "Missing event start date.",
        variant: "destructive",
      });
      info.revert();
      return;
    }

    if ("oldResource" in info && info.oldResource && info.newResource) {
      toast({
        title: "Error",
        description: `${eventType} cannot be reassigned to another user`,
        variant: "destructive",
      });
      info.revert(); // very important
      return;
    }

    const isDateTimeChanged =
      info.oldEvent?.start?.getTime() !== newStart?.getTime() ||
      info.oldEvent?.end?.getTime() !== newEnd?.getTime();

    // Check for Internal Task by type or internal_task_id
    if (
      eventType === "Internal Task" ||
      eventType?.toLowerCase() === "internal task" ||
      fullData?.internal_task_id
    ) {
      changeInternalTaskDateNTime(newStart, newEnd, event as unknown as CalendarEventDef);
    } else if (eventType === "Task") {
      changeTaskDateNTime(newStart, newEnd, event as unknown as CalendarEventDef);
    } else if (eventType === "Visit" && isDateTimeChanged) {
      setVisitNotifyCustomer(false);
      setConfirmModal({
        isOpen: true,
        title: "Reschedule visit",
        message:
          "Rescheduling a visit may change what the customer has already been told. Please confirm and choose whether to email the customer.",
        confirmText: "Reschedule",
        variant: "default",
        onConfirm: async () => {
          try {
            setConfirmLoading(true);
            await changeVisitDateNTime(newStart, newEnd, event as unknown as CalendarEventDef, {
              notifyCustomer: visitNotifyCustomerRef.current,
            });
          } catch (error: unknown) {
            toast({
              title: "Error",
              description:
                error instanceof Error
                  ? error.message
                  : "Could not change the visit date and time.",
              variant: "destructive",
            });
          } finally {
            setConfirmLoading(false);
            handleCloseModal();
          }
        },
        handleCloseModal: () => {
          info.revert();
          setConfirmModal(null);
        },
      });
    }
  };

  return (
    <div className="overflow-hidden shadow-sm calendar-wrapper">
      {loading && <FullScreenLoader isLoading={loading} />}

      <div className="w-full">
        <FullCalendar
          timeZone="local"
          initialDate={selectedDate}
          ref={calendarRef}
          plugins={[
            resourceTimeGridPlugin,
            timeGridPlugin,
            resourceDayGridPlugin,
            resourceTimelinePlugin,
            scrollGridPlugin,
            dayGridPlugin,
            interactionPlugin,
            multiMonthPlugin,
          ]}
          editable={true}
          eventDrop={handleEventDrop}
          eventResize={handleEventDrop}
          datesSet={() => {
            setTimeout(() => {
              scrollToCurrentTime();
            }, 200);
          }}
          schedulerLicenseKey="GPL-My-Project-Is-Open-Source"
          initialView={getInitialView()}
          views={{
            resourceTimeGridDay: {
              dayMinWidth: 390,
              dayHeaderFormat: { weekday: "short", day: "numeric" },
              allDaySlot: false,
              slotDuration: "00:30:00",
              slotLabelInterval: "01:00:00",
              slotMinWidth: 400,
            },
            resourceTimeGridWeek: {
              dayMinWidth: 110,
              dayHeaderFormat: { weekday: "short", day: "numeric" },
              allDaySlot: false,
              slotDuration: "00:30:00",
              slotMinWidth: 110,
            },
            resourceDayGridMonth: {
              dayHeaderFormat: { weekday: "short" },
              dayCellHeaderFormat: { day: "numeric" },
              stickyHeaderDates: true,
              resourceAreaWidth: 110,
              slotMinWidth: 110,
              dayMinWidth: 110,
            },
          }}
          headerToolbar={false}
          // Keep a single horizontal scrollbar (avoid duplicates).
          height="auto"
          slotMinTime="00:00:00"
          slotMaxTime="23:59:00"
          slotDuration="00:30:00"
          allDaySlot={false}
          firstDay={WEEK_STARTS_ON}
          resources={calendarResources}
          resourceLabelContent={arg => <ResourceHeader resource={arg.resource} />}
          events={calendarEvents.map(e => ({
            ...e,
            extendedProps: {
              ...e.extendedProps,
              fullData: e.extendedProps?.fullData || e,
            },
          }))}
          resourceOrder="title"
          dayMaxEvents={3}
          moreLinkClick={handleMoreLinkClick}
          eventContent={renderEventContent}
          eventClassNames={eventClassNames}
          eventClick={handleEventClick}
          eventDidMount={info => {
            info.el.style.cursor = "pointer";
          }}
          eventTimeFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }}
          slotLabelFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }}
          dayHeaderClassNames={() => ["!text-xs", "!font-semibold", "!text-[#1D2B87]"]}
          weekends
          nowIndicator
          dateClick={onAddActivityClick}
        />
      </div>

      <DiaryActivitiesDialog
        state={dialogState}
        onOpenChange={onCloseDialog}
        onAddActivityClick={onAddActivityClick}
      />
      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={handleCloseModal}
          onConfirm={confirmModal.onConfirm}
          title={confirmModal.title}
          message={confirmModal.message}
          confirmText={confirmModal.confirmText}
          confirmVariant={confirmModal.variant ?? "destructive"}
          isLoading={confirmLoading}
        >
          {confirmModal.title === "Reschedule visit" ? (
            <div className="flex items-start gap-3">
              <Checkbox
                checked={visitNotifyCustomer}
                onCheckedChange={val => setVisitNotifyCustomer(Boolean(val))}
              />
              <div className="space-y-1">
                <div className="text-sm font-medium text-slate-900">Email customer</div>
                <div className="text-sm text-slate-600">
                  Send an updated email to the customer letting them know this visit has been
                  rescheduled.
                </div>
              </div>
            </div>
          ) : null}
        </ConfirmationModal>
      )}
    </div>
  );
}
