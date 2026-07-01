"use client";

import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle,
  Clock,
  Edit,
  Eye,
  FileText,
  Flag,
  ListChecks,
  MapPin,
  MoreVertical,
  Paperclip,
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
import React, { useEffect, useState } from "react";
import { formatDate, formatTime, sanitizeUrl } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";

import AddressListModal from "@/components/common/AddressListModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import { Separator } from "@/components/ui/separator";
import SiteVisitForm from "@/components/siteVisits/SiteVisitForm";
import StatusBadge from "@/components/ui/StatusBadge";
import TaskForm from "@/components/tasks/TaskForm";
import customParseFormat from "dayjs/plugin/customParseFormat";
import dayjs from "dayjs";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import type { LucideIcon } from "lucide-react";
import type { SiteVisit, SiteVisitAddress } from "@/types/siteVisitTypes";
import type { Task } from "@/types/taskTypes";
import { getErrorMessage } from "@/lib/utils";
import { getParam } from "@/lib/nextNavigation";
import ConflictAlertModal, {
  type TimeSlotConflictInfo,
} from "@/components/ui/conflict-alert-modal";

dayjs.extend(customParseFormat);

function SiteVisitDetailContent() {
  const id = getParam(useParams(), "id");
  const router = useRouter();

  const {
    siteVisit,
    fetchSiteVisitById,
    editSiteVisit,
    removeSiteVisit,
    unarchiveSiteVisit,
    detailLoading,
    actionLoading,
    saveSiteVisitAsTemplate,
  } = useSiteVisitStore();
  const { editTask } = useTaskStore();
  const { canDelete, canEdit, canView } = useModulePermissions("visits");
  const taskPermissions = useModulePermissions("tasks");

  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictInfo, setConflictInfo] = useState<TimeSlotConflictInfo | null>(null);
  const [conflictSubmitting, setConflictSubmitting] = useState(false);
  const conflictPendingPayloadRef = React.useRef<SiteVisitFormSubmitData | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    variant?: "default" | "destructive";
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [selectedTask, setSelectedTask] = useState<{ id: number } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalAddresses, setModalAddresses] = useState<SiteVisitAddress[]>([]);

  useEffect(() => {
    if (id) {
      fetchSiteVisitById(Number(id));
    }
  }, [id, fetchSiteVisitById]);

  const handleEdit = () => setShowForm(true);

  const handleCloseForm = () => setShowForm(false);

  type SiteVisitFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof SiteVisitForm>["onSubmit"]>
  >[0];

  const handleFormSubmit = async (data: SiteVisitFormSubmitData) => {
    if (!siteVisit) return;

    try {
      setIsSubmitting(true);
      await editSiteVisit(siteVisit.id, data as unknown as Partial<SiteVisit>);
      toast({ title: "Success", description: "Site visit updated successfully." });
      fetchSiteVisitById(siteVisit.id);
      setShowForm(false);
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
            String(conflict.conflict_type ?? "visit") === "task" ? "Task" : "Visit"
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

  const handleArchive = () => {
    if (!siteVisit) return;

    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the site visit "${siteVisit.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeSiteVisit(siteVisit.id);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Site visit archived successfully." });
            router.push("/admin/site-visits");
          }
        } catch (err: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(err, "Something went wrong."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          setConfirmModal(null);
        }
      },
    });
  };

  const handleUnarchive = () => {
    if (!siteVisit) return;

    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will unarchive the site visit "${siteVisit.title}".`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveSiteVisit(siteVisit.id);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Site visit unarchived successfully." });
            fetchSiteVisitById(siteVisit.id);
          }
        } catch (err: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(err, "Something went wrong."),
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
    <div className="flex items-start gap-2 min-w-0 pb-2">
      <div className="min-w-0 w-full">
        <p className="text-gray-500">{label}</p>
        <div className="text-sm break-words">{value}</div>
      </div>
    </div>
  );

  // Mark task complete/pending
  const handleMarkTaskComplete = async (
    task: { id: number; title?: string },
    newStatus: string
  ) => {
    setConfirmModal({
      isOpen: true,
      title: newStatus === "completed" ? "Mark Task as Complete" : "Mark Task as Pending",
      message:
        newStatus === "completed"
          ? `Are you sure you want to mark "${task.title}" as completed?`
          : `Are you sure you want to mark "${task.title}" as pending?`,
      confirmText: newStatus === "completed" ? "Yes, Complete" : "Yes, Mark Pending",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          await editTask(task.id, { status: newStatus });
          if (id) await fetchSiteVisitById(Number(id));
          toast({
            title: "Task Updated",
            description: `"${task.title ?? "Task"}" has been marked as ${newStatus}.`,
          });
        } catch (err: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(err, "Could not update task status."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          setConfirmModal(null);
        }
      },
    });
  };

  //  Edit task (open TaskForm modal)
  const handleEditTask = (task: { id: number }) => {
    setSelectedTask({ id: task.id });
    setShowTaskForm(true);
  };

  const handleSaveAsTemplate = async () => {
    try {
      const visitId = siteVisit?.id;

      if (!visitId) {
        toast({
          title: "Error",
          description: "Visit id not found",
          variant: "destructive",
        });
        return;
      }

      await saveSiteVisitAsTemplate(visitId);

      toast({
        title: "Success",
        description: "Visit saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save visit as template"),
        variant: "destructive",
      });
    }
  };

  type TaskFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof TaskForm>["onSubmit"]>
  >[0];

  const handleTaskFormSubmit = async (data: TaskFormSubmitData) => {
    if (!selectedTask) return;
    try {
      setIsSubmitting(true);
      await editTask(selectedTask.id, data as unknown as Partial<Task>);
      if (id) await fetchSiteVisitById(Number(id));
      toast({ title: "Success", description: "Task updated successfully." });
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

  const handleOpenAddressModal = (
    addresses: SiteVisitAddress[],
    filterType?: "billing" | "service"
  ) => {
    if (filterType) {
      addresses = addresses.filter(a => a.address_type?.toLowerCase() === filterType);
    }
    setModalAddresses(addresses);
    setModalOpen(true);
  };

  return (
    <>
      <MainLayout>
        <FullScreenLoader isLoading={detailLoading || actionLoading} />
        {/* Handle invalid or missing site visit */}
        {!detailLoading && !siteVisit ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <p className="text-gray-500 text-lg font-medium mb-4">No site visit found.</p>
            <Button
              onClick={() => router.push("/admin/site-visits")}
              variant="outline"
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Go Back
            </Button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden data-details-page">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-2 border-b bg-slate-50 data-details-page-header">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Visit Details</h2>
                  <p className="text-sm text-gray-500">Site Visit</p>
                </div>
                <div className="flex items-center gap-2">
                  {/* More Options Dropdown */}
                  {((!siteVisit?.is_archived && canEdit) || canDelete) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="p-2 rounded-full hover:bg-gray-200 transition">
                          <MoreVertical className="h-5 w-5 text-gray-600" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        {!siteVisit?.is_archived && canEdit && (
                          <DropdownMenuItem
                            onClick={handleEdit}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                        )}
                        {canView && (
                          <DropdownMenuItem
                            onClick={async e => {
                              e.preventDefault();
                              e.stopPropagation();
                              await handleSaveAsTemplate();
                            }}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <Bookmark className="h-4 w-4" />
                            Save as Template
                          </DropdownMenuItem>
                        )}

                        {!siteVisit?.is_archived && canEdit && <DropdownMenuSeparator />}

                        {canDelete &&
                          (!siteVisit?.is_archived ? (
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
                <Field icon={ListChecks} label="Visit Title" value={siteVisit?.title} />

                <Field
                  icon={FileText}
                  label="Description"
                  value={siteVisit?.description || "N/A"}
                />

                <Field icon={User} label="Customer" value={siteVisit?.customer_name || "N/A"} />

                <Field icon={Briefcase} label="Project" value={siteVisit?.project_title || "N/A"} />

                <Field
                  icon={Calendar}
                  label="Start Date"
                  value={siteVisit?.date ? formatDate(siteVisit.date) : "N/A"}
                />

                <Field
                  icon={Clock}
                  label="Start Time"
                  value={siteVisit?.time ? formatTime(siteVisit.time) : "N/A"}
                />
                <Field
                  icon={Calendar}
                  label="End Date"
                  value={siteVisit?.end_date ? formatDate(siteVisit.end_date) : "N/A"}
                />

                <Field
                  icon={Clock}
                  label="End Time"
                  value={siteVisit?.end_time ? formatTime(siteVisit.end_time) : "N/A"}
                />

                <Field
                  icon={CheckCircle}
                  label="Follow up required"
                  value={siteVisit?.is_follow_up_required ? "Yes" : "No"}
                />

                <Field
                  icon={ListChecks}
                  label="Status"
                  value={<StatusBadge status={siteVisit?.status || "N/A"} />}
                />

                <Field
                  icon={Users}
                  label="Assigned to"
                  value={
                    siteVisit?.operatives?.length
                      ? siteVisit.operatives.map(o => o.name).join(", ")
                      : "Unassigned"
                  }
                />

                <Field icon={Flag} label="Milestone" value={siteVisit?.milestone_title || "N/A"} />

                <div className="col-span-2">
                  <Separator />
                </div>

                {/* Dynamic Address Fields */}
                {siteVisit?.addresses?.slice(0, 2).map((addr, index) => (
                  <Field
                    icon={MapPin}
                    key={index}
                    label={
                      addr.address_type
                        ? addr.address_type.charAt(0).toUpperCase() +
                          addr.address_type.slice(1) +
                          " Address"
                        : `Address ${index + 1}`
                    }
                    value={<AddressListModal addresses={[addr]} hideInlineLink={true} />}
                  />
                ))}

                {/* All addresses button */}
                {(siteVisit?.addresses?.length ?? 0) > 2 && (
                  <div className="col-span-2 mt-4">
                    <Button
                      variant="outline"
                      className="flex items-center gap-2 w-full justify-center text-orange-600 border-orange-500 bg-orange-50 hover:bg-orange-100"
                      onClick={() => handleOpenAddressModal(siteVisit?.addresses ?? [])}
                    >
                      View All Addresses ({siteVisit?.addresses?.length ?? 0})
                    </Button>
                  </div>
                )}

                <div className="col-span-2">
                  <Separator />
                </div>
              </div>
              <div className="notes-and-files">
                <div className="notes-and-files-header flex items-center justify-between px-6 py-2 border-b border-t bg-slate-50 data-details-page-header">
                  <h3 className="text-xl font-bold text-gray-800">Notes and Files</h3>
                </div>
                <Field
                  icon={FileText}
                  label="Notes"
                  value={
                    siteVisit?.notes ? (
                      <span className="text-slate-700 dark:text-slate-200">{siteVisit.notes}</span>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )
                  }
                />
                <Field
                  icon={Paperclip}
                  label="Files"
                  value={
                    siteVisit?.attachments?.length ? (
                      <ul className="space-y-1">
                        {siteVisit.attachments.map(file => (
                          <li key={file.id} className="flex items-center gap-2">
                            <a
                              href={sanitizeUrl(file.file_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline truncate"
                            >
                              {file.file_name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )
                  }
                />
              </div>

              <div className="col-span-2 m-6 mt-0">
                <Separator />
              </div>

              {/* Associated Tasks */}
              <div className="col-span-2 m-6 mt-0">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-sm font-medium text-gray-700">Associated Tasks</h3>
                </div>

                {siteVisit?.tasks?.length ? (
                  <div className="space-y-4">
                    {siteVisit.tasks.map(task => (
                      <div
                        key={task.id}
                        className="flex items-start justify-between p-4 border rounded-lg bg-slate-50"
                      >
                        {/* Left side */}
                        <div className="flex items-start gap-3 flex-1">
                          {/* {getStatusIcon(task.status)} */}
                          <div className="flex-1">
                            <h4 className="font-medium">{task.title}</h4>
                            <p className="text-sm text-slate-600">
                              {Array.isArray(
                                (task as unknown as { assignees?: unknown[] }).assignees
                              ) &&
                              ((task as unknown as { assignees?: unknown[] }).assignees ?? [])
                                .length > 0 ? (
                                <>
                                  {(task as unknown as { assignees: { name: string }[] }).assignees
                                    .slice(0, 3)
                                    .map((a: { name: string }) => a.name)
                                    .join(", ")}
                                  {(task as unknown as { assignees: unknown[] }).assignees.length >
                                    3 && (
                                    <>
                                      {" "}
                                      +
                                      {(task as unknown as { assignees: unknown[] }).assignees
                                        .length - 3}{" "}
                                      more
                                    </>
                                  )}
                                </>
                              ) : (
                                "N/A"
                              )}
                              {" | "}
                              {task.project_title || "N/A"}
                            </p>

                            <div className="flex items-center gap-2 mt-2">
                              <StatusBadge status={task.status ?? ""} />
                              <StatusBadge
                                status={
                                  (task as unknown as { priority?: string }).priority ?? "low"
                                }
                              />
                            </div>
                          </div>
                        </div>

                        {/* Right side */}
                        <div className="flex flex-col items-end justify-between h-full gap-1">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              checked={task.status === "completed"}
                              onCheckedChange={checked =>
                                handleMarkTaskComplete(task, checked ? "completed" : "pending")
                              }
                            />

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => router.push(`/admin/tasks/${task.id}`)}
                                >
                                  <Eye className="h-4 w-4 mr-2" />
                                  View Task
                                </DropdownMenuItem>
                                {!siteVisit?.is_archived &&
                                  !(task as unknown as { is_archived?: boolean }).is_archived && (
                                    <DropdownMenuSeparator />
                                  )}
                                {!siteVisit?.is_archived &&
                                  !(task as unknown as { is_archived?: boolean }).is_archived &&
                                  taskPermissions.canEdit && (
                                    <DropdownMenuItem onClick={() => handleEditTask(task)}>
                                      <Edit className="h-4 w-4 mr-2" />
                                      Edit
                                    </DropdownMenuItem>
                                  )}{" "}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          <span className="text-sm font-medium text-slate-600 mt-2 block">
                            {(task as unknown as { due_date?: string }).due_date
                              ? formatDate((task as unknown as { due_date: string }).due_date)
                              : "N/A"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No associated tasks</p>
                )}
              </div>
            </div>
          </>
        )}
      </MainLayout>
      {/* Edit Form Modal */}
      {showForm && (
        <SiteVisitForm
          isOpen={showForm}
          onClose={handleCloseForm}
          onSubmit={handleFormSubmit}
          projectId={siteVisit?.project_id}
          initialData={siteVisit}
          isSubmitting={isSubmitting}
          context="visit"
          preventInteractDismiss={conflictModalOpen}
        />
      )}

      {/* Task Edit Modal */}
      {showTaskForm && selectedTask && (
        <TaskForm
          isOpen={showTaskForm}
          onClose={() => setShowTaskForm(false)}
          onSubmit={handleTaskFormSubmit}
          projectId={siteVisit?.project_id}
          initialData={selectedTask}
          isSubmitting={isSubmitting}
          context="task"
          preventInteractDismiss={conflictModalOpen}
        />
      )}

      {/* Delete Confirmation Modal */}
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

      {modalOpen && (
        <AddressListModal addresses={modalAddresses} open={modalOpen} setOpen={setModalOpen} />
      )}

      <ConflictAlertModal
        isOpen={conflictModalOpen}
        info={conflictInfo}
        isLoading={conflictSubmitting}
        onProceed={async () => {
          const payload = conflictPendingPayloadRef.current;
          if (!payload || !siteVisit) return;
          try {
            setConflictSubmitting(true);
            await editSiteVisit(siteVisit.id, {
              ...payload,
              proceed_anyway: true,
            } as unknown as Partial<SiteVisit> & { proceed_anyway: true });
            toast({ title: "Success", description: "Site visit updated successfully." });
            fetchSiteVisitById(siteVisit.id);
            setConflictModalOpen(false);
            setConflictInfo(null);
            conflictPendingPayloadRef.current = null;
            setShowForm(false);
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

export default function SiteVisitDetail() {
  return (
    <PermissionGuardWrapper module="visits" action="view">
      <SiteVisitDetailContent />
    </PermissionGuardWrapper>
  );
}
