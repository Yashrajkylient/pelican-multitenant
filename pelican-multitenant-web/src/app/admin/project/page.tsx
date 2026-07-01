"use client";

import {
  Archive,
  ArchiveRestore,
  Bookmark,
  CheckCircle,
  Edit,
  Eye,
  MoreHorizontal,
} from "lucide-react";
import DataTable, { TableFilterProps } from "@/components/ui/DataTable";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getErrorMessage, isCustomerRoute, mapSortKeyToApiKey } from "@/lib/utils";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import MainLayout from "@/components/layouts/MainLayout";
import { PermissionGuardWrapper } from "@/components/common/PermissionGuardWrapper";
import ProjectForm from "@/components/projects/ProjectForm";
import StatusBadge from "@/components/ui/StatusBadge";
import { exportToCSV } from "@/services/commonService";
import { toast } from "@/hooks/use-toast";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useProjectStore } from "@/store/useProjectStore";
import type { Project } from "@/types/projectTypes";
import type { ProjectFormValues } from "@/schemas/projectValidation";
import { useProjectsEmbedContext } from "./ProjectsEmbedContext";
import { useDashboardEmbedOptions } from "@/components/dashboard/DashboardEmbedContext";
import type { ConfirmModalState } from "@/types/uiTypes";
import { getSearchParam, safePathname } from "@/lib/nextNavigation";
import FullScreenLoader from "@/components/ui/FullScreenLoader";

interface ProjectsContentProps {
  customerId?: string | number | null;
  hideHeader?: boolean;
  hideDelete?: boolean;
  onAddButtonClick?: (handler: () => void) => void;
}

