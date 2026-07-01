"use client";

import { formatDate, getErrorMessage } from "@/lib/utils";
import { getActivityTrackerData, getDashboardData } from "@/services/commonService";
import { useCallback, useEffect, useRef, useState } from "react";

import { ActivityTracker } from "@/components/dashboard/ActivityTracker";
import { AdditionalDetailsSidebar } from "@/components/dashboard/AdditionalDetailsSidebar";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { FloatingActionButton } from "@/components/dashboard/FloatingActionButton";
import type { InternalTask } from "@/types/internalTaskTypes";
import type { TenantData } from "@/types/commonTypes";
import InternalTaskForm from "@/components/internalTasks/InternalTaskForm";
import { InternalTasks } from "@/components/dashboard/InternalTasks";
import MainLayout from "@/components/layouts/MainLayout";
import PageTitle from "@/components/ui/PageTitle";
import { RecordsTable } from "@/components/dashboard/RecordsTable";
import { SummaryCards } from "@/components/dashboard/SummaryCards";
import { TourPopup } from "@/components/dashboard/TourPopup";
import { WelcomePopup } from "@/components/dashboard/WelcomePopup";
import { getInternalTasks } from "@/services/internalTaskService";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useCommonStore } from "@/store/commonStore";
import { useInternalTaskStore } from "@/store/useInternalTaskStore";
import { useModulePermissions } from "@/hooks/usePermissions";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

type DashboardTask = { id: number; name: string; status?: string };
type DashboardVisit = { id: number; name: string; status: string; tasks: DashboardTask[] };
type DashboardActivity = {
  id: number;
  title: string;
  status: string;
  progress: number;
  date: string;
  visits: DashboardVisit[];
  standalone_tasks?: DashboardTask[];
};

// Helper function to transform task data
function transformTask(task: Record<string, unknown>): DashboardTask {
  const idRaw = task.id;
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw ?? 0);
  return {
    id,
    name: String((task.name ?? task.title ?? "Task") as unknown),
    status: typeof task.status === "string" ? task.status : undefined,
  };
}

// Helper function to transform visit data
function transformVisit(visit: Record<string, unknown>): DashboardVisit {
  const idRaw = visit.id;
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw ?? 0);
  const tasksRaw = visit.tasks;
  const tasksArr = Array.isArray(tasksRaw) ? (tasksRaw as Record<string, unknown>[]) : [];
  return {
    id,
    name: String((visit.name ?? "Visit") as unknown),
    status: String((visit.status ?? "") as unknown),
    tasks: tasksArr.map(transformTask),
  };
}

// Helper function to transform activity data
function transformActivity(activity: Record<string, unknown>): DashboardActivity {
  const idRaw = activity.id;
  const id = typeof idRaw === "number" ? idRaw : Number(idRaw ?? 0);
  const visitsRaw = activity.visits;
  const visitsArr = Array.isArray(visitsRaw) ? (visitsRaw as Record<string, unknown>[]) : [];
  const standaloneRaw = activity.standalone_tasks;
  const standaloneArr = Array.isArray(standaloneRaw)
    ? (standaloneRaw as Record<string, unknown>[])
    : [];
  return {
    id,
    title: String((activity.title ?? "Activity") as unknown),
    status: String((activity.status ?? "") as unknown),
    progress: Number(activity.progress ?? 0) || 0,
    date: String((activity.date ?? "") as unknown),
    visits: visitsArr.map(transformVisit),
    standalone_tasks: standaloneArr.map(transformTask),
  };
}

// Internal task row shape for dashboard widget
type DashboardInternalTask = {
  id: number;
  title: string;
  status: "pending" | "completed" | "cancelled" | string;
  priority: "low" | "medium" | "high" | "urgent" | string;
  due_date: string;
  assignees: { name: string }[];
  category_name: string;
};

function transformInternalTaskForDashboard(task: Record<string, unknown>): DashboardInternalTask {
  return {
    id: Number(task.id ?? 0),
    title: String((task.title ?? "") as unknown),
    status: String((task.status ?? "pending") as unknown),
    priority: String((task.priority ?? "low") as unknown),
    due_date: task.start_date ? formatDate(String(task.start_date)) : "",
    assignees: Array.isArray(task.assignee_details)
      ? (task.assignee_details as { name: string }[])
      : Array.isArray(task.assignees)
        ? (task.assignees as { name: string }[])
        : [],
    category_name: String(((task.category as { name?: unknown } | null)?.name ?? "N/A") as unknown),
  };
}

