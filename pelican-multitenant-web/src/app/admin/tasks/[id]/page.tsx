"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bookmark,
  Briefcase,
  Calendar,
  ClipboardList,
  Edit,
  Eye,
  FileText,
  Flag,
  ListChecks,
  MoreVertical,
  Pencil,
  User,
  Users,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatTime, sanitizeUrl } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { Separator } from "@/components/ui/separator";
import SiteVisitForm from "@/components/siteVisits/SiteVisitForm";
import StatusBadge from "@/components/ui/StatusBadge";
import TaskForm from "@/components/tasks/TaskForm";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import type { LucideIcon } from "lucide-react";
import type { SiteVisit } from "@/types/siteVisitTypes";
import type { Task } from "@/types/taskTypes";
import { getErrorMessage } from "@/lib/utils";
import { getParam } from "@/lib/nextNavigation";
import ConflictAlertModal, {
  type TimeSlotConflictInfo,
} from "@/components/ui/conflict-alert-modal";

function TaskDetailsContent() {
  const id = getParam(useParams(), "id");
  const router = useRouter();
  const {
    task,
    fetchTaskById,
    editTask,
    removeTask,
    unarchiveTask,
    detailLoading,
    actionLoading,
    saveTaskAsTemplate,
  } = useTaskStore();
  const {
    siteVisit,
    editSiteVisit,
    fetchSiteVisitById,
    detailLoading: visitDetailLoading,
    actionLoading: visitActionLoading,
  } = useSiteVisitStore();
  const { canDelete, canEdit } = useModulePermissions("tasks");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictInfo, setConflictInfo] = useState<TimeSlotConflictInfo | null>(null);
  const [conflictSubmitting, setConflictSubmitting] = useState(false);
  const conflictPendingPayloadRef = useRef<TaskFormSubmitData | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: "default" | "destructive";
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // visit edit
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<SiteVisit | null>(null);
  const [isVisitSubmitting, setIsVisitSubmitting] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTaskById(Number(id));
    }
  }, [id, fetchTaskById]);

  const handleCloseTaskForm = () => setShowTaskForm(false);

  //  Edit handler
  const handleEdit = () => {
    if (!canEdit) return;
    setShowTaskForm(true);
  };

  type TaskFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof TaskForm>["onSubmit"]>
  >[0];

  const handleFormSubmit = async (data: TaskFormSubmitData) => {
    try {
      setIsSubmitting(true);
      if (!id) throw new Error("Task id missing");
      await editTask(Number(id), data as unknown as Partial<Task>);
      toast({ title: "Success", description: "Task updated successfully." });
      fetchTaskById(Number(id));
      setShowTaskForm(false);
    } catch (err: unknown) {
      const errObj = err as Record<string, unknown>;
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
        toast({
          title: "Error",
          description: getErrorMessage(err, "Something went wrong"),
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Archive handler
  const handleArchive = () => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the task "${task?.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          if (!id) return;
          const err = await removeTask(Number(id));
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Task archived successfully." });
            router.push("/admin/tasks");
          }
        } catch (err: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(err, "Something went wrong while archiving."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          setConfirmModal(null);
        }
      },
    });
  };

  // Unarchive handler
  const handleUnarchive = () => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will unarchive the task "${task?.title}".`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          if (!id) return;
          const err = await unarchiveTask(Number(id));
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Task unarchived successfully." });
            fetchTaskById(Number(id));
          }
        } catch (err: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(err, "Something went wrong while unarchiving."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          setConfirmModal(null);
        }
      },
    });
  };

  // Visit edit handler
  useEffect(() => {
    if (siteVisit) {
      setSelectedVisit(siteVisit);
    }
  }, [siteVisit]);

  const handleEditVisit = async (visit: SiteVisit) => {
    await fetchSiteVisitById(visit.id);
    setShowVisitForm(true);
  };

  const handleSaveAsTemplate = async () => {
    try {
      const taskId = task?.id;

      if (!taskId) {
        toast({
          title: "Error",
          description: "Task id not found",
          variant: "destructive",
        });
        return;
      }

      await saveTaskAsTemplate(taskId);

      toast({
        title: "Success",
        description: "Task saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save task as template"),
        variant: "destructive",
      });
    }
  };

  type VisitFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof SiteVisitForm>["onSubmit"]>
  >[0];

  const handleVisitFormSubmit = async (data: VisitFormSubmitData) => {
    if (!selectedVisit) return;

    try {
      setIsVisitSubmitting(true);
      await editSiteVisit(selectedVisit.id, data as unknown as Partial<SiteVisit>);
      toast({ title: "Success", description: "Visit updated successfully." });
      if (id) fetchTaskById(Number(id));
      setShowVisitForm(false);
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(err, "Something went wrong"),
        variant: "destructive",
      });
    } finally {
      setIsVisitSubmitting(false);
    }
  };

  const Field = ({
    icon: _Icon,
    label,
    value,
  }: {
    icon: LucideIcon;
    label: string;
    value: React.ReactNode;
  }) => (
    <div className="flex items-start gap-2">
      <div>
        <p className="text-gray-500">{label}</p>
        <div className="text-sm">{value}</div>
      </div>
    </div>
  );

  return (
    <>
      <MainLayout>
        <FullScreenLoader
          isLoading={detailLoading || actionLoading || visitDetailLoading || visitActionLoading}
        />
        {/* Handle invalid or missing site visit */}
        {!detailLoading && !task ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <p className="text-gray-500 text-lg font-medium mb-4">No tasks found.</p>
            <Button
              onClick={() => router.push("/admin/tasks")}
              variant="outline"
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Go Back
            </Button>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden data-details-page">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-2 border-b bg-slate-50 data-details-page-header">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Task Details</h2>
                  <p className="text-sm text-gray-500">Task</p>
                </div>
                <div className="flex items-center gap-2">
                  {((!task?.is_archived && canEdit) || canDelete) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-2 rounded-full hover:bg-gray-200 transition">
                          <MoreVertical className="h-5 w-5 text-gray-600" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        {!task?.is_archived && canEdit && (
                          <DropdownMenuItem
                            onClick={handleEdit}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                        )}
                        {!task?.is_archived && canEdit && (
                          <DropdownMenuItem
                            onClick={handleSaveAsTemplate}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <Bookmark className="h-4 w-4" />
                            Save as template
                          </DropdownMenuItem>
                        )}

                        {!task?.is_archived && canEdit && <DropdownMenuSeparator />}

                        {canDelete &&
                          (!task?.is_archived ? (
                            <DropdownMenuItem
                              onClick={handleArchive}
                              className="flex items-center gap-2 cursor-pointer text-red-600"
                            >
                              <Archive className="h-4 w-4" />
                              Archive
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={handleUnarchive}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <ArchiveRestore className="h-4 w-4" />
                              Unarchive
                            </DropdownMenuItem>
                          ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>

              {/* Details */}
              <div className="sm:grid block sm:grid-cols-2 gap-4 p-6 text-sm data-details-page-content">
                <Field icon={ListChecks} label="Task Title" value={task?.title || "N/A"} />
                <Field icon={FileText} label="Description" value={task?.description || "N/A"} />
                <Field icon={User} label="Customer" value={task?.customer_name || "N/A"} />
                <Field icon={Briefcase} label="Project" value={task?.project_title || "N/A"} />
                <Field
                  icon={Users}
                  label="Assignee To"
                  value={
                    task?.assignees?.length ? task.assignees.map(a => a.name).join(", ") : "N/A"
                  }
                />
                <Field icon={ListChecks} label="Milestone" value={task?.milestone_title || "N/A"} />
                <Field
                  icon={Calendar}
                  label="Start Date"
                  value={task?.start_date ? formatDate(task.start_date) : "N/A"}
                />
                <Field
                  icon={Calendar}
                  label="Start Time"
                  value={task?.start_time ? formatTime(task.start_time) : "N/A"}
                />
                <Field
                  icon={Calendar}
                  label="End Date"
                  value={task?.due_date ? formatDate(task?.due_date) : "N/A"}
                />
                <Field
                  icon={Calendar}
                  label="End Time"
                  value={task?.due_time ? formatTime(task.due_time) : "N/A"}
                />
                <Field
                  icon={Flag}
                  label="Priority"
                  value={<StatusBadge status={task?.priority || " "} />}
                />
                <Field
                  icon={ClipboardList}
                  label="Status"
                  value={<StatusBadge status={task?.status || " "} />}
                />
                <div className="col-span-2">
                  <Separator />
                </div>
              </div>
              {/* <div className="notes-and-files m-6 mt-0"> */}
              <div className="notes-and-files">
                <div className="notes-and-files-header flex items-center justify-between px-6 py-2 border-b border-t bg-slate-50 data-details-page-header">
                  <h3 className="text-xl font-bold text-gray-800">Notes and Files</h3>
                </div>
                <Field
                  icon={FileText}
                  label="Notes"
                  value={
                    task?.notes?.length ? (
                      <div className="text-slate-700 dark:text-slate-200">
                        {task.notes.map((n: { id?: number | string; note?: string }) => (
                          <div key={n.id ?? n.note}>{n.note}</div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )
                  }
                />
                <Field
                  icon={FileText}
                  label="Files"
                  value={
                    task?.attachments && task.attachments.length > 0 ? (
                      <ul className="list-disc list-inside mt-1">
                        {task.attachments.map(
                          (file: { id?: number | string; file_url: string; file_name: string }) => (
                            <li key={file.id ?? file.file_url} className="flex items-center gap-2">
                              <a
                                href={sanitizeUrl(file.file_url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline"
                              >
                                {file.file_name}
                              </a>
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      "N/A"
                    )
                  }
                />
              </div>
              <div className="col-span-2 m-6 mt-0">
                <Separator />
              </div>

              {/* Associated Visits */}
              <div className="col-span-2 m-6 mt-0">
                <div className="flex items-center gap-2 mb-3">
                  {/* <Calendar size={16} className="text-gray-600" /> */}
                  <h3 className="text-sm font-medium text-gray-700">Associated To Visits</h3>
                </div>

                {task?.associated_visits?.length ? (
                  <div className="space-y-4">
                    {task.associated_visits.map(visit => {
                      const operativeNames = visit.operatives?.map(o => o.name).join(", ") || "N/A";
                      const address = visit.addresses?.[0]
                        ? `${visit.addresses[0].address_line1}, ${visit.addresses[0].city}`
                        : "N/A";

                      return (
                        <div key={visit.id} className="p-4 border rounded-lg bg-slate-50 relative">
                          {/* Date & Status */}
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-medium text-slate-700">
                              {visit.date && visit.time
                                ? dayjs(`${visit.date} ${visit.time}`).format("MMM D, YYYY")
                                : "N/A"}
                            </span>
                            <StatusBadge status={visit?.status || "unknown"} />
                          </div>

                          {/* Time */}
                          <p className="text-sm text-slate-500 mb-2">
                            {visit.time ? formatTime(visit.time) : "N/A"}
                          </p>

                          {/* Reason */}
                          <h4 className="font-semibold text-slate-900 mb-1">
                            {visit.title || "Site Visit"}
                          </h4>

                          {/* Customer & Address */}
                          <p className="text-sm text-slate-600">
                            {visit.customer_name} | {address}
                          </p>

                          {/* Operative */}
                          <p className="text-sm text-slate-600 mt-1">
                            <span className="text-slate-500">Operative:</span> {operativeNames}
                          </p>

                          {/* Dropdown Menu */}
                          <div className="absolute top-2 right-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => router.push(`/admin/site-visits/${visit.id}`)}
                                >
                                  <Eye className="h-4 w-4 mr-2" />
                                  View Visit
                                </DropdownMenuItem>
                                {!visit.is_archived && !task?.is_archived && (
                                  <DropdownMenuSeparator />
                                )}
                                {!visit.is_archived && !task?.is_archived && (
                                  <DropdownMenuItem onClick={() => handleEditVisit(visit)}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">N/A</p>
                )}
              </div>
            </div>
          </>
        )}
      </MainLayout>
      {/* Task Form Modal for Edit */}
      {showTaskForm && (
        <TaskForm
          isOpen={showTaskForm}
          onClose={handleCloseTaskForm}
          onSubmit={handleFormSubmit}
          projectId={task?.project_id}
          initialData={task}
          isSubmitting={isSubmitting}
          context="task"
          preventInteractDismiss={conflictModalOpen}
        />
      )}

      {/* Visit Form Modal */}
      {showVisitForm && selectedVisit && (
        <SiteVisitForm
          isOpen={showVisitForm}
          onClose={() => setShowVisitForm(false)}
          onSubmit={handleVisitFormSubmit}
          projectId={selectedVisit.project_id}
          initialData={selectedVisit}
          isSubmitting={isVisitSubmitting}
          context="visit"
        />
      )}

      {/* Confirmation Modal for Delete */}
      {confirmModal && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          onClose={() => setConfirmModal(null)}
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
          const pending = conflictPendingPayloadRef.current;
          if (!pending || !id) return;
          try {
            setConflictSubmitting(true);
            await editTask(Number(id), {
              ...pending,
              proceed_anyway: true,
            } as unknown as Partial<Task> & { proceed_anyway: true });
            toast({ title: "Success", description: "Task updated successfully." });
            fetchTaskById(Number(id));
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
}

export default function TaskDetails() {
  return (
    <PermissionGuardWrapper module="tasks" action="view">
      <TaskDetailsContent />
    </PermissionGuardWrapper>
  );
}
