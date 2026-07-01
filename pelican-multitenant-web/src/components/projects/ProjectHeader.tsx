"use client";

import {
  Archive,
  ArchiveRestore,
  Bookmark,
  MessageCircle,
  MoreVertical,
  Pencil,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import type { Project } from "@/types/projectTypes";
import ProjectForm from "@/components/projects/ProjectForm";
import type { ProjectFormValues } from "@/schemas/projectValidation";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useProjectStore } from "@/store/useProjectStore";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ProjectHeaderProps {
  project: Project;
  onScheduleVisit: () => void;
  onAddTask: () => void;
  onAddMilestone: () => void;
  onRefreshData?: () => void;
  canAddTask?: boolean;
  canAddVisit?: boolean;
  canAddMilestone?: boolean;
}

export default function ProjectHeader({
  project,
  onScheduleVisit: _onScheduleVisit,
  onAddTask: _onAddTask,
  onAddMilestone: _onAddMilestone,
  onRefreshData,
  canAddTask: _canAddTask = true,
  canAddVisit: _canAddVisit = true,
  canAddMilestone: _canAddMilestone = true,
}: ProjectHeaderProps) {
  const { fetchProjectById, editProject, removeProject, unarchiveProject, saveProjectAsTemplate } =
    useProjectStore();
  const { canDelete, canEdit, canView } = useModulePermissions("projects");
  const router = useRouter();

  const [showProjectForm, setShowProjectForm] = useState(false);
  const [currentFormMode, setCurrentFormMode] = useState<"edit">("edit");
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    isLoading?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleEdit = async () => {
    setCurrentFormMode("edit");
    await fetchProjectById(project.id as number);
    setShowProjectForm(true);
  };

  const handleSaveAsTemplate = async () => {
    try {
      const projectId = project?.id;

      if (!projectId) {
        toast({
          title: "Error",
          description: "project id not found",
          variant: "destructive",
        });
        return;
      }
      await saveProjectAsTemplate(projectId);

      toast({
        title: "Success",
        description: "Project saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save project as template"),
        variant: "destructive",
      });
    }
  };

  const handleArchive = () => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the project "${project.title}".`,
      confirmText: "Archive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeProject(project.id as number);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Project archived successfully." });
            router.push("/admin/project");
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while archiving.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmModal(null);
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleUnarchive = () => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will unarchive the project "${project.title}".`,
      confirmText: "Unarchive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveProject(project.id as number);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Project unarchived successfully." });
            await fetchProjectById(project.id as number);
            if (onRefreshData) {
              onRefreshData();
            }
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while unarchiving.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmModal(null);
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleFormSubmit = async (data: ProjectFormValues) => {
    try {
      setIsSubmitting(true);
      // Use the existing project id; the form values themselves do not contain an id field
      await editProject(project.id as number, data as unknown as Project);
      await fetchProjectById(project.id as number);
      if (onRefreshData) {
        onRefreshData();
      }
      toast({ title: "Success", description: "Project updated successfully." });
      setShowProjectForm(false);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* <div className="flex flex-wrap flex-col md:flex-row justify-between items-start md:items-center gap-4"> */}
      <div className="notes-and-files-header flex flex-wrap flex-col md:flex-row justify-between items-start md:items-center px-6 py-2 border-b border-t bg-slate-50 data-details-page-header rounded-t-lg">
        <div className="max-w-xl">
          <h1
            className="text-2xl font-bold truncate break-all whitespace-break-spaces"
            title={project?.title}
          >
            {project?.title}
          </h1>
          <p className="text-sm text-gray-500" title={project?.description || "N/A"}>
            {project?.description || "N/A"}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="ghost" size="icon" aria-label="Chat" className="rounded-full">
            <MessageCircle className="h-5 w-5" />
          </Button>
          {/* {!project?.is_archived && (
            <>
              {canAddVisit && (
                <Button onClick={onScheduleVisit}>
                  <Calendar className="h-4 w-4 mr-2" />
                  Schedule Visit
                </Button>
              )}
              {canAddTask && (
                <Button onClick={onAddTask}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Task
                </Button>
              )}
              {canAddMilestone && (
                <Button onClick={onAddMilestone}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Milestone
                </Button>
              )}
            </>
          )} */}

          {((canEdit && !project?.is_archived) || canDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="p-2 rounded-full hover:bg-gray-200 transition">
                  <MoreVertical className="h-5 w-5 text-gray-600" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-46">
                {!project?.is_archived && (
                  <>
                    {canEdit && (
                      <DropdownMenuItem
                        onClick={() =>
                          toast({
                            title: "Coming Soon",
                            description: "Request Feedback feature is under development.",
                            variant: "default",
                          })
                        }
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Request Feedback
                      </DropdownMenuItem>
                    )}
                    {canEdit && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={handleEdit}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                      </>
                    )}
                    {canView && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={handleSaveAsTemplate}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <Bookmark className="h-4 w-4" />
                          Save As Template
                        </DropdownMenuItem>
                      </>
                    )}
                  </>
                )}

                {canDelete && (canEdit || !project?.is_archived) && <DropdownMenuSeparator />}
                {canDelete &&
                  (!project?.is_archived ? (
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

      {showProjectForm && (
        <ProjectForm
          isOpen={showProjectForm}
          onClose={() => setShowProjectForm(false)}
          mode={currentFormMode}
          projectData={project}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
        />
      )}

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
