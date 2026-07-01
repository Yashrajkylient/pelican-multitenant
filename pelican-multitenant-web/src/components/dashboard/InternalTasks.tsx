"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clipboard, Edit, Eye, Lock, MoreVertical } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MODULE_PERMISSIONS } from "@/config/modulePermissions";
import StatusBadge from "../ui/StatusBadge";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "next/navigation";

interface InternalTask {
  id: number;
  title: string;
  status: string;
  priority: string;
  due_date: string;
  assignees: { name: string }[];
  category_name: string;
}
interface InternalTasksProps {
  tasks: InternalTask[];
  onEdit?: (taskId: number) => void;
  onTaskComplete?: (task: InternalTask, newStatus: "pending" | "completed" | "cancelled") => void;
  isLoading?: boolean;
}

export function InternalTasks({
  tasks,
  onEdit,
  onTaskComplete,
  isLoading = false,
}: InternalTasksProps) {
  const router = useRouter();

  const handleView = (taskId: number) => {
    router.push(`/admin/internal-tasks/${taskId}`);
  };

  const handleEdit = (taskId: number) => {
    if (onEdit) {
      onEdit(taskId);
    } else {
      router.push(`/admin/internal-tasks/${taskId}`);
    }
  };

  const { can } = usePermissions();
  const canView = can("internal_tasks", MODULE_PERMISSIONS.internal_tasks.canView);
  const canEdit = can("internal_tasks", MODULE_PERMISSIONS.internal_tasks.canEdit);
  const canChangeStatus = can("internal_tasks", MODULE_PERMISSIONS.internal_tasks.canChangeStatus);

  return (
    <Card className={cn("flex flex-col h-full max-h-[600px] relative", !canView && "opacity-60")}>
      {!canView && (
        <div className="absolute top-2 right-2 z-10">
          <Lock className="h-4 w-4 text-gray-500" />
        </div>
      )}
      <CardHeader className="flex-shrink-0 bg-[#F7F9FD] rounded-t-lg">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold text-gray-900">
          <Clipboard className="h-5 w-5" />
          Internal Tasks
        </CardTitle>
      </CardHeader>
      <div className="scrollbar pb-2">
        <div className="force-overflow">
          <CardContent className="mt-2 px-2 pb-2">
            {isLoading ? (
              <div className="space-y-2 pb-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap justify-between items-start gap-3 border-b pb-3 last:border-b-0 bg-[#F7F9FD] rounded-lg p-2"
                  >
                    <div className="flex-1">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-24 mt-2" />
                      <Skeleton className="h-3 w-32 mt-2" />
                      <div className="flex items-center gap-2 mt-3">
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-2">
                        <Skeleton className="h-5 w-24" />
                        <Skeleton className="h-8 w-8 rounded" />
                      </div>
                      <Skeleton className="h-4 w-20 mt-1" />
                    </div>
                  </div>
                ))}
              </div>
            ) : tasks && tasks.length > 0 ? (
              <div className="space-y-2 pb-4">
                {tasks.map(task => (
                  <div
                    key={task.id}
                    className="flex flex-wrap justify-between items-start gap-3 border-b pb-3 last:border-b-0 bg-[#F7F9FD] rounded-lg p-2"
                  >
                    <div className="flex-1 internal-task-name">
                      <h4
                        className="font-medium text-gray-900 truncate max-w-[150px] internal-task-name"
                        title={task.title}
                      >
                        {task.title}
                      </h4>
                      <p className="text-xs text-slate-600 max-w-[150px] internal-task-name">
                        {task.category_name || "N/A"}
                      </p>

                      <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1 max-w-[150px] internal-task-name">
                        {Array.isArray(task.assignees) && task.assignees.length > 0 ? (
                          <>
                            {task.assignees
                              .slice(0, 2)
                              .map(a => a.name)
                              .join(", ")}
                            {task.assignees.length > 2 && (
                              <span> +{task.assignees.length - 2} more</span>
                            )}
                          </>
                        ) : (
                          "N/A"
                        )}
                      </p>

                      <div className="flex items-center gap-2 mt-2">
                        <StatusBadge status={task.status ?? ""} />
                        <StatusBadge status={task.priority ?? "low"} />
                      </div>
                    </div>

                    {/* Right side */}
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex  flex-wrap items-center gap-2">
                        {canChangeStatus && (
                          <label className="flex items-center gap-2 cursor-pointer">
                            <Checkbox
                              checked={task.status === "completed"}
                              onCheckedChange={checked => {
                                if (onTaskComplete) {
                                  onTaskComplete(task, checked ? "completed" : "pending");
                                }
                              }}
                            />
                            <span className="text-sm text-gray-600">Complete</span>
                          </label>
                        )}
                        {(canView || canEdit) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleView(task.id!)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View
                              </DropdownMenuItem>
                              {canEdit && (
                                <DropdownMenuItem onClick={() => handleEdit(task.id!)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit Task
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                      <span className="text-sm font-medium text-slate-600 mt-1">
                        {task.due_date || ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] pb-4">
                <p className="text-sm text-gray-500 text-center">No internal tasks available.</p>
              </div>
            )}
          </CardContent>
        </div>
      </div>
      {/* <ScrollArea className="h-full ">
        <CardContent className=" space-y-4 flex-1 min-h-[400px] mt-2 px-2 pb-2">
          {tasks && tasks.length > 0 ? (
            <div className="space-y-2 pb-4">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex justify-between items-start gap-3 border-b pb-3 last:border-b-0 bg-[#F7F9FD] rounded-lg p-2"
                >
                  <div className="flex-1">
                    <h4
                      className="font-medium text-gray-900 truncate max-w-[200px]"
                      title={task.title}
                    >
                      {task.title}
                    </h4>
                    <p className="text-xs text-slate-600">
                      {task.category_name || "N/A"}
                    </p>

                    <p className="text-xs text-slate-600 flex flex-wrap items-center gap-1">
                      {Array.isArray(task.assignees) && task.assignees.length > 0 ? (
                        <>
                          {task.assignees
                            .slice(0, 2)
                            .map((a) => a.name)
                            .join(", ")}
                          {task.assignees.length > 2 && (
                            <span> +{task.assignees.length - 2} more</span>
                          )}
                        </>
                      ) : (
                        "N/A"
                      )}
                    </p>

                    <div className="flex items-center gap-2 mt-2">
                      <StatusBadge status={task.status} />
                      <StatusBadge status={task.priority ?? "low"} />
                    </div>
                  </div>

                  
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={task.status === "completed"}
                          onCheckedChange={(checked) => {
                            if (onTaskComplete) {
                              onTaskComplete(task, checked ? "completed" : "pending");
                            }
                          }}
                        />
                        <span className="text-sm text-gray-600">Complete</span>
                      </label>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleView(task.id)}>
                            <Eye className="h-4 w-4 mr-2" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(task.id)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit Task
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <span className="text-sm font-medium text-slate-600 mt-1">
                      {task.due_date || ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] pb-4">
              <p className="text-sm text-gray-500 text-center">
                No internal tasks available.
              </p>
            </div>
          )}
        </CardContent>
      </ScrollArea> */}
    </Card>
  );
}
