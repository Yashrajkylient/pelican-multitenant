"use client";

import { CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, StickyNote } from "lucide-react";
import { ProjectHeader, ProjectInfoCard, ProjectTimeline } from "@/components/projects";
import { Suspense, useCallback, useEffect, useState } from "react";
import { getProjectDocuments, getProjectNotes } from "@/services/projectService";

import AllDocumentsModal from "@/components/common/AllDocumentsModal";
import AllNotesModal from "@/components/common/AllNotesModal";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import FullScreenLoader from "@/components/ui/FullScreenLoader";
import MainLayout from "@/components/layouts/MainLayout";
import MilestoneForm from "@/components/milestones/MilestoneForm";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import type { ProjectMilestoneVisit } from "@/types/projectTypes";
import type { ProjectMilestoneWithDetails } from "@/types/projectTypes";
import type { SiteVisit } from "@/types/siteVisitTypes";
import type { Task } from "@/types/taskTypes";
import type { Milestone } from "@/types/milestoneTypes";
import SiteVisitForm from "@/components/siteVisits/SiteVisitForm";
import TaskForm from "@/components/tasks/TaskForm";
import { useMilestoneStore } from "@/store/useMilestoneStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useParams } from "next/navigation";
import { useProjectStore } from "@/store/useProjectStore";
import { useRouter } from "next/navigation";
import { useSiteVisitStore } from "@/store/useSiteVisitStore";
import { useTaskStore } from "@/store/useTaskStore";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage } from "@/lib/utils";
import { getParam } from "@/lib/nextNavigation";

