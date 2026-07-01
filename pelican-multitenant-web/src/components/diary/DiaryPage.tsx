"use client";

import {
  DiaryActivity,
  DiaryActivityItem,
  DiaryActivityVisit,
} from "@/components/diary/DiaryActivityItem";
import MainLayout from "@/components/layouts/MainLayout";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PageTitle from "@/components/ui/PageTitle";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { cn, formatDate, sanitizeUrl } from "@/lib/utils";
import { getInternalTaskById } from "@/services/internalTaskService";
import { getSiteVisitById } from "@/services/siteVisitService";
import { getTaskById } from "@/services/taskService";
import { useDiaryStore } from "@/store/useDiaryStore";
import { useTenantUserStore } from "@/store/useTenantUserStore";
import { DiaryEntry, DiaryFetchParams, DiaryStatus, DiaryViewMode } from "@/types/diaryTypes";
import { SiteVisit } from "@/types/siteVisitTypes";
import { Task } from "@/types/taskTypes";
import { TenantUser, TenantUserState } from "@/types/tenantUserTypes";
import "@fullcalendar/common/main.css";
import { EventClickArg, EventContentArg } from "@fullcalendar/core";
import type { DateClickArg } from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { Check, ChevronDown, ChevronRight, Loader2, X } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FloatingActionButton } from "../dashboard/FloatingActionButton";
import { RecordsTable, RecordsTableRef } from "../dashboard/RecordsTable";
import { DateSelector } from "./DateSelector";
import { Accordion } from "../ui/accordion";
import { ConfirmationModal } from "../ui/confirm-modal";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useInternalTaskStore } from "@/store/useInternalTaskStore";
import type {
  ActivitiesModalState,
  AssociatedVisitInput,
  ConfirmationModalState,
  DiaryEntryWithTimes,
  DiaryUserSummary,
} from "@/types/diaryUiTypes";

const CalendarInner = dynamic(() => import("./calendarComponent"), {
  ssr: false,
});

type StatusStyle = {
  badgeClass: string;
  dotClass: string;
  textClass: string;
  borderClass: string;
  progress: number;
  accent: string;
};

type DateSelectorEvent = {
  start: string;
  end?: string;
  title: string;
};

const STATUS_STYLES: Record<string, StatusStyle> = {
  Pending: {
    badgeClass: "bg-[#1D2B87] text-white",
    dotClass: "bg-[#1D2B87]",
    textClass: "text-[#1D2B87]",
    borderClass: "border-[#1D2B87]",
    progress: 0,
    accent: "#1D2B87",
  },
  "In Progress": {
    badgeClass: "bg-[#FF7A1A]/15 text-[#FF7A1A]",
    dotClass: "bg-[#FF7A1A]",
    textClass: "text-[#FF7A1A]",
    borderClass: "border-[#FF7A1A]",
    progress: 35,
    accent: "#FF7A1A",
  },
  Completed: {
    badgeClass: "bg-[#28A745]/15 text-[#28A745]",
    dotClass: "bg-[#28A745]",
    textClass: "text-[#28A745]",
    borderClass: "border-[#28A745]",
    progress: 100,
    accent: "#28A745",
  },
};

const DEFAULT_STATUS_STYLE: StatusStyle = {
  badgeClass: "bg-slate-200 text-slate-700",
  dotClass: "bg-slate-400",
  textClass: "text-slate-600",
  borderClass: "border-slate-200",
  progress: 0,
  accent: "#94A3B8",
};
const WEEK_STARTS_ON = 1;

const resolveStatusStyle = (status?: DiaryStatus | null) => {
  if (!status) return DEFAULT_STATUS_STYLE;
  const match = Object.keys(STATUS_STYLES).find(
    key => key.toLowerCase() === String(status).toLowerCase()
  );
  if (match) {
    return STATUS_STYLES[match];
  }
  return DEFAULT_STATUS_STYLE;
};

// Format date from API entry - use start_date directly
const formatEntryDate = (entry: DiaryEntryWithTimes): string => {
  if (entry.start_date) {
    const [year, month, day] = entry.start_date.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return format(date, "dd MMMM yyyy");
  }
  // Fallback to parsing start field
  if (entry.start) {
    const match = entry.start.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, year, month, day] = match.map(Number);
      const date = new Date(year, month - 1, day);
      return format(date, "dd MMMM yyyy");
    }
  }
  return "";
};

