"use client";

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
import { MoreVertical, Plus } from "lucide-react";
import type {
  ProjectLevelData,
  ProjectMilestoneTask,
  ProjectMilestoneVisit,
  ProjectMilestoneWithDetails,
} from "@/types/projectTypes";
import { cn, getStatusColor } from "@/lib/utils";

import ActivityTypeModal from "@/components/dashboard/ActivityTypeModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import StatusBadge from "@/components/ui/StatusBadge";
import { useState } from "react";

interface ProjectTimelineProps {
  milestones: ProjectMilestoneWithDetails[];
  projectLevelData?: ProjectLevelData | null;
  onRefresh: () => void;
  onAddMilestone: () => void;
  onAddVisit: () => void;
  onAddTask: () => void;
  onEditMilestone: (m: ProjectMilestoneWithDetails) => void;
  onEditVisit: (visit: ProjectMilestoneVisit) => void;
  onEditTask?: (task: ProjectMilestoneTask) => void;
  onTaskComplete?: (task: ProjectMilestoneTask, checked: boolean) => void;
  onNavigateVisit?: (visitId: number) => void;
  onNavigateTask?: (taskId: number) => void;
  canEditProject?: boolean;
  canEditVisit?: boolean;
  canEditTask?: boolean;
  canViewVisit?: boolean;
  canViewTask?: boolean;
  isArchived?: boolean;
}

function TaskRow({
  task,
  isStandalone,
  onTaskComplete,
  onNavigate,
  canEditTask,
}: {
  task: ProjectMilestoneTask;
  isStandalone?: boolean;
  onTaskComplete?: (task: ProjectMilestoneTask, checked: boolean) => void;
  onNavigate?: (taskId: number) => void;
  canEditTask?: boolean;
}) {
  const statusKey = (task.status || "pending").toLowerCase().replace(/\s+/g, "-");
  // Always color the left border based on the TASK status, not the visit status
  const borderColor = getStatusColor(statusKey, "border");
  return (
    <div
      className={cn(
        "flex items-center gap-2 border-0 py-2 rounded-r",
        isStandalone ? "border-l-4 pl-4" : "border-l-2 pl-3",
        borderColor
      )}
    >
      <div
        className="flex-1 min-w-0 cursor-pointer overflow-hidden"
        onClick={() => onNavigate?.(task.id)}
      >
        <span className="text-xs text-gray-500">Task</span>
        <p className="text-sm font-medium text-gray-900 truncate min-w-0 block" title={task.title}>
          {task.title}
        </p>
      </div>
      {canEditTask && onTaskComplete && (
        <label className="flex items-center gap-2 cursor-pointer flex-shrink-0">
          <Checkbox
            checked={task.status === "completed"}
            onCheckedChange={checked => onTaskComplete(task, checked as boolean)}
            onClick={e => e.stopPropagation()}
          />
          <span className="text-xs text-gray-600 whitespace-nowrap">Complete</span>
        </label>
      )}
    </div>
  );
}