function ProjectDetailContent() {
  const id = getParam(useParams(), "id");
  const projectId = Number(id);
  const router = useRouter();
  const { toast } = useToast();
  const { canEdit: canEditProject } = useModulePermissions("projects");
  const { canEdit: canEditTask, canView: canViewTask } = useModulePermissions("tasks");
  const { canEdit: canEditVisit, canView: canViewVisit } = useModulePermissions("visits");

  const {
    project,
    projectMilestones,
    projectLevelData,
    fetchProjectById,
    fetchProjectMilestones,
    detailLoading,
    actionLoading,
  } = useProjectStore();
  const { addSiteVisit, editSiteVisit, fetchSiteVisitById, siteVisit } = useSiteVisitStore();
  const { addTask, editTask } = useTaskStore();
  const { addMilestones, editMilestone } = useMilestoneStore();

  const [isSiteVisitFormOpen, setSiteVisitFormOpen] = useState(false);
  const [isTaskFormOpen, setTaskFormOpen] = useState(false);
  const [isMilestoneFormOpen, setMilestoneFormOpen] = useState(false);
  const [isVisitLoading, setIsVisitLoading] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingSiteVisit, setEditingSiteVisit] = useState<SiteVisit | null>(null);
  type MilestoneInitialData = NonNullable<
    React.ComponentProps<typeof MilestoneForm>["initialData"]
  >;
  const [editingMilestone, setEditingMilestone] = useState<MilestoneInitialData | undefined>(
    undefined
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmModal, setConfirmModal] = useState<null | {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => Promise<void> | void;
  }>(null);

  const [confirmLoading, setConfirmLoading] = useState(false);
  const customerId = project?.customer?.id;
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [documentsModalOpen, setDocumentsModalOpen] = useState(false);
  const [notesCount, setNotesCount] = useState(0);
  const [documentsCount, setDocumentsCount] = useState(0);

  const handleCloseModal = () => setConfirmModal(null);

  const handleCloseTask = () => {
    setEditingTask(null);
    setTaskFormOpen(false);
  };

  const handleEditSiteVisit = async (visit: ProjectMilestoneVisit) => {
    if (!canEditVisit) return;
    try {
      setIsVisitLoading(true);
      await fetchSiteVisitById(visit.id);
      setSiteVisitFormOpen(true);
    } finally {
      setIsVisitLoading(false);
    }
  };

  const handleCloseSiteVisit = () => {
    setEditingSiteVisit(null);
    setSiteVisitFormOpen(false);
  };

  const handleEditMilestone = (milestone: ProjectMilestoneWithDetails) => {
    if (!canEditProject) return;
    const status =
      milestone.status === "pending" ||
      milestone.status === "completed" ||
      milestone.status === "cancelled"
        ? milestone.status
        : "pending";

    const visitId =
      (milestone as { visit_id?: unknown } | null)?.visit_id != null
        ? Number((milestone as { visit_id?: unknown }).visit_id)
        : Array.isArray((milestone as { visits?: Array<{ id?: number }> }).visits) &&
            (milestone as { visits?: Array<{ id?: number }> }).visits?.[0]?.id
          ? Number((milestone as { visits?: Array<{ id?: number }> }).visits?.[0]?.id)
          : undefined;

    const taskIdsRaw = Array.isArray((milestone as { task_ids?: unknown }).task_ids)
      ? ((milestone as { task_ids?: unknown }).task_ids as unknown[])
      : ((milestone as { visits?: Array<{ tasks?: Array<{ id?: unknown }> }> }).visits
          ?.flatMap(v => (v.tasks ?? []).map(t => t.id))
          .filter(Boolean) ?? []);
    const taskIds = taskIdsRaw
      .map(id => Number(id))
      .filter((id): id is number => Number.isFinite(id));

    setEditingMilestone({
      id: milestone.id,
      title: milestone.title,
      description: milestone.description ?? "",
      due_date: milestone.due_date ?? null,
      status,
      visit_id: visitId,
      task_ids: taskIds,
    });
    setMilestoneFormOpen(true);
  };

  const handleCloseMilestone = () => {
    setEditingMilestone(undefined);
    setMilestoneFormOpen(false);
  };

  const fetchNotesAndDocumentsCounts = useCallback(async () => {
    if (!projectId || Number.isNaN(projectId)) return;
    try {
      const [notesRes, docsRes] = await Promise.all([
        getProjectNotes(projectId),
        getProjectDocuments(projectId),
      ]);
      const notes = Array.isArray(notesRes?.data) ? notesRes.data : [];
      const docs = Array.isArray(docsRes?.data) ? docsRes.data : [];
      setNotesCount(notes.length);
      setDocumentsCount(docs.length);
    } catch (error) {}
  }, [projectId]);

  // Fetch project data (milestones API includes visits + tasks; no separate tasks/visits APIs)
  useEffect(() => {
    if (!projectId || Number.isNaN(projectId)) return;
    fetchProjectById(projectId);
    fetchProjectMilestones(projectId);
    fetchNotesAndDocumentsCounts();
  }, [projectId, fetchProjectById, fetchProjectMilestones, fetchNotesAndDocumentsCounts]);

  // Keep local editingSiteVisit in sync with store's siteVisit (loaded via GET by ID)
  useEffect(() => {
    if (siteVisit) {
      setEditingSiteVisit(siteVisit);
    }
  }, [siteVisit]);

  // --- Handlers ---
  type SiteVisitFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof SiteVisitForm>["onSubmit"]>
  >[0];

  const handleSiteVisitSubmit = async (data: SiteVisitFormSubmitData) => {
    setIsSubmitting(true);
    try {
      if (editingSiteVisit) {
        // Edit existing site visit
        await editSiteVisit(editingSiteVisit.id, data as unknown as Partial<SiteVisit>);
        toast({
          title: "Site Visit Updated",
          description: "The site visit has been updated successfully.",
        });
      } else {
        // Add new site visit
        await addSiteVisit(data);
        toast({
          title: "Site Visit Scheduled",
          description: "The new site visit has been added to the project.",
        });
      }

      // if (createdVisit?.data?.duplicate_warnings) {
      //   toast({
      //     title: "Duplicate Site Visit",
      //     description: createdVisit.data.duplicate_warnings,
      //   });
      // }

      fetchProjectMilestones(projectId);
      setSiteVisitFormOpen(false);
      setEditingSiteVisit(null);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Something went wrong while saving the site visit."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  type TaskFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof TaskForm>["onSubmit"]>
  >[0];

  const handleSaveTask = async (data: TaskFormSubmitData) => {
    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        customer_id: customerId == null ? undefined : String(customerId),
        project_id: String(projectId),
      };

      if (editingTask) {
        // update
        await editTask(editingTask.id ?? 0, payload as unknown as Partial<Task>);
        toast({
          title: "Task Updated",
          description: `"${data.title}" has been updated.`,
        });
      } else {
        // create
        await addTask(payload as unknown as import("@/schemas/taskValidation").TaskFormValues);
        toast({
          title: "Task Created",
          description: `Task "${data.title}" has been created.`,
        });
      }

      await fetchProjectMilestones(projectId);
      setTaskFormOpen(false);
      setEditingTask(null);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Could not save the task."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkTaskComplete = async (
    task: { id: number; title?: string },
    newStatus: string
  ) => {
    if (!canEditTask) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to update task status.",
        variant: "destructive",
      });
      return;
    }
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
          await fetchProjectMilestones(projectId);
          toast({
            title: "Task Updated",
            description: `"${task.title ?? "Task"}" has been marked as ${newStatus}.`,
          });
        } catch (error: unknown) {
          toast({
            title: "Error",
            description: getErrorMessage(error, "Could not update the task's status."),
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          handleCloseModal();
        }
      },
    });
  };

  type MilestoneFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof MilestoneForm>["onSubmit"]>
  >[0];

  const handleSaveMilestone = async (data: MilestoneFormSubmitData) => {
    setIsSubmitting(true);
    try {
      const milestone: Record<string, unknown> = {
        title: data.title,
        description: data.description,
        due_date: data.target_date,
      };

      // Only include visit_id if it has a value
      if (data.visit_id !== undefined && data.visit_id !== null) {
        milestone.visit_id = data.visit_id;
      }

      // Only include task_ids if it has values
      if (data.task_ids && Array.isArray(data.task_ids) && data.task_ids.length > 0) {
        milestone.task_ids = data.task_ids;
      }

      if (editingMilestone) {
        milestone.status = (data as { status?: string }).status || "pending";
        await editMilestone(editingMilestone.id ?? 0, milestone);
      } else {
        milestone.project_id = projectId;
        await addMilestones(milestone as unknown as Milestone);
      }

      await fetchProjectById(projectId);
      await fetchProjectMilestones(projectId);

      // Only after fetching show toast
      toast({
        title: editingMilestone ? "Milestone Updated" : "Milestone Created",
        description: `"${data.title}" ${editingMilestone ? "updated" : "created"} successfully.`,
      });

      setEditingMilestone(undefined);
      setMilestoneFormOpen(false);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Could not save the milestone."),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // const handleDeleteTask = async (task: any) => {
  //   if (!canEditTask) {
  //     toast({
  //       title: "Insufficient permissions",
  //       description: "You do not have permission to delete tasks.",
  //       variant: "destructive",
  //     });
  //     return;
  //   }
  //   setConfirmModal({
  //     isOpen: true,
  //     title: "Delete Task",
  //     message: `Are you sure you want to delete "${task.title}"? This action cannot be undone.`,
  //     confirmText: "Delete",
  //     onConfirm: async () => {
  //       setConfirmLoading(true);
  //       try {
  //         await removeTask(task.id);
  //         await fetchProjectMilestones(projectId);
  //         toast({ title: "Task Deleted", description: `"${task.title}" has been deleted.` });
  //       } catch (error: any) {
  //         toast({
  //           title: "Error",
  //           description: error?.message || "Could not delete the task.",
  //           variant: "destructive",
  //         });
  //       } finally {
  //         setConfirmLoading(false);
  //         handleCloseModal();
  //       }
  //     },
  //   });
  // };

  // const handleDeleteMilestone = (milestone: any) => {
  //   setConfirmModal({
  //     isOpen: true,
  //     title: "Delete Milestone",
  //     message: `Are you sure you want to delete "${milestone.title}"? This cannot be undone.`,
  //     confirmText: "Delete",
  //     onConfirm: async () => {
  //       setConfirmLoading(true);
  //       try {
  //         await removeMilestone(milestone.id);
  //         await fetchProjectMilestones(projectId);
  //         toast({ title: "Milestone Deleted", description: `"${milestone.title}" has been deleted.` });
  //       } catch (error: any) {
  //         toast({
  //           title: "Error",
  //           description: error?.message || "Could not delete milestone.",
  //           variant: "destructive",
  //         });
  //       } finally {
  //         setConfirmLoading(false);
  //         handleCloseModal();
  //       }
  //     },
  //   });
  // };

  // const handleDeleteSiteVisit = (visit: any) => {
  //   if (!canEditVisit) {
  //     toast({
  //       title: "Insufficient permissions",
  //       description: "You do not have permission to delete site visits.",
  //       variant: "destructive",
  //     });
  //     return;
  //   }
  //   setConfirmModal({
  //     isOpen: true,
  //     title: "Delete Site Visit",
  //     message: `Are you sure you want to delete the site visit "${visit.title}"? This action cannot be undone.`,
  //     confirmText: "Delete",
  //     onConfirm: async () => {
  //       setConfirmLoading(true);
  //       try {
  //         await removeSiteVisit(visit.id);
  //         await fetchProjectMilestones(projectId);
  //         toast({
  //           title: "Site Visit Deleted",
  //           description: "The site visit has been deleted.",
  //         });
  //       } catch (error: any) {
  //         toast({
  //           title: "Error",
  //           description: error?.message || "Could not delete the site visit.",
  //           variant: "destructive",
  //         });
  //       } finally {
  //         setConfirmLoading(false);
  //         handleCloseModal();
  //       }
  //     },
  //   });
  // };

  // const handleMarkSiteVisitComplete = (visit: any) => {
  //   if (!canEditVisit) {
  //     toast({
  //       title: "Insufficient permissions",
  //       description: "You do not have permission to update site visit status.",
  //       variant: "destructive",
  //     });
  //     return;
  //   }
  //   setConfirmModal({
  //     isOpen: true,
  //     title: "Mark Site Visit as Complete",
  //     message: `Are you sure you want to mark this site visit as completed?`,
  //     confirmText: "Yes, Complete",
  //     onConfirm: async () => {
  //       setConfirmLoading(true);
  //       try {
  //         await editSiteVisit(visit.id, { status: "completed" });
  //         await fetchProjectMilestones(projectId);
  //         toast({
  //           title: "Site Visit Completed",
  //           description: "The site visit has been marked as completed.",
  //         });
  //       } catch (error: any) {
  //         toast({
  //           title: "Error",
  //           description: error?.message || "Could not update the site visit status.",
  //           variant: "destructive",
  //         });
  //       } finally {
  //         setConfirmLoading(false);
  //         handleCloseModal();
  //       }
  //     },
  //   });
  // };

  return (
    <>
      <MainLayout>
        <FullScreenLoader isLoading={detailLoading || actionLoading || isVisitLoading} />
        <div className="container mx-auto space-y-6 border border-t-0 rounded-lg">
          {project && (
            <ProjectHeader
              project={project}
              onScheduleVisit={() => setSiteVisitFormOpen(true)}
              onAddTask={() => setTaskFormOpen(true)}
              onAddMilestone={() => setMilestoneFormOpen(true)}
              onRefreshData={() => {
                fetchProjectById(projectId);
                fetchProjectMilestones(projectId);
                fetchNotesAndDocumentsCounts();
              }}
              canAddTask={canEditTask}
              canAddVisit={canEditVisit}
              canAddMilestone={canEditProject}
            />
          )}

          {/* Project Details Grid */}
          <div className="grid grid-cols-1">
            <ProjectInfoCard project={project as unknown as null | Record<string, unknown>} />
          </div>

          {/* Notes and Files Card */}

          <div className="">
            <CardHeader className="notes-and-files-header px-4 py-2 border-b border-t bg-slate-50 data-details-page-header mb-6">
              <CardTitle className="text-xl font-bold text-gray-800">Notes and Files</CardTitle>
            </CardHeader>

            <div className="flex items-center gap-2 w-full mt-6 px-4">
              <StickyNote className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <span className="text-sm font-medium">
                Total {notesCount} Note{notesCount !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={() => setNotesModalOpen(true)}
                className="text-xs text-blue-600 hover:text-blue-700 underline ml-1"
              >
                show
              </button>
            </div>
            <div className="flex items-center gap-2 w-full mt-6 px-4">
              <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <span className="text-sm font-medium">
                Total {documentsCount} Document{documentsCount !== 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={() => setDocumentsModalOpen(true)}
                className="text-xs text-blue-600 hover:text-blue-700 underline ml-1"
              >
                show
              </button>
            </div>
          </div>

          {/* <div className="grid grid-cols-1 ">
            <Card className="lg:col-span-2 notes-and-files">
              <CardHeader>
                <CardTitle>Notes and Files</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <StickyNote className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm font-medium">
                    Total {notesCount} Note{notesCount !== 1 ? "s" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotesModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 underline ml-1"
                  >
                    show
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm font-medium">
                    Total {documentsCount} Document{documentsCount !== 1 ? "s" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDocumentsModalOpen(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 underline ml-1"
                  >
                    show
                  </button>
                </div>
              </CardContent>
            </Card>
          </div> */}

          {/* Project Timeline: milestone > visit > task (single view, no tabs) */}
          <ProjectTimeline
            milestones={Array.isArray(projectMilestones) ? projectMilestones : []}
            projectLevelData={projectLevelData}
            onRefresh={() => fetchProjectMilestones(projectId)}
            onAddMilestone={() => setMilestoneFormOpen(true)}
            onAddVisit={() => {
              // Ensure we're in pure \"create\" mode with a fresh form
              setEditingSiteVisit(null);
              setSiteVisitFormOpen(true);
            }}
            onAddTask={() => setTaskFormOpen(true)}
            onEditMilestone={handleEditMilestone}
            onEditVisit={handleEditSiteVisit}
            onTaskComplete={(task, checked) =>
              handleMarkTaskComplete(task, checked ? "completed" : "pending")
            }
            onNavigateVisit={visitId => router.push(`/admin/site-visits/${visitId}`)}
            onNavigateTask={taskId => router.push(`/admin/tasks/${taskId}`)}
            canEditProject={canEditProject}
            canEditVisit={canEditVisit}
            canEditTask={canEditTask}
            canViewVisit={canViewVisit}
            canViewTask={canViewTask}
            isArchived={project?.is_archived}
          />
        </div>
      </MainLayout>

      {/* Site Visit Form */}
      {isSiteVisitFormOpen && (
        <SiteVisitForm
          isOpen={isSiteVisitFormOpen}
          onClose={handleCloseSiteVisit}
          onSubmit={handleSiteVisitSubmit}
          projectId={projectId}
          initialData={editingSiteVisit}
          isSubmitting={isSubmitting}
          context="project"
        />
      )}

      {/* Task Form */}
      {isTaskFormOpen && (
        <TaskForm
          isOpen={isTaskFormOpen}
          onClose={handleCloseTask}
          onSubmit={handleSaveTask}
          projectId={projectId}
          initialData={editingTask}
          isSubmitting={isSubmitting}
          context="project"
        />
      )}

      {/* Milestone Form  */}
      {isMilestoneFormOpen && (
        <MilestoneForm
          isOpen={isMilestoneFormOpen}
          onClose={handleCloseMilestone}
          onSubmit={handleSaveMilestone}
          initialData={editingMilestone}
          isSubmitting={isSubmitting}
          projectId={projectId}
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

      <AllNotesModal
        isOpen={notesModalOpen}
        onClose={() => setNotesModalOpen(false)}
        projectId={projectId}
        onSuccess={fetchNotesAndDocumentsCounts}
      />
      <AllDocumentsModal
        isOpen={documentsModalOpen}
        onClose={() => setDocumentsModalOpen(false)}
        projectId={projectId}
        onSuccess={fetchNotesAndDocumentsCounts}
      />
    </>
  );
}

export default function ProjectDetail() {
  return (
    <PermissionGuardWrapper module="projects" action="view">
      <Suspense fallback={<div>Loading...</div>}>
        <ProjectDetailContent />
      </Suspense>
    </PermissionGuardWrapper>
  );
}