// Parse date from API response - use start_date + start_time directly
// Treats API date/time as "naive" local time (no timezone conversion)
// This ensures events are plotted exactly as provided in the API
// Example: API "2025-11-20" + "04:44" → displays as "04:44" local time
const parseEntryDate = (entry: DiaryEntryWithTimes, type: "start" | "end"): Date => {
  const dateField = type === "start" ? "start_date" : "end_date";
  const timeField = type === "start" ? "start_time" : "end_time";

  // Use separate date and time fields from API (e.g., "2025-11-20" + "04:44")
  if (entry[dateField] && entry[timeField]) {
    const [year, month, day] = entry[dateField].split("-").map(Number);
    const [hour, minute] = entry[timeField].split(":").map(Number);
    // Create local Date object - treats API values as local time (no timezone conversion)
    // This ensures "04:44" from API displays as "04:44" in calendar
    return new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
  }

  // Fallback: parse start/end field if separate date/time not available
  const dateStr = entry[type];
  if (!dateStr) return new Date();

  // Extract date and time components from ISO string (treat as local time)
  const match = dateStr.match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (match) {
    const [, year, month, day, hour, minute] = match.map(Number);
    // Create local Date object (not UTC) - treats as local time
    return new Date(year, month - 1, day, hour || 0, minute || 0, 0, 0);
  }

  return new Date();
};

const getDateLabel = (mode: DiaryViewMode, anchorDate: Date) => {
  if (mode === "daily") {
    return formatDate(anchorDate.toISOString());
  }

  if (mode === "weekly") {
    const start = startOfWeek(anchorDate, { weekStartsOn: WEEK_STARTS_ON });
    const end = endOfWeek(anchorDate, { weekStartsOn: WEEK_STARTS_ON });
    return `${formatDate(start.toISOString())} - ${formatDate(end.toISOString())}`;
  }

  return format(anchorDate, "MMMM yyyy");
};