// Helper function to check if onboarding is incomplete
function isOnboardingIncomplete(tenant: TenantData): boolean {
  return (
    !tenant.company_name ||
    !tenant.vat_number ||
    !tenant.trade_categories?.[0]?.name ||
    !tenant.registered_address ||
    !(tenant as unknown as { registeredAddressStructured?: unknown }).registeredAddressStructured ||
    !tenant.logo_url
  );
}

// Helper function to handle tenant popup logic
function shouldShowWelcomePopup(tenant: TenantData): boolean {
  if (!tenant) return false;

  const urlParams = new URLSearchParams(globalThis.location.search);
  const source = urlParams.get("source");
  const isFirstVisit = source === "login" || source === "signup";
  const popupSeenInSession = sessionStorage.getItem("onboardingPopupSeen");
  const shouldShowForFirstTime = isFirstVisit || !popupSeenInSession;
  const isIncomplete = isOnboardingIncomplete(tenant);
  const isTourMissing = !tenant.isTourDataAvailable;

  return shouldShowForFirstTime && (isIncomplete || isTourMissing);
}

export default function TenantDashboard() {
  const { showWelcomePopup, setShowWelcomePopup, user } = useAuth();
  const { data: session } = useSession();
  const [showTourPopup, setShowTourPopup] = useState(false);
  const [showDetailsSidebar, setShowDetailsSidebar] = useState(false);
  const [tenantData, setTenantData] = useState<TenantData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [internalTasksLoading, setInternalTasksLoading] = useState(true);
  const [summaryData, setSummaryData] = useState({
    quotes: { approved: 0, invoiced: 0, rejected: 0 },
    projects: { completed: 0, pending: 0, cancelled: 0 },
    leads: { new: 0, converted: 0 },
    invoices: { paid: 0, overdue: 0 },
  });
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [internalTasks, setInternalTasks] = useState<DashboardInternalTask[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [activityPage, setActivityPage] = useState(1);
  const [hasMoreActivities, setHasMoreActivities] = useState(false);
  const [showInternalTaskForm, setShowInternalTaskForm] = useState(false);
  const [editingInternalTask, setEditingInternalTask] = useState<InternalTask | null>(null);
  const [isSubmittingInternalTask, setIsSubmittingInternalTask] = useState(false);
  const [confirmModal, setConfirmModal] = useState<null | {
    isOpen: boolean;
    title: string;
    message: string;
    confirmText: string;
    onConfirm: () => void;
  }>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const router = useRouter();
  const { loading, tenant, fetchTenantData } = useCommonStore();
  const { fetchTaskById, editTask, addTask } = useInternalTaskStore();
  const recordsTableRef = useRef<{ triggerAdd: (type: string) => void } | null>(null);
  const { canAdd, canEdit, canChangeStatus } = useModulePermissions("internal_tasks");

  const handleFABAddClick = (type: string) => {
    // Trigger add action in RecordsTable
    recordsTableRef.current?.triggerAdd(type);
  };

  const fetchSummaryData = useCallback(async () => {
    try {
      setSummaryLoading(true);
      const response = await getDashboardData();
      if (response?.success && response?.data) {
        const apiData = response.data;
        // Map 'accepted' to 'approved' if API returns 'accepted'
        const quotesData = apiData.quotes || {};
        const mappedQuotes =
          quotesData.accepted !== undefined
            ? {
                approved: quotesData.accepted,
                invoiced: quotesData.invoiced || 0,
                rejected: quotesData.rejected || 0,
              }
            : {
                approved: quotesData.approved || 0,
                invoiced: quotesData.invoiced || 0,
                rejected: quotesData.rejected || 0,
              };

        setSummaryData({
          quotes: mappedQuotes,
          projects: { completed: 0, pending: 0, cancelled: 0, ...apiData.projects },
          leads: { new: 0, converted: 0, ...apiData.leads },
          invoices: { paid: 0, overdue: 0, ...apiData.invoices },
        });
      }
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to fetch dashboard data.");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  // Fetch activity tracker data
  const fetchActivityTrackerData = useCallback(
    async (
      filters?: { date?: string; status?: string; assignee_id?: string },
      page: number = 1,
      append: boolean = false
    ) => {
      try {
        setActivitiesLoading(true);
        const response = await getActivityTrackerData({
          ...filters,
          page,
          pageSize: 10,
        });
        if (response?.success && response?.data) {
          const transformedActivities = response.data.map(transformActivity);

          if (append) {
            // Append to existing activities for "Show More"
            setActivities(prev => [...prev, ...transformedActivities]);
          } else {
            // Replace activities for new filter/initial load
            setActivities(transformedActivities);
          }

          // Check if there are more activities (if we got 10 items, there might be more)
          setHasMoreActivities(transformedActivities.length === 10);
          setActivityPage(page);
        }
      } catch (error: unknown) {
        // Keep existing array on error if appending, otherwise empty
        if (!append) {
          setActivities([]);
        }
      } finally {
        setActivitiesLoading(false);
      }
    },
    []
  );

  // Load more activities
  const loadMoreActivities = useCallback(
    async (filters?: { date?: string; status?: string; assignee_id?: string }) => {
      await fetchActivityTrackerData(filters, activityPage + 1, true);
    },
    [activityPage, fetchActivityTrackerData]
  );

  // Fetch internal tasks data
  const fetchInternalTasksData = useCallback(async () => {
    try {
      setInternalTasksLoading(true);
      const response = await getInternalTasks({ pageSize: 10, page: 1 });
      if (response?.data && Array.isArray(response.data)) {
        const transformedTasks = response.data.map(transformInternalTaskForDashboard);
        setInternalTasks(transformedTasks);
      } else {
        setInternalTasks([]);
      }
    } catch (error: unknown) {
      // Keep empty array on error
      setInternalTasks([]);
    } finally {
      setInternalTasksLoading(false);
    }
  }, []);

  // Initial dashboard load: fetch all widgets in parallel
  useEffect(() => {
    const tenantId = session?.user?.tenantId;
    if (!tenantId) return;
    // Load all widgets in parallel. UI uses skeletons, so don't block with a full-page loader.
    Promise.allSettled([fetchSummaryData(), fetchActivityTrackerData(), fetchInternalTasksData()]);
  }, [fetchSummaryData, fetchActivityTrackerData, fetchInternalTasksData, session?.user?.tenantId]);

  // Handle edit internal task from dashboard
  const handleEditInternalTask = async (taskId: number) => {
    if (!canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit internal tasks.",
        variant: "destructive",
      });
      return;
    }
    try {
      const taskData = await fetchTaskById(taskId);
      setEditingInternalTask(taskData as InternalTask | null);
      setShowInternalTaskForm(true);
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Failed to load task data");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const handleCloseInternalTaskForm = () => {
    setEditingInternalTask(null);
    setShowInternalTaskForm(false);
  };

  type InternalTaskFormSubmitData = Parameters<
    NonNullable<React.ComponentProps<typeof InternalTaskForm>["onSubmit"]>
  >[0];

  const handleInternalTaskFormSubmit = async (data: InternalTaskFormSubmitData) => {
    if (editingInternalTask && !canEdit) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to edit internal tasks.",
        variant: "destructive",
      });
      return;
    }
    if (!editingInternalTask && !canAdd) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to add internal tasks.",
        variant: "destructive",
      });
      return;
    }
    try {
      setIsSubmittingInternalTask(true);
      if (editingInternalTask) {
        await editTask(editingInternalTask.id ?? 0, data as unknown as Partial<InternalTask>);
        toast({ title: "Success", description: "Internal task updated successfully." });
      } else {
        await addTask(data);
        toast({ title: "Success", description: "Internal task created successfully." });
      }
      setShowInternalTaskForm(false);
      setEditingInternalTask(null);
      // Refresh internal tasks data
      await fetchInternalTasksData();
    } catch (error: unknown) {
      const message = getErrorMessage(error, "Something went wrong");
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmittingInternalTask(false);
    }
  };

  // Handle mark task as complete/pending
  const handleMarkTaskComplete = async (
    task: { id?: number; title: string },
    newStatus: "pending" | "completed" | "cancelled"
  ) => {
    if (!canChangeStatus) {
      toast({
        title: "Insufficient permissions",
        description: "You do not have permission to change task status.",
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
          if (task.id == null) return;
          await editTask(task.id, { status: newStatus } as Partial<InternalTask>);
          toast({
            title: "Task Updated",
            description: `"${task.title}" has been marked as ${newStatus}.`,
          });
          // Refresh internal tasks data
          await fetchInternalTasksData();
        } catch (error: unknown) {
          const message = getErrorMessage(error, "Could not update the task's status.");
          toast({
            title: "Error",
            description: message,
            variant: "destructive",
          });
        } finally {
          setConfirmLoading(false);
          handleCloseModal();
        }
      },
    });
  };

  const handleCloseModal = () => {
    setConfirmModal(null);
  };

  useEffect(() => {
    if (!tenant) return;

    try {
      setTenantData(tenant as TenantData);

      if (shouldShowWelcomePopup(tenant)) {
        setShowWelcomePopup(true);
        sessionStorage.setItem("onboardingPopupSeen", "true");
      }

      const urlParams = new URLSearchParams(globalThis.location.search);
      const source = urlParams.get("source");
      if (source) {
        router.replace("/admin/dashboard", { scroll: false });
      }
    } catch (error: unknown) {
      getErrorMessage(error, "Failed to fetch tenant data.");
    }
  }, [tenant, setShowWelcomePopup, router]);

  useEffect(() => {
    fetchTenantData();
  }, [fetchTenantData]);

  const handleFinishSetup = () => {
    setShowWelcomePopup(false);
    setShowDetailsSidebar(true);
  };

  const handleTakeTour = () => {
    setShowWelcomePopup(false);
    setShowTourPopup(true);
  };

  const handleSidebarClose = async (completed?: boolean) => {
    setShowDetailsSidebar(false);

    // If completed successfully, check if all details are filled
    if (completed) {
      // Refetch tenant data to get updated information
      await fetchTenantData();

      // Use a timeout to ensure tenant state is updated
      setTimeout(() => {
        // Check if all required fields are filled
        const checklistComplete =
          !!tenant?.company_name &&
          !!tenant?.vat_number &&
          !!tenant?.trade_categories?.[0]?.name &&
          !!tenant?.registered_address &&
          !!tenant?.logo_url;

        // If all details are complete, navigate to settings
        if (checklistComplete) {
          if (user?.roleName?.toLowerCase() === "admin") {
            router.push("/admin/settings/company");
          } else {
            router.push("/admin/settings/my-profile");
          }
        }
      }, 500);
    }
  };

  return (
    <MainLayout>
      <div className="">
        <div>
          {tenantData && !loading && (
            <WelcomePopup
              isOpen={showWelcomePopup}
              onClose={() => setShowWelcomePopup(false)}
              onFinishSetup={handleFinishSetup}
              onTakeTour={handleTakeTour}
              data={tenantData}
            />
          )}

          <TourPopup isOpen={showTourPopup} onClose={() => setShowTourPopup(false)} />

          {tenantData && (
            <AdditionalDetailsSidebar
              isOpen={showDetailsSidebar}
              onClose={completed => handleSidebarClose(completed)}
              initialData={tenantData}
            />
          )}
        </div>

        {/* Page Title with Icon */}
        <PageTitle title="Home" />

        {/* Summary Cards */}
        <SummaryCards data={summaryData} isLoading={summaryLoading} />

        {/* Middle Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
          {/* Activity Tracker */}
          <ActivityTracker
            activities={activities}
            onRefresh={fetchActivityTrackerData}
            onFilterChange={fetchActivityTrackerData}
            onLoadMore={loadMoreActivities}
            hasMore={hasMoreActivities}
            isLoadingMore={activitiesLoading}
            isLoading={activitiesLoading}
          />

          {/* Right Column - Internal Tasks */}
          <div className="space-y-4">
            <InternalTasks
              tasks={internalTasks}
              onEdit={handleEditInternalTask}
              onTaskComplete={handleMarkTaskComplete}
              isLoading={internalTasksLoading}
            />
          </div>
        </div>
        <div className="mt-4">
          {/* Records Table */}
          <RecordsTable ref={recordsTableRef} />
        </div>
      </div>

      {/* Floating Action Button */}
      <FloatingActionButton onAddClick={handleFABAddClick} />

      {/* Internal Task Edit Form */}
      {showInternalTaskForm && (
        <InternalTaskForm
          isOpen={showInternalTaskForm}
          onClose={handleCloseInternalTaskForm}
          onSubmit={handleInternalTaskFormSubmit}
          initialData={editingInternalTask}
          isSubmitting={isSubmittingInternalTask}
        />
      )}

      {/* Confirmation Modal for Task Completion */}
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
    </MainLayout>
  );
}
