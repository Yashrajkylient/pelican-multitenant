"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  Clock,
  FileText,
  MoreVertical,
  Pencil,
  Tag,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, formatTime, getErrorMessage } from "@/lib/utils";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import InternalTaskForm from "@/components/internalTasks/InternalTaskForm";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import StatusBadge from "@/components/ui/StatusBadge";
import customParseFormat from "dayjs/plugin/customParseFormat";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useInternalTaskStore } from "@/store/useInternalTaskStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { getParam } from "@/lib/nextNavigation";

dayjs.extend(customParseFormat);

function InternalTaskDetails() {
  const id = getParam(useParams(), "id");
  const router = useRouter();
  const { task, fetchTaskById, editTask, removeTask, unarchiveTask, detailLoading, actionLoading } =
    useInternalTaskStore();
  const { canDelete, canEdit } = useModulePermissions("internal_tasks");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmModal, setConfirmModal] = useState<null | {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: "default" | "destructive";
    onConfirm: () => Promise<void> | void;
  }>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    if (id) {
      fetchTaskById(Number(id));
    }
  }, [id, fetchTaskById]);

  const handleCloseTaskForm = () => setShowTaskForm(false);

  // Edit handler
  const handleEdit = () => {
    if (!canEdit) return;
    if (task) {
      setShowTaskForm(true);
    }
  };

  type InternalTaskFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof InternalTaskForm>["onSubmit"]>
  >[0];

  const handleFormSubmit = async (data: InternalTaskFormSubmitData) => {
    try {
      setIsSubmitting(true);
      if (!id) throw new Error("Internal task id missing");
      await editTask(Number(id), data);
      toast({ title: "Success", description: "Internal task updated successfully." });
      fetchTaskById(Number(id));
      setShowTaskForm(false);
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(err, "Something went wrong"),
        variant: "destructive",
      });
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
            router.push("/admin/internal-tasks");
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
        <FullScreenLoader isLoading={detailLoading || actionLoading} />
        {/* Handle invalid or missing task */}
        {!detailLoading && !task ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <p className="text-gray-500 text-lg font-medium mb-4">No internal task found.</p>
            <Button
              onClick={() => router.push("/admin/internal-tasks")}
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
                  <h2 className="text-xl font-bold text-gray-800">Internal Task Details</h2>
                  <p className="text-sm text-gray-500">Internal Task</p>
                </div>
                <div className="flex items-center gap-2">
                  {((!task?.is_archived && canEdit) || canDelete) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-2 rounded-full hover:bg-gray-200 transition">
                          <MoreVertical className="h-5 w-5 text-gray-600" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-32">
                        {!task?.is_archived && canEdit && (
                          <DropdownMenuItem
                            onClick={handleEdit}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                        )}
                        {!task?.is_archived && canEdit && canDelete && <DropdownMenuSeparator />}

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
              <div className="p-6 task-details-page-content flex flex-wrap gap-4">
                <Field icon={FileText} label="Task Title" value={task?.title || "N/A"} />

                <div className="w-full">
                  <Field icon={FileText} label="Description" value={task?.description || "N/A"} />
                </div>

                <Field
                  icon={Users}
                  label="Assignee To"
                  value={
                    task?.assignee_details && task.assignee_details.length > 0
                      ? task.assignee_details.map(a => a.name).join(", ")
                      : "N/A"
                  }
                />

                <Field icon={Tag} label="Category" value={task?.category?.name || "N/A"} />
                <Field
                  icon={Calendar}
                  label="Start Date"
                  value={task?.start_date ? formatDate(task?.start_date) : "N/A"}
                />
                <Field
                  icon={Clock}
                  label="Start Time"
                  value={task?.start_time ? formatTime(task.start_time) : "N/A"}
                />
                <Field
                  icon={Calendar}
                  label="End Date"
                  value={task?.end_date ? formatDate(task?.end_date) : "N/A"}
                />

                <Field
                  icon={Clock}
                  label="End Time"
                  value={task?.end_time ? formatTime(task.end_time) : "N/A"}
                />
                <div className="flex items-start gap-2">
                  <Field
                    icon={FileText}
                    label="Status"
                    value={<StatusBadge status={task?.status || "pending"} />}
                  />
                </div>
                <Field
                  icon={Clock}
                  label="Estimated Duration"
                  value={task?.estimated_duration || "N/A"}
                />
              </div>
            </div>
          </>
        )}
      </MainLayout>

      {/* Task Form Modal for Edit */}
      {showTaskForm && task && (
        <InternalTaskForm
          isOpen={showTaskForm}
          onClose={handleCloseTaskForm}
          onSubmit={handleFormSubmit}
          initialData={task}
          isSubmitting={isSubmitting}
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
    </>
  );
}

export default function InternalTaskDetailsPage() {
  return (
    <PermissionGuardWrapper module="internal_tasks" action="view">
      <InternalTaskDetails />
    </PermissionGuardWrapper>
  );
}