function VisitBlock({
  visit,
  milestoneId,
  onEditVisit,
  onTaskComplete,
  onNavigateVisit,
  onNavigateTask,
  canEditVisit,
  canEditTask,
  canViewTask,
}: {
  visit: ProjectMilestoneVisit;
  milestoneId: number;
  onEditVisit: (v: ProjectMilestoneVisit) => void;
  onTaskComplete?: (task: ProjectMilestoneTask, checked: boolean) => void;
  onNavigateVisit?: (visitId: number) => void;
  onNavigateTask?: (taskId: number) => void;
  canEditVisit?: boolean;
  canEditTask?: boolean;
  canViewTask?: boolean;
}) {
  const visibleTasks = canViewTask ? visit.tasks || [] : [];
  const taskCount = visibleTasks.length;
  const hasTasks = taskCount > 0;

  return (
    <AccordionItem
      value={`visit-${milestoneId}-${visit.id}`}
      className={cn(
        "border-0 border-l-4 px-4 rounded-r pr-0",
        getStatusColor(visit.status, "border")
      )}
    >
      <div className="flex items-start justify-between py-2">
        <div
          className="flex-1 min-w-0 cursor-pointer overflow-hidden"
          onClick={() => onNavigateVisit?.(visit.id)}
        >
          <span className="text-xs text-gray-500">Visit</span>
          <p
            className="text-sm font-medium text-gray-900 truncate min-w-0 block"
            title={visit.title}
          >
            {visit.title}
          </p>
          <div className="flex items-center justify-between mt-1">
            <StatusBadge status={visit.status} />
            <span className="text-xs font-medium text-gray-700">
              {taskCount} Task{taskCount !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {canEditVisit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={e => e.stopPropagation()}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEditVisit(visit)}>Edit</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <AccordionTrigger className="hover:no-underline w-auto p-0 h-8" />
        </div>
      </div>
      <AccordionContent className="pb-2 pt-0">
        {hasTasks ? (
          <div className="space-y-1 mt-2">
            {visibleTasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                onTaskComplete={onTaskComplete}
                onNavigate={onNavigateTask}
                canEditTask={canEditTask}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 mt-2 pl-4">No tasks for this visit</p>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

function MilestoneBlock({
  milestone,
  onEditMilestone,
  onEditVisit,
  onTaskComplete,
  onNavigateVisit,
  onNavigateTask,
  canEditProject,
  canEditVisit,
  canEditTask,
  canViewVisit,
  canViewTask,
}: {
  milestone: ProjectMilestoneWithDetails;
  onEditMilestone: (m: ProjectMilestoneWithDetails) => void;
  onEditVisit: (v: ProjectMilestoneVisit) => void;
  onTaskComplete?: (task: ProjectMilestoneTask, checked: boolean) => void;
  onNavigateVisit?: (visitId: number) => void;
  onNavigateTask?: (taskId: number) => void;
  canEditProject?: boolean;
  canEditVisit?: boolean;
  canEditTask?: boolean;
  canViewVisit?: boolean;
  canViewTask?: boolean;
}) {
  const hasVisits = canViewVisit && milestone.visits?.length > 0;
  const hasStandalone = canViewTask && milestone.standalone_tasks?.length > 0;
  const hasContent = hasVisits || hasStandalone;

  return (
    <AccordionItem
      value={`milestone-${milestone.id}`}
      className="px-4 border-l-4 pr-0 border-l-[#C4D3F2] border-t-0 border-r-0 border-b border-b-gray-200 rounded-r"
    >
      <div className="flex items-center justify-between py-2">
        <div className="flex-1 min-w-0 overflow-hidden">
          <span className="text-xs text-gray-500">Milestone</span>
          <h3
            className="font-semibold text-base text-gray-900 truncate min-w-0 block"
            title={milestone.title}
          >
            {milestone.title}
          </h3>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          {canEditProject && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEditMilestone(milestone)}>Edit</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <AccordionTrigger className="hover:no-underline w-auto p-0 h-8" />
        </div>
      </div>
      <AccordionContent className="pt-0 pb-4">
        {hasContent ? (
          <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
            {hasVisits && (
              <Accordion type="multiple" className="space-y-2">
                {milestone.visits.map(visit => (
                  <VisitBlock
                    key={visit.id}
                    visit={visit}
                    milestoneId={milestone.id}
                    onEditVisit={onEditVisit}
                    onTaskComplete={onTaskComplete}
                    onNavigateVisit={onNavigateVisit}
                    onNavigateTask={onNavigateTask}
                    canEditVisit={canEditVisit}
                    canEditTask={canEditTask}
                    canViewTask={canViewTask}
                  />
                ))}
              </Accordion>
            )}
            {hasStandalone && (
              <div className="space-y-1 mt-2">
                {milestone.standalone_tasks.map(task => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    isStandalone
                    onTaskComplete={onTaskComplete}
                    onNavigate={onNavigateTask}
                    canEditTask={canEditTask}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-500 mt-3 pt-3 pl-4">No visits or tasks</p>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

export default function ProjectTimeline({
  milestones,
  projectLevelData,
  onRefresh: _onRefresh,
  onAddMilestone,
  onAddVisit,
  onAddTask,
  onEditMilestone,
  onEditVisit,
  onEditTask: _onEditTask,
  onTaskComplete,
  onNavigateVisit,
  onNavigateTask,
  canEditProject = true,
  canEditVisit = true,
  canEditTask = true,
  canViewVisit = true,
  canViewTask = true,
  isArchived = false,
}: ProjectTimelineProps) {
  const canAdd = (canEditProject || canEditVisit || canEditTask) && !isArchived;
  const [showActivityModal, setShowActivityModal] = useState(false);
  const handleActivityTypeSelect = (type: "project" | "visit" | "task") => {
    setShowActivityModal(false);
    if (type === "visit") onAddVisit();
    if (type === "task") onAddTask();
  };

  // Project-level data
  const projectVisits = projectLevelData?.visits || [];
  const projectStandaloneTasks = projectLevelData?.standalone_tasks || [];
  const hasProjectVisits = canViewVisit && projectVisits.length > 0;
  const hasProjectTasks = canViewTask && projectStandaloneTasks.length > 0;
  const hasProjectLevelContent = hasProjectVisits || hasProjectTasks;
  const hasMilestones = milestones?.length > 0;
  const hasAnyContent = hasProjectLevelContent || hasMilestones;

  return (
    <>
      <Card className="bg-transparent flex flex-col rounded-none border-0 shadow-none text-card-foreground">
        <CardHeader className="notes-and-files-header  px-4 py-2 border-b border-t bg-slate-50 ">
          <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
            <div>
              <CardTitle className="text-xl font-bold text-gray-800">Project Timeline</CardTitle>
              <p className="text-sm text-gray-600 mt-1">Track progress throughout the project</p>
            </div>
            {canAdd && (
              <div className="flex items-center gap-2 flex-shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onAddMilestone}
                  className="border-[#C4D3F2] bg-[#C4D3F2] text-black hover:bg-[#A8BCE8] hover:text-black"
                >
                  <Plus className="w-4 h-4" />
                  New Milestone
                </Button>
                <Button type="button" variant="default" onClick={() => setShowActivityModal(true)}>
                  <Plus className="w-4 h-4" />
                  New Activity
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="mt-2 px-0 pr-4 pb-4 min-h-[300px]">
          {hasAnyContent ? (
            <Accordion type="multiple" className="space-y-2" defaultValue={[]}>
              {/* Project-Level Visits */}
              {hasProjectVisits &&
                projectVisits.map(visit => (
                  <VisitBlock
                    key={`project-visit-${visit.id}`}
                    visit={visit}
                    milestoneId={0}
                    onEditVisit={onEditVisit}
                    onTaskComplete={onTaskComplete}
                    onNavigateVisit={onNavigateVisit}
                    onNavigateTask={onNavigateTask}
                    canEditVisit={canEditVisit}
                    canEditTask={canEditTask}
                    canViewTask={canViewTask}
                  />
                ))}

              {/* Project-Level Standalone Tasks */}
              {hasProjectTasks &&
                projectStandaloneTasks.map(task => {
                  const statusKey = (task.status || "pending").toLowerCase().replace(/\s+/g, "-");
                  const borderColor = getStatusColor(statusKey, "border");
                  return (
                    <AccordionItem
                      key={`project-task-${task.id}`}
                      value={`standalone-task-${task.id}`}
                      className={cn("border-0 border-l-4 px-4 rounded-r", borderColor)}
                    >
                      <div className="flex items-center justify-between py-2">
                        <div
                          className="flex-1 min-w-0 cursor-pointer overflow-hidden"
                          onClick={() => onNavigateTask?.(task.id)}
                        >
                          <span className="text-xs text-gray-500">Task</span>
                          <p
                            className="text-sm font-medium text-gray-900 truncate min-w-0 block"
                            title={task.title}
                          >
                            {task.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {canEditTask && onTaskComplete && (
                            <label className="flex items-center gap-2 cursor-pointer flex-shrink-0">
                              <Checkbox
                                checked={task.status === "completed"}
                                onCheckedChange={checked =>
                                  onTaskComplete(task, checked as boolean)
                                }
                                onClick={e => e.stopPropagation()}
                              />
                              <span className="text-xs text-gray-600 whitespace-nowrap">
                                Complete
                              </span>
                            </label>
                          )}
                        </div>
                      </div>
                    </AccordionItem>
                  );
                })}

              {/* Milestones */}
              {milestones.map(milestone => (
                <MilestoneBlock
                  key={milestone.id}
                  milestone={milestone}
                  onEditMilestone={onEditMilestone}
                  onEditVisit={onEditVisit}
                  onTaskComplete={onTaskComplete}
                  onNavigateVisit={onNavigateVisit}
                  onNavigateTask={onNavigateTask}
                  canEditProject={canEditProject}
                  canEditVisit={canEditVisit}
                  canEditTask={canEditTask}
                  canViewVisit={canViewVisit}
                  canViewTask={canViewTask}
                />
              ))}
            </Accordion>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[300px] text-gray-500">
              <p className="text-sm">No milestones, visits, or tasks yet.</p>
              <p className="text-xs mt-1">Add a milestone or activity to get started.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <ActivityTypeModal
        isOpen={showActivityModal}
        onClose={() => setShowActivityModal(false)}
        onSelectType={handleActivityTypeSelect}
        showProject={false}
      />
    </>
  );
}
