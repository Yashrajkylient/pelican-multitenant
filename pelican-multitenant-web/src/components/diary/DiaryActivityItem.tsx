import StatusBadge from "@/components/ui/StatusBadge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, getStatusColor, formatDate, formatTime } from "@/lib/utils";
import { addHours, differenceInMilliseconds } from "date-fns";
import { MoreVertical } from "lucide-react";

export interface DiaryActivityTask {
  id: number | string;
  name: string;
  status?: string;
}

export interface DiaryActivityVisit {
  id: number | string;
  name: string;
  status: string;
  progress?: number | null;
  tasks?: DiaryActivityTask[];
}

export interface DiaryActivity {
  id: number | string;
  title: string;
  status: string;
  progress?: number | null;
  date: string | undefined;
  visits: DiaryActivityVisit[];
  source?: {
    type: "task" | "visit" | "entry" | "internal-task";
    id?: number | string;
  };
  start_date: string;
  end_date: string;
}

interface DiaryTaskItemProps {
  readonly task: DiaryActivityTask;
  readonly activityId: number | string;
  readonly visitId: number | string;
}

function DiaryTaskItem({ task, activityId, visitId }: DiaryTaskItemProps) {
  return (
    <AccordionItem
      key={task.id}
      value={`diary-task-${activityId}-${visitId}-${task.id}`}
      className={cn(
        "border-0 border-l-2 pl-2 bg-[#F7F9FD]",
        getStatusColor(task?.status ?? "", "border")
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 text-left">
          <span className="text-xs text-gray-500">Task</span>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">{task.name}</span>
          </div>
        </div>
        <StatusBadge status={task?.status || ""} />
      </div>
    </AccordionItem>
  );
}

interface DiaryVisitItemProps {
  readonly visit: DiaryActivityVisit;
  readonly activityId: number | string;
  readonly activityIndex?: number;
  readonly visitIndex?: number;
  readonly activity?: DiaryActivity;
  readonly onEditActivity?: (activity: DiaryActivity) => void;
}

function DiaryVisitItem({
  visit,
  activityId,
  activityIndex,
  visitIndex,
  activity,
  onEditActivity,
}: DiaryVisitItemProps) {
  const tasks = visit.tasks ?? [];
  const hasTasks = Boolean(tasks.length);
  const showProgress = typeof visit.progress === "number" && !Number.isNaN(visit.progress);
  const showActions = Boolean(onEditActivity && activity);
  const uniqueVisitId =
    activityIndex !== undefined && visitIndex !== undefined
      ? `diary-visit-${activityIndex}-${visitIndex}-${activityId}-${visit.id}`
      : `diary-visit-${activityId}-${visit.id}`;
  return (
    <AccordionItem
      key={visit.id}
      value={uniqueVisitId}
      className={cn(
        "rounded-lg px-4 border-l-4 border-t-0 border-r-0 border-b-0 bg-white",
        getStatusColor(visit.status.toLowerCase().replace(" ", "-"), "border")
      )}
    >
      <div className="flex items-start justify-between py-2">
        <div className="flex-1">
          <span className="text-xs text-gray-500">{"Visit"}</span>
          <div className="mb-2">
            <h3 className="font-semibold text-base text-gray-900 mb-1">{visit.name}</h3>
            <div className="flex items-center justify-between">
              <StatusBadge status={visit.status} />
              <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">
                {visit.tasks?.length || 0} Tasks
              </span>
            </div>
          </div>
          {showProgress && (
            <div className="flex items-center justify-between mb-2">
              <div className="w-full bg-[#C4D3F2] rounded-full h-2">
                <div
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    getStatusColor(visit.status.toLowerCase().replace(" ", "-"), "bg").replace(
                      "-100",
                      "-600"
                    )
                  )}
                  style={{ width: `${visit.progress}%` }}
                />
              </div>
              <span className="text-sm font-medium text-gray-700 min-w-[40px] text-right">
                {visit.progress}%
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {showActions && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => activity && onEditActivity?.(activity)}>
                  Edit
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <AccordionTrigger className="hover:no-underline w-auto p-0 h-8" />
        </div>
      </div>
      <AccordionContent className="pt-0 pb-4">
        {hasTasks ? (
          <div className="mt-3 pt-3 border-t">
            <Accordion type="multiple" className="space-y-2">
              {tasks.map(task => (
                <DiaryTaskItem
                  key={task.id}
                  task={task}
                  activityId={uniqueVisitId}
                  visitId={visit.id}
                />
              ))}
            </Accordion>
          </div>
        ) : (
          <div className="text-sm text-gray-500 mt-3 pt-3 pl-4">
            No tasks available for this visit
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

interface DiaryActivityItemProps {
  readonly activity: DiaryActivity;
  readonly activityIndex?: number;
  readonly onEditActivity?: (activity: DiaryActivity) => void;
  readonly activityData?: unknown;
  readonly onArchive?: (activity: DiaryActivity) => void;
}

const formatActivityDateDisplay = (value?: string | null) => {
  if (!value) {
    return "";
  }
  return formatDate(value);
};

export function DiaryActivityItem({
  activity,
  activityIndex,
  onEditActivity,
  activityData,
  onArchive,
}: DiaryActivityItemProps) {
  const hasVisits = Boolean(activity.visits?.length);
  const showActions = Boolean(onEditActivity && onArchive);
  const showProgress = typeof activity.progress === "number" && !Number.isNaN(activity.progress);
  const isVisitSource = activity.source?.type === "visit";
  const visitTasks = isVisitSource ? (activity.visits?.[0]?.tasks ?? []) : [];
  const formattedActivityDate = formatActivityDateDisplay(activity.date);
  const activityLabel =
    activity.source?.type === "task"
      ? "Task"
      : activity.source?.type === "visit"
        ? "Visit"
        : activity.source?.type === "internal-task"
          ? "Internal Task"
          : "Activity";
  const uniqueActivityId =
    activityIndex !== undefined
      ? `diary-activity-${activityIndex}-${activity.id}`
      : `diary-activity-${activity.id}`;

  const activityDataRec = activityData as null | {
    start_date?: unknown;
    start_time?: unknown;
    end_date?: unknown;
    end_time?: unknown;
    due_date?: unknown;
    due_time?: unknown;
  };

  const buildLocalDateTime = (
    date?: unknown,
    time?: unknown,
    options?: { requireTime?: boolean }
  ) => {
    if (typeof date !== "string" || !date.trim()) return undefined;
    const d = date.trim();

    const hasTime = typeof time === "string" && Boolean(time.trim());
    if (options?.requireTime && !hasTime) return undefined;

    const t = hasTime ? (time as string).trim() : "00:00:00";
    const normalizedTime = t.length === 5 ? `${t}:00` : t; // HH:mm -> HH:mm:ss
    return `${d}T${normalizedTime}`;
  };

  const resolvedStart = buildLocalDateTime(
    activityDataRec?.start_date,
    activityDataRec?.start_time
  );

  // Visits/internal tasks usually provide end_date/end_time; tasks often provide due_date/due_time.
  const resolvedEnd =
    buildLocalDateTime(activityDataRec?.end_date, activityDataRec?.end_time, {
      requireTime: true,
    }) ??
    buildLocalDateTime(activityDataRec?.due_date, activityDataRec?.due_time, { requireTime: true });

  const getDuration = (start?: string, end?: string) => {
    if (!start) return "—";

    const startDate = new Date(start);
    if (Number.isNaN(startDate.getTime())) return "—";

    let endDate = end ? new Date(end) : addHours(startDate, 1);
    if (Number.isNaN(endDate.getTime())) {
      endDate = addHours(startDate, 1);
    }

    if (endDate.getTime() <= startDate.getTime()) {
      endDate = addHours(startDate, 1);
    }

    const diff = Math.max(0, differenceInMilliseconds(endDate, startDate));

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);

    return `${days}d ${hours}h ${mins}m`;
  };
  return (
    <AccordionItem
      value={uniqueActivityId}
      className={cn(
        "rounded-lg px-4 border-l-4 border-t-0 border-r-0 border-b-0 bg-white",
        getStatusColor(activity.status.toLowerCase().replace(" ", "-"), "border")
      )}
    >
      <div className="flex items-start justify-between py-2">
        <div className="flex-1">
          <span className="text-xs text-gray-500">{activityLabel}</span>
          <div className="mb-2">
            <h3 className="font-semibold text-base text-gray-900 mb-1">{activity.title}</h3>
            <div className="flex items-center justify-between">
              <StatusBadge status={activity.status} />
            </div>
            {formattedActivityDate ? (
              <div className="text-xs text-gray-500 mt-1">{formattedActivityDate}</div>
            ) : null}
            <div className="mt-2 space-y-1 text-sm text-gray-700">
              <p>
                <span className="font-semibold">Start Time :</span>{" "}
                {typeof activityDataRec?.start_time === "string" &&
                activityDataRec.start_time.trim()
                  ? formatTime(activityDataRec.start_time)
                  : "—"}
              </p>

              <p>
                <span className="font-semibold">Duration :</span>{" "}
                {getDuration(resolvedStart, resolvedEnd)}
              </p>
            </div>
          </div>
          {showProgress && (
            <div className="flex items-center justify-between mb-2">
              <div className="w-full bg-[#C4D3F2] rounded-full h-2">
                <div
                  className={cn("h-2 rounded-full transition-all duration-300 bg-green-600")}
                  style={{ width: `${activity.progress}%` }}
                />
              </div>
              <span className="text-sm font-medium text-gray-700 min-w-[40px] text-right">
                {activity.progress}%
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {showActions && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEditActivity?.(activity)}>Edit</DropdownMenuItem>
                <DropdownMenuItem onClick={() => onArchive?.(activity)}>Archive</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {hasVisits && <AccordionTrigger className="hover:no-underline w-auto p-0 h-8" />}
        </div>
      </div>
      <AccordionContent className="pt-0 pb-4">
        {hasVisits ? (
          isVisitSource ? (
            <div className="mt-3 pt-3 border-t">
              {visitTasks.length ? (
                <Accordion type="multiple" className="space-y-2">
                  {visitTasks.map(task => (
                    <DiaryTaskItem
                      key={task.id}
                      task={task}
                      activityId={uniqueActivityId}
                      visitId={activity.visits?.[0]?.id ?? activity.id}
                    />
                  ))}
                </Accordion>
              ) : (
                <div className="text-sm text-gray-500 mt-3 pt-3 pl-4">
                  No tasks available for this visit
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3 pt-3 border-t">
              <Accordion type="multiple" className="space-y-2">
                {activity.visits.map((visit, visitIndex) => (
                  <DiaryVisitItem
                    key={visit.id}
                    visit={visit}
                    activityId={uniqueActivityId}
                    activityIndex={activityIndex}
                    visitIndex={visitIndex}
                    activity={activity}
                    onEditActivity={onEditActivity}
                  />
                ))}
              </Accordion>
            </div>
          )
        ) : (
          <div className="text-sm text-gray-500 mt-3 pt-3 pl-4">No visits available</div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}