function ProjectsContent(props: ProjectsContentProps = {}) {
  const embed = useProjectsEmbedContext();
  const dashEmbed = useDashboardEmbedOptions();
  const propCustomerId = embed?.customerId ?? props.customerId ?? null;
  const hideHeader = embed?.hideHeader ?? props.hideHeader ?? dashEmbed?.hideHeader ?? false;
  const hideDelete = props.hideDelete ?? false;
  const onAddButtonClick = embed?.onAddButtonClick ?? props.onAddButtonClick;
  const router = useRouter();
  const pathname = safePathname(usePathname());
  const searchParams = useSearchParams();

  // When hideHeader is true or customerId is provided, don't use MainLayout
  const shouldUseLayout = hideHeader || isCustomerRoute(pathname) || propCustomerId !== null;
  const customerId =
    propCustomerId || (isCustomerRoute(pathname) ? pathname.split("/")[3] : undefined);
  const {
    projects,
    project,
    meta,
    loading,
    detailLoading,
    actionLoading,
    fetchProjects,
    fetchProjectById,
    addProject,
    editProject,
    removeProject,
    unarchiveProject,
    saveProjectAsTemplate,
  } = useProjectStore();

  const [showProjectForm, setShowProjectForm] = useState(false);
  const [currentFormMode, setCurrentFormMode] = useState<"add" | "edit" | "duplicate">("add");
  const projectFormData = useMemo(() => {
    if (currentFormMode === "edit") return project ?? null;
    if (currentFormMode === "duplicate" && project) {
      return { ...project, id: undefined };
    }
    return null;
  }, [currentFormMode, project]);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const handleCloseModal = () => setConfirmModal(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const prevPageSizeRef = useRef(pageSize);
  const projectPermission = useModulePermissions("projects");
  const [paramFilter, setParamFilter] = useState<boolean>(true);
  const [isExport, setIsExport] = useState<boolean>(false);
  const [exportLoading, setExportLoading] = useState<boolean>(false);
  const [sortConfig, setSortConfig] = useState<{
    key: string | null;
    direction: "asc" | "desc" | null;
  }>({
    key: null,
    direction: null,
  });
  const statusParam = useMemo(() => getSearchParam(searchParams, "status"), [searchParams]);
  const skipNext = useRef(false);
  const lastFetchParamsRef = useRef<string>("");

  const handleExport = async (params: Record<string, unknown>) => {
    try {
      await exportToCSV(params, "projects", "projects");
    } catch {
      toast({
        title: "Export failed",
        description: "Could not download export. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExportLoading(false);
    }
  };

  // Debounce search
  useEffect(() => {
    const trimmedQuery = searchQuery.trim();

    if (!trimmedQuery) {
      setDebouncedSearchQuery("");
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedSearchQuery(trimmedQuery);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch projects
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    // Reset to page 1 when pageSize changes to avoid invalid page numbers
    const pageSizeChanged = prevPageSizeRef.current !== pageSize;
    const pageToFetch =
      pageSizeChanged || debouncedSearchQuery || statusFilter !== "all" || priorityFilter !== "all"
        ? 1
        : meta.page;

    // Update ref for next comparison
    prevPageSizeRef.current = pageSize;

    const params: Record<string, unknown> = {
      page: pageToFetch,
      pageSize,
      search: debouncedSearchQuery,
      // Only include if not "all"
      ...(paramFilter && statusParam && statusParam !== "all"
        ? { status: statusParam }
        : statusFilter !== "all" && statusFilter !== "archived" && statusFilter !== ""
          ? { status: statusFilter }
          : {}),
      ...(statusFilter === "archived" && { is_archived: true }),
      ...(priorityFilter !== "all" && { priority: priorityFilter }),
      ...(customerId && { customer_id: customerId }),
      sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
      sortOrder: sortConfig.direction ?? "",
    };

    const paramsKey = JSON.stringify(params);
    if (!isExport) {
      if (lastFetchParamsRef.current === paramsKey) {
        return;
      }
      lastFetchParamsRef.current = paramsKey;
    }

    // If export — remove pagination + add extra param
    if (isExport) {
      delete params.page;
      delete params.pageSize;
      params.action = "export";
      skipNext.current = true;
      setIsExport(false);
      handleExport(params);
    } else {
      fetchProjects(params);
    }
  }, [
    debouncedSearchQuery,
    statusFilter,
    priorityFilter,
    customerId,
    sortConfig.key,
    sortConfig.direction,
    pageSize,
    isExport,
    paramFilter,
    statusParam,
    meta.page,
    fetchProjects,
  ]);

  useEffect(() => {
    const load = async () => {
      if (statusParam) {
        setParamFilter(true);
        setStatusFilter(statusParam);
      } else {
        setParamFilter(false);
        setStatusFilter("all");
      }
    };

    load();
  }, [statusParam]);

  const handleSort = (key: string) => {
    setSortConfig(prev => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return {
        key,
        direction: "asc",
      };
    });
    meta.page = 1; // Reset to first page on sort
  };

  const handleAddNew = useCallback(() => {
    if (!projectPermission.canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add projects.",
        variant: "destructive",
      });
      return;
    }
    setCurrentFormMode("add");
    setShowProjectForm(true);
  }, [projectPermission.canAdd]);

  useEffect(() => {
    if (onAddButtonClick) {
      onAddButtonClick(handleAddNew);
    }
  }, [onAddButtonClick, handleAddNew]);

  const handleEdit = async (project: Project) => {
    if (!projectPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit projects.",
        variant: "destructive",
      });
      return;
    }
    setCurrentFormMode("edit");
    await fetchProjectById(project.id as number);
    setShowProjectForm(true);
  };

  const handleSaveAsTemplate = async (project: Project) => {
    try {
      if (!project?.id) return;

      await saveProjectAsTemplate(project.id);

      toast({
        title: "Success",
        description: "Project saved as template successfully.",
      });
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to save project as template."),
        variant: "destructive",
      });
    }
  };

  const handleMarkAsComplete = (project: Project) => {
    if (!projectPermission.canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to update project status.",
        variant: "destructive",
      });
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: "Confirm Completion",
      message: `Are you sure you want to mark "${project.title}" as completed?`,
      confirmText: "Confirm",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await editProject(project.id as number, { status: "completed" } as Project);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({ title: "Success", description: "Project marked as completed." });

            // Refetch projects after unarchive
            await fetchProjects({
              page: meta.page,
              pageSize,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(customerId && { customer_id: customerId }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
              sortOrder: sortConfig.direction ?? "",
            });
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while updating.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          handleCloseModal();
          setConfirmLoading(false);
        }
      },
    });
  };

  const handleFormSubmit = async (data: ProjectFormValues) => {
    const isAddMode = currentFormMode === "add" || currentFormMode === "duplicate";
    if ((isAddMode && !projectPermission.canAdd) || (!isAddMode && !projectPermission.canEdit)) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to perform this action.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmitting(true);
      if (currentFormMode === "add" || currentFormMode === "duplicate") {
        await addProject(data as unknown as Project);
      } else {
        await editProject(project?.id as number, data as unknown as Project);
      }

      toast({
        title: "Success",
        description:
          currentFormMode === "add" || currentFormMode === "duplicate"
            ? "Project created successfully."
            : "Project updated successfully.",
      });

      await fetchProjects({
        page: meta.page,
        pageSize,
        search: debouncedSearchQuery,
        ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
        ...(statusFilter === "archived" && { is_archived: true }),
        ...(priorityFilter !== "all" && { priority: priorityFilter }),
        ...(customerId && { customer_id: customerId }),
        sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
        sortOrder: sortConfig.direction ?? "",
      });

      setShowProjectForm(false);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong while saving the project.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setPriorityFilter("all");
    setStatusFilter("all");
  };

  // Common function for archive confirmation
  const handleArchiveConfirm = (project: Project) => {
    setConfirmModal({
      isOpen: true,
      title: "Are you sure?",
      message: `This will archive the project "${project.title}".`,
      confirmText: "Archive",
      variant: "destructive",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await removeProject(project.id as number);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({
              title: "Success",
              description: "Project archived successfully.",
            });
            await fetchProjects({
              page: meta.page,
              pageSize,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(customerId && { customer_id: customerId }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
              sortOrder: sortConfig.direction ?? "",
            });
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          handleCloseModal();
          setConfirmLoading(false);
        }
      },
    });
  };

  // Common function for unarchive confirmation
  const handleUnarchiveConfirm = (project: Project) => {
    setConfirmModal({
      isOpen: true,
      title: "Unarchive Project",
      message: `Are you sure you want to unarchive "${project.title}"?`,
      confirmText: "Unarchive",
      variant: "default",
      onConfirm: async () => {
        setConfirmLoading(true);
        try {
          const err = await unarchiveProject(project.id as number);
          if (err) {
            toast({ title: "Error", description: err, variant: "destructive" });
          } else {
            toast({
              title: "Success",
              description: "Project unarchived successfully.",
            });
            await fetchProjects({
              page: meta.page,
              pageSize,
              search: debouncedSearchQuery,
              ...(statusFilter !== "all" &&
                statusFilter !== "archived" && { status: statusFilter }),
              ...(statusFilter === "archived" && { is_archived: true }),
              ...(priorityFilter !== "all" && { priority: priorityFilter }),
              ...(customerId && { customer_id: customerId }),
              sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
              sortOrder: sortConfig.direction ?? "",
            });
          }
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Something went wrong while unarchiving.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          handleCloseModal();
          setConfirmLoading(false);
        }
      },
    });
  };

  const projectColumns = [
    {
      header: "Title",
      accessorKey: "title",
      sortable: true,
      cell: (project: Project) => (
        <div className="flex flex-col font-sans max-w-[200px] truncate">
          <div className="font-medium dark:text-slate-200 truncate">{project.title || "N/A"}</div>
        </div>
      ),
    },
    {
      header: "Description",
      accessorKey: "description",
      sortable: true,
      cell: (project: Project) => {
        return (
          <p className="line-clamp-2 max-w-[200px] break-words">{project.description || "N/A"}</p>
        );
      },
    },
    ...(customerId
      ? []
      : [
          {
            header: "Customer Name",
            accessorKey: "customer_name",
            sortable: true,
            cell: (project: Project) => <div>{project.customer_name}</div>,
          },
        ]),
    {
      header: "Status",
      accessorKey: "status",
      sortable: true,
      cell: (project: Project) => <StatusBadge status={project.status ?? ""} />,
    },
    {
      header: "Priority",
      accessorKey: "priority",
      sortable: true,
      cell: (project: Project) => <StatusBadge status={project.priority ?? ""} />,
    },
    {
      header: "Actions",
      accessorKey: "actions",
      cell: (project: Project) =>
        (() => {
          const canView = projectPermission.canView;
          const canEdit = projectPermission.canEdit;
          const canDelete = projectPermission.canDelete;
          const canMarkComplete = projectPermission.canEdit && project.status !== "completed";

          if (!canView && !canEdit && !canDelete && !canMarkComplete) return null;

          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                {canView && (
                  <>
                    <DropdownMenuItem onClick={() => router.push(`/admin/project/${project.id}`)}>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    {(canEdit || canMarkComplete || canDelete) && <DropdownMenuSeparator />}
                  </>
                )}

                {canEdit && !project.is_archived && (
                  <>
                    <DropdownMenuItem onClick={() => handleEdit(project)}>
                      <Edit className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    {(canMarkComplete || canDelete) && <DropdownMenuSeparator />}
                  </>
                )}

                {canMarkComplete && !project.is_archived && (
                  <>
                    <DropdownMenuItem onClick={() => handleMarkAsComplete(project)}>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Mark as Complete
                    </DropdownMenuItem>
                    {canDelete && <DropdownMenuSeparator />}
                  </>
                )}

                {/* Archive (formerly Delete) */}
                {canDelete && !hideDelete && !project.is_archived && (
                  <>
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleArchiveConfirm(project)}
                    >
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  </>
                )}

                {canView && (
                  <DropdownMenuItem onClick={() => handleSaveAsTemplate(project)}>
                    <Bookmark className="mr-2 h-4 w-4" />
                    Save as Template
                  </DropdownMenuItem>
                )}

                {/* Unarchive */}
                {canDelete && !hideDelete && project.is_archived && (
                  <>
                    <DropdownMenuItem onClick={() => handleUnarchiveConfirm(project)}>
                      <ArchiveRestore className="mr-2 h-4 w-4" />
                      Unarchive
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })(),
    },
  ];
  const projectColumnsMobile = [
    {
      header: "Project",
      accessorKey: "title_actions",
      sortable: true,
      cell: (project: Project) => {
        const canView = projectPermission.canView;
        const canEdit = projectPermission.canEdit;
        const canDelete = projectPermission.canDelete;
        const canMarkComplete = projectPermission.canEdit && project.status !== "completed";

        const hasActions = canView || canEdit || canDelete || canMarkComplete;

        return (
          <div className="flex items-center justify-between gap-3">
            {/* LEFT: Title + Customer */}
            <div className="flex flex-col truncate max-w-[250px]">
              {/* Project Title */}
              <span className="font-medium text-base dark:text-slate-200 truncate">
                {project.title || "N/A"}
              </span>

              {/* Customer Name (only when customerId is NOT applied) */}
              {!customerId && (
                <span className="text-xs text-slate-500 truncate">
                  {project.customer_name || "—"}
                </span>
              )}
            </div>

            {/* RIGHT: Actions */}
            {hasActions && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0 shrink-0">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  {/* <DropdownMenuLabel>Actions</DropdownMenuLabel> */}

                  {canView && (
                    <>
                      <DropdownMenuItem onClick={() => router.push(`/admin/project/${project.id}`)}>
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </DropdownMenuItem>
                      {(canEdit || canMarkComplete || canDelete) && <DropdownMenuSeparator />}
                    </>
                  )}

                  {canEdit && !project.is_archived && (
                    <>
                      <DropdownMenuItem onClick={() => handleEdit(project)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      {(canMarkComplete || canDelete) && <DropdownMenuSeparator />}
                    </>
                  )}

                  {canMarkComplete && !project.is_archived && (
                    <>
                      <DropdownMenuItem onClick={() => handleMarkAsComplete(project)}>
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Mark as Complete
                      </DropdownMenuItem>
                      {canDelete && <DropdownMenuSeparator />}
                    </>
                  )}

                  {canDelete && !hideDelete && !project.is_archived && (
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleArchiveConfirm(project)}
                    >
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </DropdownMenuItem>
                  )}

                  {canView && (
                    <DropdownMenuItem onClick={() => handleSaveAsTemplate(project)}>
                      <Bookmark className="mr-2 h-4 w-4" />
                      Save as Template
                    </DropdownMenuItem>
                  )}

                  {canDelete && !hideDelete && project.is_archived && (
                    <DropdownMenuItem onClick={() => handleUnarchiveConfirm(project)}>
                      <ArchiveRestore className="mr-2 h-4 w-4" />
                      Unarchive
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      },
    },

    {
      header: "Description",
      accessorKey: "description",
      sortable: true,
      cell: (project: Project) => {
        return (
          <p className="line-clamp-2 max-w-[200px] break-words">{project.description || "N/A"}</p>
        );
      },
    },
    {
      header: "Status / Priority",
      accessorKey: "status_priority",
      sortable: false,
      cell: (project: Project) => (
        <div className="flex items-center gap-2">
          {project.status ? (
            <StatusBadge status={project.status} />
          ) : (
            <span className="text-sm text-muted-foreground">N/A</span>
          )}

          {project.priority && <StatusBadge status={project.priority} />}
        </div>
      ),
    },
  ];

  const tableFilterProps: TableFilterProps = {
    pageTitleobj:
      shouldUseLayout || hideHeader
        ? null
        : {
            title: "Projects",
            actionLabel: projectPermission.canAdd ? "Add Project" : undefined,
            onAction: projectPermission.canAdd ? handleAddNew : undefined,
            onResetFilters: resetFilters,
          },
    onResetFilters: shouldUseLayout || hideHeader ? resetFilters : undefined,
    searchProps: {
      placeholder: "Search Projects...",
      value: searchQuery,
      onChange: setSearchQuery,
    },
    filterProps: [
      {
        type: "select",
        placeholder: "All Status",
        label: "Status",
        value: statusFilter,
        onChange: (value: string) => {
          setStatusFilter(value);
          setParamFilter(false);
        },
        options: [
          { label: "All Status", value: "all" },
          { label: "Pending", value: "pending" },
          { label: "In Progress", value: "in_progress" },
          { label: "Completed", value: "completed" },
          { label: "Cancelled", value: "cancelled" },
          { label: "Archived", value: "archived" },
        ],
      },
      {
        type: "select",
        placeholder: "All Priorities",
        label: "Priority",
        value: priorityFilter,
        onChange: setPriorityFilter,
        options: [
          { label: "All Priorities", value: "all" },
          { label: "Low", value: "low" },
          { label: "Medium", value: "medium" },
          { label: "High", value: "high" },
          { label: "Urgent", value: "urgent" },
        ],
      },
    ],
    paginationProps: {
      currentPage: meta.page,
      totalPages: meta.totalPages,
      setCurrentPage: page =>
        fetchProjects({
          page,
          pageSize,
          search: debouncedSearchQuery,
          ...(statusFilter !== "all" && statusFilter !== "archived" && { status: statusFilter }),
          ...(statusFilter === "archived" && { is_archived: true }),
          ...(priorityFilter !== "all" && { priority: priorityFilter }),
          ...(customerId && { customer_id: customerId }),
          sortBy: mapSortKeyToApiKey(sortConfig.key, "projects"),
          sortOrder: sortConfig.direction ?? "",
        }),
      pageSize,
      setPageSize,
      pageSizeOptions: [10, 25, 50, 100],
      totalResults: meta.total,
    },
    onExport: () => {
      setExportLoading(true);
      setIsExport(true);
    },
  };

  return (
    <>
      <FullScreenLoader isLoading={detailLoading || actionLoading} />
      {!shouldUseLayout ? (
        <MainLayout>
          {/* <DataTable
            columns={projectColumns}
            data={projects}
            emptyMessage="No projects found"
            tableFilterProps={tableFilterProps}
            isLoading={loading || exportLoading}
            isSearch={true}
            onRowClick={
              projectPermission.canView
                ? item => router.push(`/admin/project/${item.id}`)
                : undefined
            }
            onSort={handleSort}
            sortConfig={sortConfig}
          /> */}
          <div className="hidden lg:block">
            <DataTable
              columns={projectColumns}
              data={projects}
              emptyMessage="No projects found"
              tableFilterProps={tableFilterProps}
              isLoading={loading || exportLoading}
              isSearch={true}
              onRowClick={
                projectPermission.canView
                  ? item => router.push(`/admin/project/${item.id}`)
                  : undefined
              }
              onSort={handleSort}
              sortConfig={sortConfig}
            />
          </div>
          <div className="block lg:hidden">
            <DataTable
              columns={projectColumnsMobile}
              data={projects}
              emptyMessage="No projects found"
              tableFilterProps={tableFilterProps}
              isLoading={loading || exportLoading}
              isSearch={true}
              onRowClick={
                projectPermission.canView
                  ? item => router.push(`/admin/project/${item.id}`)
                  : undefined
              }
            />
          </div>
        </MainLayout>
      ) : (
        <DataTable
          columns={projectColumns}
          data={projects}
          emptyMessage="No projects found"
          tableFilterProps={tableFilterProps}
          isLoading={loading || exportLoading}
          isSearch={true}
          onRowClick={
            projectPermission.canView ? item => router.push(`/admin/project/${item.id}`) : undefined
          }
          onSort={handleSort}
          sortConfig={sortConfig}
        />
      )}

      {showProjectForm &&
        (currentFormMode === "add" || currentFormMode === "duplicate"
          ? projectPermission.canAdd
          : projectPermission.canEdit) && (
          <ProjectForm
            isOpen={showProjectForm}
            onClose={() => setShowProjectForm(false)}
            mode={currentFormMode}
            projectData={projectFormData}
            onSubmit={handleFormSubmit}
            isSubmitting={isSubmitting}
            customerId={customerId && currentFormMode === "add" ? customerId : undefined}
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
    </>
  );
}

export default function Projects() {
  return (
    <PermissionGuardWrapper module="projects" action="view">
      <Suspense fallback={<div>Loading...</div>}>
        <ProjectsContent />
      </Suspense>
    </PermissionGuardWrapper>
  );
}