const getUserInitials = (name?: string | null) => {
  if (!name) return "U";
  const parts = name.trim().split(" ");
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatAddress = (entry: DiaryEntry) => {
  const postcode = entry.address?.postcode;
  const address = entry.address?.address;
  if (postcode && address) return `${postcode} · ${address}`;
  return postcode || address || "Address not available";
};

const buildUserSummary = (
  userId: number,
  tenantUsers: TenantUserState["tenantUsers"],
  entries: DiaryEntry[]
): DiaryUserSummary => {
  const tenantUser = tenantUsers.find((item: TenantUser) => Number(item.id) === userId);
  const fallbackEntry = entries.find(entry => Number(entry.user_id) === userId);

  return {
    id: userId,
    name: tenantUser?.name || fallbackEntry?.user_name || "Unknown User",
    role: tenantUser?.role || fallbackEntry?.type,
    email: tenantUser?.email || fallbackEntry?.user_email,
    avatar: tenantUser?.profile_picture_url || fallbackEntry?.user_avatar || null,
    address: fallbackEntry?.address || undefined,
  };
};

const DiaryPage = () => {
  const { entries, fetchDiary, loading } = useDiaryStore();
  const [annualEvents, setAnnualEvents] = useState<DateSelectorEvent[]>([]);
  const [showAddActivityModal, setShowAddActivityModal] = useState<boolean>(false);
  const { tenantUsers, fetchTenantUsers, loading: tenantUsersLoading } = useTenantUserStore();

  const recordsTableRef = useRef<RecordsTableRef | null>(null);
  const pendingFabAction = useRef<string | null>(null);
  const [shouldMountRecordsTable, setShouldMountRecordsTable] = useState(false);
  const [calendarEventsData, setCalendarEventsData] = useState([...entries]);

  const [viewMode, setViewMode] = useState<DiaryViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const selectedUserIdsSortedKey = useMemo(
    () => JSON.stringify([...selectedUserIds].sort((a, b) => a - b)),
    [selectedUserIds]
  );
  useEffect(() => {
    if (selectedUserIds.length > 0) {
      localStorage.setItem("selectedUserIds", JSON.stringify(selectedUserIds));
    }
  }, [selectedUserIds]);
  const [activitiesModal, setActivitiesModal] = useState<ActivitiesModalState>({
    isOpen: false,
    entries: [],
  });
  const calendarRef = useRef<FullCalendar | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Track the currently loaded month and users to avoid unnecessary API calls
  const [loadedMonthKey, setLoadedMonthKey] = useState<string | null>(null);
  const [loadedUserIdsKey, setLoadedUserIdsKey] = useState<string | null>(null);
  const diaryPermission = useModulePermissions("diary");
  const [eventDate, setEventDate] = useState<Date | null>(null);

  useEffect(() => {
    if (!shouldMountRecordsTable) return;
    if (!pendingFabAction.current) return;

    const intervalId = window.setInterval(() => {
      if (recordsTableRef.current && pendingFabAction.current) {
        const typeToTrigger = pendingFabAction.current;
        pendingFabAction.current = null;
        recordsTableRef.current.triggerAdd(typeToTrigger);
        window.clearInterval(intervalId);
      }
    }, 50);

    return () => window.clearInterval(intervalId);
  }, [shouldMountRecordsTable]);

  useEffect(() => {
    setCalendarEventsData([...entries]);
  }, [entries]);

  // Build monthly params based on selected date (always fetch entire month)
  const buildMonthDiaryParams = (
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

  const fullCalendarView = useMemo(() => {
    switch (viewMode) {
      case "weekly":
        return "resourceTimeGridWeek";
      case "monthly":
        return "resourceDayGridMonth";
      default:
        return "resourceTimeGridDay";
    }
  }, [viewMode]);
  useEffect(() => {
    fetchTenantUsers({ pagination_required: false });
  }, [fetchTenantUsers]);

  useEffect(() => {
    // wait until users are loaded
    if (tenantUsersLoading) return;

    // if already selected, don't override user action
    if (selectedUserIds.length > 0) return;

    if (tenantUsers && tenantUsers.length > 0) {
      const allUserIds = tenantUsers
        .filter(user => user.id !== undefined)
        .map(user => Number(user.id));

      setSelectedUserIds(allUserIds);
    }
  }, [tenantUsers, tenantUsersLoading, selectedUserIds.length]);

  // Update annualEvents from fetched entries to show dots in DateSelector
  // This is separate from Diary events - shows events for the month being viewed in DateSelector
  useEffect(() => {
    if (!selectedUserIds.length) {
      setAnnualEvents([]);
      return;
    }

    // Use the entries from the store (already fetched for the current month based on selectedDate)
    // Convert to the format expected by DateSelector (with 'start' field)
    // Filter events only for the currently selected month (not other months)
    const selectedMonthStart = startOfMonth(selectedDate);
    const selectedMonthEnd = endOfMonth(selectedDate);

    const formattedEvents = calendarEventsData
      .filter(entry => selectedUserIds.includes(Number(entry.user_id)))
      .map((entry): DateSelectorEvent | null => {
        // Handle both API formats: separate date/time fields or combined start field
        let startDate: string;
        let endDate: string | undefined;
        let entryDate: Date | null = null;
        let entryEndDate: Date | null = null;

        if (entry.start_date && entry.start_time) {
          startDate = `${entry.start_date}T${entry.start_time}:00`;
          try {
            entryDate = parseISO(startDate);
          } catch (error) {
            return null;
          }

          // Handle end date if available
          if (entry.end_date && entry.end_time) {
            endDate = `${entry.end_date}T${entry.end_time}:00`;
            try {
              entryEndDate = parseISO(endDate);
            } catch (error) {
              // If end date parsing fails, use start date as end date
              entryEndDate = entryDate;
            }
          } else if (entry.end) {
            endDate = entry.end;
            try {
              entryEndDate = parseISO(entry.end);
            } catch (error) {
              entryEndDate = entryDate;
            }
          } else {
            // No end date, use start date (single day event)
            entryEndDate = entryDate;
          }
        } else if (entry.start) {
          startDate = entry.start;
          try {
            entryDate = parseISO(entry.start);
          } catch (error) {
            return null;
          }

          // Handle end date if available
          if (entry.end) {
            endDate = entry.end;
            try {
              entryEndDate = parseISO(entry.end);
            } catch (error) {
              entryEndDate = entryDate;
            }
          } else {
            entryEndDate = entryDate;
          }
        } else {
          return null;
        }

        // Check if event overlaps with the selected month (not just start date)
        // Event overlaps if: event starts before month ends AND event ends after month starts
        if (entryDate && entryEndDate) {
          const eventStart = startOfDay(entryDate);
          const eventEnd = startOfDay(entryEndDate);

          if (
            eventStart <= endOfDay(selectedMonthEnd) &&
            eventEnd >= startOfDay(selectedMonthStart)
          ) {
            return {
              start: startDate,
              end: endDate,
              title: entry.title || "",
            };
          }
        }

        return null;
      })
      .filter((event): event is DateSelectorEvent => event !== null);

    setAnnualEvents(formattedEvents);
  }, [calendarEventsData, selectedUserIds, selectedDate]);

  useEffect(() => {
    if (!selectedUserIds.length) {
      setLoadedMonthKey(null);
      setLoadedUserIdsKey(null);
      return;
    }

    // Get the month of the selected date
    const selectedMonth = startOfMonth(selectedDate);
    const selectedMonthKey = format(selectedMonth, "yyyy-MM");
    const selectedUserIdsKey = selectedUserIdsSortedKey;

    // Only fetch if the month OR user selection has changed
    // This prevents API calls when switching between day/week/month views within the same month
    if (loadedMonthKey === selectedMonthKey && loadedUserIdsKey === selectedUserIdsKey) {
      // Same month and same users already loaded, no need to fetch again
      return;
    }

    // Month or user selection has changed, fetch the entire month
    const params = buildMonthDiaryParams(selectedDate, selectedUserIds);

    fetchDiary(params).then(res => {
      if (res) {
        toast({
          variant: "destructive",
          title: "Diary",
          description: res,
        });
        // Reset on error
        setLoadedMonthKey(null);
        setLoadedUserIdsKey(null);
      } else {
        // Update loaded keys only on successful fetch
        setLoadedMonthKey(selectedMonthKey);
        setLoadedUserIdsKey(selectedUserIdsKey);
      }
    });
  }, [
    selectedDate,
    selectedUserIdsSortedKey,
    selectedUserIds,
    fetchDiary,
    loadedMonthKey,
    loadedUserIdsKey,
  ]);

  const selectedUsers = useMemo(() => {
    return selectedUserIds.map(id => buildUserSummary(Number(id), tenantUsers, calendarEventsData));
  }, [selectedUserIds, tenantUsers, calendarEventsData]);

  const calendarResources = useMemo(
    () =>
      selectedUsers.map(user => ({
        id: String(user.id),
        title: user.name,
        extendedProps: {
          role: user.role,
          avatar: user.avatar,
        },
      })),
    [selectedUsers]
  );

  const scrollToCurrentTime = () => {
    const calendarApi = calendarRef.current?.getApi();
    if (!calendarApi) return;
    // Get timeGrid container
    const timeGrid = document.querySelector(".fc-timegrid");
    if (!timeGrid) return;

    const now = new Date();
    const currentHour = now.getHours();
    const currentMinutes = now.getMinutes();
    const totalMinutes = currentHour * 60 + currentMinutes;

    // Calculate scroll position (based on slot height)
    const slotHeight = 45; // depends on your CSS; adjust if needed
    const scrollPosition = (totalMinutes / 30) * slotHeight; // 30 min slot

    timeGrid.scrollTop = scrollPosition - 100;
  };

  const calendarEvents = useMemo(() => {
    return calendarEventsData
      .filter(entry => selectedUserIds.includes(Number(entry.user_id)))
      .map((entry, index) => {
        const statusStyle = resolveStatusStyle(entry.status);
        return {
          id: `${entry.user_id}-${index}-${entry.start}`,
          title: entry.title,
          start: parseEntryDate(entry, "start"),
          end: parseEntryDate(entry, "end"),
          resourceId: String(entry.user_id),
          extendedProps: {
            status: entry.status,
            type: entry.type,
            address: formatAddress(entry),
            fullData: entry,
            accentColor: statusStyle.accent,
          },
        };
      });
  }, [calendarEventsData, selectedUserIds]);

  useEffect(() => {
    if (!calendarRef.current) return;

    // Use a timeout to ensure calendar DOM is ready after viewMode change
    const timeoutId = setTimeout(() => {
      if (!calendarRef.current) return;
      const api = calendarRef.current.getApi();

      // Get current view type
      const currentView = api.view.type;

      // Always change view when fullCalendarView doesn't match - force update
      if (currentView !== fullCalendarView) {
        try {
          api.changeView(fullCalendarView);
          // Double-check and retry if needed
          setTimeout(() => {
            if (calendarRef.current && api.view.type !== fullCalendarView) {
              api.changeView(fullCalendarView);
            }
          }, 100);
        } catch (error) {}
      }

      // Go to selected date
      try {
        api.gotoDate(selectedDate);
      } catch (error) {}

      // Scroll only for time-based views (day/week)
      const timeViews = [
        "resourceTimeGridDay",
        "resourceTimeGridWeek",
        "timeGridDay",
        "timeGridWeek",
      ];

      if (timeViews.includes(fullCalendarView)) {
        setTimeout(() => {
          scrollToCurrentTime();
        }, 200);
      }
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [viewMode, fullCalendarView, selectedDate]);

  const handleEventClick = useCallback(
    (info: EventClickArg) => {
      const rawEntry = info.event.extendedProps.fullData as DiaryEntry | undefined;
      if (!rawEntry) return;
      const user = selectedUsers.find(item => Number(item.id) === Number(rawEntry.user_id));
      setActivitiesModal({
        isOpen: true,
        user,
        dateLabel: formatEntryDate(rawEntry),
        entries: [rawEntry],
      });
    },
    [selectedUsers]
  );

  type CalendarResourceLike = {
    title?: string;
    extendedProps?: {
      avatar?: string | null;
      role?: string | null;
    };
  };

  function ResourceHeader({ resource }: { resource: CalendarResourceLike }) {
    const { title = "", extendedProps } = resource;
    const { avatar, role } = extendedProps || {};
    const safeAvatar = avatar ? sanitizeUrl(avatar, "") : "";
    return (
      <div className="flex items-center gap-3 text-center py-1 px-3 operative-list">
        {safeAvatar ? (
          <div className="operative-avatar">
            <Image src={safeAvatar} alt={title} width={43} height={43} className="" />
          </div>
        ) : (
          <Avatar>
            <AvatarFallback className="bg-[#EFF1FF] text-[#1D2B87]">
              {getUserInitials(title)}
            </AvatarFallback>
          </Avatar>
        )}

        <div className="flex flex-col items-start">
          <div className="font-semibold text-[#100E42] md:text-xl text-sm leading-5">{title}</div>
          <div className=" text-[#313036] text-sm hidden md:block font-normal">{role}</div>
        </div>
      </div>
    );
  }

  const renderEventContent = useCallback(
    (eventInfo: EventContentArg) => {
      const { status, type, address } = eventInfo.event.extendedProps as {
        status?: DiaryStatus;
        type?: string;
        address?: string;
      };
      const style = resolveStatusStyle(status);
      const isMonthView = eventInfo.view.type.includes("Month");
      const isWeekView = eventInfo.view.type.includes("Week");
      const isDayView = eventInfo.view.type.includes("GridDay");
      const isSingleUser = calendarResources.length === 1;
      return (
        <div
          className={`flex flex-col bg-white px-1 py-1 gap-0.5 text-left overflow-hidden transition hover:shadow-lg h-full ${
            isMonthView && !isSingleUser ? "w-full" : "w-[100%]"
          }`}
          style={{
            borderLeft: `4px solid ${style.accent}`,
          }}
        >
          <div className="flex items-center justify-between text-sm font-semibold text-[#302F37]">
            {isWeekView || isDayView ? (
              <span className="w-[100%] overflow-hidden text-ellipsis">{type || "Activity"}</span>
            ) : (
              ""
            )}
          </div>
          <div className="space-y-1">
            <div className="text-lg overflow-hidden text-ellipsis font-semibold text-[#242424]">
              {eventInfo.event.title}
            </div>
            {address && isDayView && (
              <div className="flex items-center gap-2 text-sm text-[#302F37]">
                <span className="line-clamp-2">{address}</span>
              </div>
            )}
          </div>
        </div>
      );
    },
    [calendarResources.length]
  );

  const eventClassNames = useCallback(() => {
    return ["!m-0 !border-0 !bg-transparent !p-0"];
  }, []);

  const closeActivitiesModal = () => {
    setActivitiesModal({ isOpen: false, entries: [] });
  };

  const dateLabel = getDateLabel(viewMode, selectedDate);

  const handleFABAddClick = (type: string) => {
    if (recordsTableRef.current) {
      recordsTableRef.current.triggerAdd(type);
      return;
    }
    pendingFabAction.current = type;
    setShouldMountRecordsTable(true);
  };

  const handleCalendarDateClick = (e?: DateClickArg) => {
    setEventDate(e?.dateStr ? new Date(e.dateStr) : null);
    setShowAddActivityModal(true);
    closeActivitiesModal();
  };

  const handleAddActivityFromDialog = (_open: boolean) => {
    setEventDate(null);
    setShowAddActivityModal(true);
    closeActivitiesModal();
  };
  const refreshDiary = async () => {
    if (!selectedUserIds.length) return;

    const params = buildMonthDiaryParams(selectedDate, selectedUserIds);
    await fetchDiary(params);
  };
  return (
    <MainLayout>
      <div className="flex flex-col gap-2">
        <PageTitle title="Diary" />
        <div className="flex justify-between md:items-center gap-4">
          {diaryPermission.canViewWeek ||
          diaryPermission.canViewMonth ||
          diaryPermission.canCreateActivity ? (
            <DiaryToolbar
              viewMode={viewMode}
              onViewModeChange={mode => setViewMode(mode as DiaryViewMode)}
              selectedDate={selectedDate}
              onDateChange={date => {
                if (date) {
                  setSelectedDate(date);
                }
              }}
              entries={annualEvents}
              dateLabel={dateLabel}
              tenantUsers={tenantUsers}
              selectedUserIds={selectedUserIds}
              onSelectedUserIdsChange={setSelectedUserIds}
              tenantUsersLoading={tenantUsersLoading}
              permissions={diaryPermission}
            />
          ) : (
            <div className="text-sm text-muted-foreground">
              You don&apos;t have permission to view diary data.
            </div>
          )}

          <DiaryLegend />
        </div>

        <div className="relative userlist-with-avtars">
          {loading ? (
            <DiaryLoading />
          ) : !diaryPermission.canViewWeek && !diaryPermission.canViewMonth ? (
            <EmptyState
              title="No access"
              description="You don't have permission to view the diary calendar."
            />
          ) : selectedUsers.length === 0 ? (
            <EmptyState
              title="No operatives selected"
              description="Choose at least one operative to view the diary."
            />
          ) : (
            <div
              ref={containerRef}
              className={`overflow-hidden shadow-sm calendar-wrapper ${
                viewMode === "daily"
                  ? "view-day"
                  : viewMode === "weekly"
                    ? "view-week"
                    : "view-month"
              }`}
            >
              <CalendarInner
                key={`calendar-${viewMode}-${format(selectedDate, "yyyy-MM-dd")}`}
                selectedDate={selectedDate}
                calendarRef={calendarRef}
                fullCalendarView={fullCalendarView}
                WEEK_STARTS_ON={WEEK_STARTS_ON}
                calendarResources={calendarResources}
                ResourceHeader={(arg: { resource: CalendarResourceLike }) => (
                  <ResourceHeader resource={arg.resource} />
                )}
                calendarEvents={calendarEvents}
                renderEventContent={renderEventContent}
                eventClassNames={eventClassNames}
                handleEventClick={handleEventClick}
                scrollToCurrentTime={scrollToCurrentTime}
                selectedUserIds={selectedUserIds}
                entries={calendarEventsData}
                setCalendarEventsData={setCalendarEventsData}
                onAddActivityClick={handleCalendarDateClick}
              />
            </div>
          )}
        </div>

        {diaryPermission.canCreateActivity && (
          <FloatingActionButton onAddClick={handleFABAddClick} />
        )}

        <DiaryActivitiesDialog
          state={activitiesModal}
          onOpenChange={closeActivitiesModal}
          onAddClick={handleAddActivityFromDialog}
          diaryCallback={refreshDiary}
        />

        <Dialog open={showAddActivityModal} onOpenChange={open => setShowAddActivityModal(open)}>
          <DialogContent className="max-w-[400px] overflow-hidden rounded-3xl border-0 p-0 shadow-lg bg-white gap-0">
            <DialogHeader className="space-y-2 px-6 py-5 text-center text-slate-900 items-center">
              <DialogTitle className="text-xl font-semibold">Add new activity</DialogTitle>
            </DialogHeader>
            <ScrollArea className="max-h-[420px]">
              <div className="px-6 py-4">
                <Button
                  variant="outline"
                  className="w-full justify-between py-6 gap-2 mb-2 bg-[#F7F9FD] border border-gray-200"
                  onClick={() => {
                    setShowAddActivityModal(false);
                    handleFABAddClick("visit");
                  }}
                >
                  Visit
                  <ChevronRight className="ml-auto h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-between py-6 gap-2 mb-2 bg-[#F7F9FD] border border-gray-200"
                  onClick={() => {
                    setShowAddActivityModal(false);
                    handleFABAddClick("task");
                  }}
                >
                  Task
                  <ChevronRight className="ml-auto h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-between py-6 gap-2 mb-1 bg-[#F7F9FD] border border-gray-200"
                  onClick={() => {
                    setShowAddActivityModal(false);
                    handleFABAddClick("internal-task");
                  }}
                >
                  Internal Task
                  <ChevronRight className="ml-auto h-4 w-4" />
                </Button>
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        {shouldMountRecordsTable && (
          <div className="hidden">
            <RecordsTable ref={recordsTableRef} eventDate={eventDate} />
          </div>
        )}
      </div>
    </MainLayout>
  );
};

type DiaryToolbarProps = {
  viewMode: DiaryViewMode;
  onViewModeChange: (mode: DiaryViewMode) => void;
  selectedDate: Date;
  onDateChange: (date: Date | undefined) => void;
  dateLabel: string;
  tenantUsers: TenantUserState["tenantUsers"];
  tenantUsersLoading: boolean;
  selectedUserIds: number[];
  onSelectedUserIdsChange: (ids: number[]) => void;
  entries?: DateSelectorEvent[];
  permissions: ReturnType<typeof useModulePermissions<"diary">>;
};

const DiaryToolbar = ({
  viewMode,
  onViewModeChange,
  selectedDate,
  onDateChange,
  dateLabel,
  tenantUsers,
  selectedUserIds,
  onSelectedUserIdsChange,
  tenantUsersLoading,
  entries = [],
  permissions,
}: DiaryToolbarProps) => {
  return (
    <div className="flex flex-wrap items-center  justify-between gap-4">
      <div className="flex flex-wrap items-center gap-2 labeloverlay-form">
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">Date</span>
          <DateSelector
            viewMode={viewMode}
            onViewModeChange={
              permissions.canViewWeek || permissions.canViewMonth ? onViewModeChange : () => {}
            }
            selectedDate={selectedDate}
            onDateChange={
              permissions.canViewWeek || permissions.canViewMonth ? onDateChange : () => {}
            }
            label={dateLabel}
            events={entries}
            isLoading={tenantUsersLoading}
          />
        </div>

        <div className="flex flex-col operative-name-section">
          <span className="text-xs text-muted-foreground">Operative(s)</span>
          <OperativeMultiSelect
            tenantUsers={tenantUsers}
            selectedUserIds={selectedUserIds}
            onSelectedUserIdsChange={onSelectedUserIdsChange}
            isLoading={tenantUsersLoading}
            disabled={
              !permissions.canViewWeek &&
              !permissions.canViewMonth &&
              !permissions.canCreateActivity
            }
          />
        </div>
      </div>
    </div>
  );
};

type OperativeMultiSelectProps = {
  tenantUsers: TenantUserState["tenantUsers"];
  selectedUserIds: number[];
  onSelectedUserIdsChange: (ids: number[]) => void;
  isLoading: boolean;
  disabled?: boolean;
};

const OperativeMultiSelect = ({
  tenantUsers,
  selectedUserIds,
  onSelectedUserIdsChange,
  isLoading,
  disabled = false,
}: OperativeMultiSelectProps) => {
  const allUserIds = useMemo(() => tenantUsers.map(u => Number(u.id)), [tenantUsers]);
  const isAllSelected = tenantUsers.length > 0 && selectedUserIds.length === allUserIds.length;
  const [open, setOpen] = useState(false);

  const selected = useMemo(() => {
    return tenantUsers.filter(user => selectedUserIds.includes(Number(user.id)));
  }, [tenantUsers, selectedUserIds]);

  const toggleUser = (userId: number) => {
    if (selectedUserIds.includes(userId)) {
      onSelectedUserIdsChange(selectedUserIds.filter(id => id !== userId));
    } else {
      onSelectedUserIdsChange([...selectedUserIds, userId]);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (disabled) return;
    setOpen(nextOpen);
  };

  const toggleSelectAll = useCallback(() => {
    if (isAllSelected) {
      onSelectedUserIdsChange([]); // Unselect all
    } else {
      onSelectedUserIdsChange(allUserIds); // Select all
    }
  }, [isAllSelected, onSelectedUserIdsChange, allUserIds]);

  const didInitialSyncRef = useRef(false);
  useEffect(() => {
    if (didInitialSyncRef.current) return;
    didInitialSyncRef.current = true;
    toggleSelectAll();
  }, [toggleSelectAll]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className="flex h-10 min-w-[220px] items-center justify-between rounded-sm bg-white border-slate-200 px-2 py-1 text-left text-sm font-medium text-slate-900 shadow-none"
          disabled={disabled}
        >
          <div className="flex flex-wrap gap-1 items-center">
            {isLoading ? (
              <span className="flex items-center gap-2 text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading...
              </span>
            ) : selected.length === 0 ? (
              <span className="text-slate-500">Select operative(s)</span>
            ) : (
              <>
                {selected.slice(0, 4).map(user => (
                  <Badge
                    key={user.id}
                    className="rounded-sm bg-[#EFF1FF] hover:bg-[#100F42] hover:text-white border border-slate-200 px-2 py-1 text-xs font-medium text-[#1D2B87]"
                  >
                    <span>{user.name}</span>

                    {/* Close Icon - using div instead of button to avoid nested button */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={e => {
                        e.stopPropagation();
                        // setSelected(prev => prev.filter(u => u.id !== user.id));
                        onSelectedUserIdsChange(
                          selectedUserIds.filter(id => id !== Number(user.id))
                        );
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          onSelectedUserIdsChange(
                            selectedUserIds.filter(id => id !== Number(user.id))
                          );
                        }
                      }}
                      className="badge-closebutton cursor-pointer inline-flex items-center ml-1"
                    >
                      <X className="h-3 w-3 text-slate-500 hover:text-red-600" />
                    </div>
                  </Badge>
                ))}

                {selected.length > 4 && (
                  <Badge className="rounded-sm bg-[#EFF1FF] hover:bg-[#100F42] hover:text-white border border-slate-200 px-2 py-1 text-xs font-medium text-[#1D2B87]">
                    +{selected.length - 4} more
                  </Badge>
                )}
              </>
            )}
          </div>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] rounded-md border-0 p-0 shadow-xl">
        <Command className="rounded-md">
          <CommandInput placeholder="Search" />
          <CommandList className="max-h-72">
            {isLoading ? (
              <div className="flex items-center justify-center py-6 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : (
              <>
                <CommandEmpty>No operatives found.</CommandEmpty>
                <div className="sticky top-0 z-10 bg-white">
                  <CommandItem
                    role="button"
                    tabIndex={0}
                    onMouseDown={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleSelectAll();
                    }}
                    onKeyDown={e => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleSelectAll();
                      }
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 font-medium"
                  >
                    <span>{isAllSelected ? "Unselect All" : "Select All"}</span>

                    <div
                      aria-hidden
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-full border transition",
                        isAllSelected
                          ? "border-[#100E42] bg-[#100E42] text-[#C4D3F1]"
                          : "border-slate-300 text-transparent"
                      )}
                    >
                      <Check className="h-3 w-3" />
                    </div>
                  </CommandItem>

                  <div className="h-px bg-slate-200" />
                </div>

                <CommandGroup>
                  {tenantUsers.map(user => {
                    const isSelected = selectedUserIds.includes(Number(user.id));
                    return (
                      <CommandItem
                        key={user.id}
                        onSelect={() => toggleUser(Number(user.id))}
                        data-selected={isSelected}
                        className="flex items-center justify-between rounded-md px-3 py-2"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-slate-900">
                              {user.name}
                            </span>
                          </div>
                        </div>
                        <div
                          data-state={isSelected ? "checked" : "unchecked"}
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full border transition",
                            isSelected
                              ? "border-[#100E42] bg-[#100E42] text-[#C4D3F1]"
                              : "border-slate-300 text-transparent",
                            isSelected && "active"
                          )}
                        >
                          <Check className="h-3 w-3" />
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

const DiaryLegend = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      {/* Desktop View */}
      <div className="hidden md:flex flex-wrap items-center gap-4 rounded-3xl">
        {Object.entries(STATUS_STYLES).map(([status, styles]) => (
          <div key={status} className="flex items-center gap-2">
            <span className={cn("h-3 w-3 rounded-full", styles.dotClass)} />
            <span className="text-sm font-medium text-slate-600">{status}</span>
          </div>
        ))}
      </div>

      {/* Mobile View */}
      <div className="md:hidden">
        {/* Info Icon */}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="text-slate-600 text-lg"
          aria-label="Show diary legend"
        >
          <Info className="h-5 w-5" />
        </button>

        {/* Legend List */}
        {open && (
          <div className="absolute right-0 mt-2 rounded-xl bg-white p-2 shadow-lg border z-20 w-[120px]">
            <div className="flex flex-col gap-3">
              {Object.entries(STATUS_STYLES).map(([status, styles]) => (
                <div key={status} className="flex items-center gap-2">
                  <span className={cn("h-3 w-3 rounded-full", styles.dotClass)} />
                  <span className="text-sm font-medium text-slate-600">{status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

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
      associatedVisit?.tasks?.map((task, taskIndex) => ({
        id: task?.id ?? `${associatedVisit?.id ?? index}-task-${taskIndex}`,
        name: task?.title || task?.name || "Task",
        status: formatActivityStatus(task?.status || visitStatus),
      })) ?? [];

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

  const associatedVisits = mapAssociatedVisitsToDiaryVisits(
    [],
    // task.associated_visits,
    status
  );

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

const shouldUseInternalTaskDetails = (entry: DiaryEntryWithTimes) => {
  return Boolean(entry.internal_task_id) || normalizeEntryType(entry.type) === "Internal Task";
};
const shouldUseTaskDetails = (entry: DiaryEntryWithTimes) =>
  Boolean(entry.task_id) || normalizeEntryType(entry.type).includes("task");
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
  onAddClick,
  diaryCallback,
}: {
  state: ActivitiesModalState;
  onOpenChange: () => void;
  onAddClick: (type: boolean) => void;
  diaryCallback: () => void;
}) => {
  const router = useRouter();
  const [activities, setActivities] = useState<DiaryActivity[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmModal, setConfirmModal] = useState<ConfirmationModalState>(null);
  const { removeSiteVisit } = useSiteVisitStore();
  const { removeTask } = useTaskStore();
  const { removeTask: removeInternalTask } = useInternalTaskStore();

  const handleCloseModal = () => setConfirmModal(null);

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

  const handleArchiveActivity = useCallback(
    async (activity: DiaryActivity) => {
      const type = activity.source?.type;
      const id = activity.source?.id;
      if (type == null || id == null) return;
      setConfirmModal({
        isOpen: true,
        title: "Are you sure?",
        message: `This will archive the ${type} "${activity.title}".`,
        confirmText: "Archive",
        variant: "destructive",
        handleCloseModal: () => setConfirmModal(null),
        onConfirm: async () => {
          try {
            const err =
              type === "visit"
                ? removeSiteVisit(id)
                : type === "task"
                  ? removeTask(id)
                  : removeInternalTask(id);
            err
              .then(_result => {
                toast({
                  title: "Success",
                  description: `${type} archived successfully.`,
                });
                diaryCallback();
                onOpenChange();
              })
              .catch(_error => {
                toast({
                  title: "Error",
                  description: `Failed to archive ${type}.`,
                  variant: "destructive",
                });
              });
          } catch (err: unknown) {
            toast({
              title: "Error",
              description:
                err instanceof Error ? err.message : "Something went wrong while archiving.",
              variant: "destructive",
            });
          } finally {
            setConfirmLoading(false);
            handleCloseModal();
          }
        },
      });
    },
    [diaryCallback, onOpenChange, removeInternalTask, removeSiteVisit, removeTask]
  );
  return (
    <>
      <Dialog open={state.isOpen} onOpenChange={open => !open && onOpenChange()}>
        <DialogContent className="max-w-lg overflow-hidden rounded-3xl border-0 p-0 shadow-lg bg-white gap-0">
          <DialogHeader className="space-y-2 px-6 py-5 text-center text-slate-900 items-center">
            <DialogTitle className="text-xl font-semibold">Activities</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[420px]">
            <div className="px-6 pb-4">
              <div className="pb-4">
                <Button variant="default" className="w-[100%]" onClick={() => onAddClick(true)}>
                  <span className="font-semibold text-lg">+</span> New Activity
                </Button>
              </div>
              <div className="border-slate-200 border rounded-md bg-[#F7F8FF] px-3 py-2">
                <div className="text-lg font-semibold text-slate-900 mb-2">
                  {state.user?.name || "Selected User"}
                </div>
                <div className="rounded-xl bg-white shadow-inner">
                  {detailsLoading ? (
                    <div className="space-y-2 p-4">
                      {Array.from({ length: state.entries.length || 1 }).map((_, i) => (
                        <div
                          key={i}
                          className="rounded-lg px-4 border-l-4 border-t-0 border-r-0 border-b-0 bg-white border-slate-300"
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
                          activityData={
                            state.entries?.filter(
                              e =>
                                e.internal_task_id ||
                                e?.task_id ||
                                e?.visit_id === activity.source?.id
                            )[0] || {}
                          }
                          onEditActivity={handleEditActivity}
                          onArchive={handleArchiveActivity}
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
};

const EmptyState = ({ title, description }: { title: string; description: string }) => (
  <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center">
    <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
    <p className="mt-2 text-sm text-slate-500">{description}</p>
  </div>
);

const DiaryLoading = () => (
  <div className="space-y-4">
    <Skeleton className="h-48 w-full rounded-3xl" />
    <Skeleton className="h-48 w-full rounded-3xl" />
  </div>
);

export default DiaryPage;
