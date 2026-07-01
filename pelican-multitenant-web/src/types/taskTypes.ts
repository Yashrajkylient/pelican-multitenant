import { Meta } from "@/lib/meta";
import type { TaskFormValues } from "@/schemas/taskValidation";
import type { SiteVisit } from "@/types/siteVisitTypes";
export interface TaskNote {
  id?: number;
  task_id?: number;
  user_id?: number;
  note: string;
  created_at?: string;
  user_name?: string;
}
export interface TaskAttachment {
  id?: number;
  task_id?: number;
  file_url: string;
  file_name: string;
  uploaded_by?: number;
  uploaded_at?: string;
  user_name?: string;
}

type Assignee = {
  user_id: number;
  name: string;
};
export interface Task {
  id?: number;
  tenant_id?: number;
  project_id?: number;
  customer_id?: number;
  template_id?: number | null;
  project_title?: string;
  title?: string;
  description?: string;
  assigned_to?: number;
  assignees?: Assignee[];
  status?: string;
  is_archived?: boolean;
  priority?: string;
  start_date?: string;
  start_time?: string;
  due_date?: string;
  due_time?: string;
  duration?: string;
  completed_at?: string;
  milestone_id?: number | null;
  visit_id?: number | null;
  milestone_title?: string;
  visit_title?: string;
  customer_name?: string;
  estimated_hours?: number;
  actual_hours?: number;
  created_at?: string;
  updated_at?: string;
  notes?: TaskNote[];
  attachments?: TaskAttachment[];
  associated_visits?: SiteVisit[];
  save_as_template?: boolean;
}
export interface TaskGroup {
  milestone_id: number | null;
  milestone_name: string;
  tasks: Task[];
}

export type TaskBulkActionRequest =
  | {
      task_ids: number[];
      action: "assign";
      assignee_ids: number[];
    }
  | {
      task_ids: number[];
      action: "reprioritise";
      priority: string;
    }
  | {
      task_ids: number[];
      action: "delete";
    };

export interface TaskState {
  tasks: Task[];
  task: Task | null;
  projectTasks: TaskGroup[];
  meta: Meta;
  /** List (table) loading state — should drive DataTable skeleton */
  loading: boolean;
  /** Non-list loads (edit/details/actions) — should NOT trigger DataTable skeleton */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;
  fetchTasks: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchTaskById: (id: number | string) => Promise<Task | null>;
  addTask: (data: TaskFormValues) => Promise<string | null>;
  editTask: (id: number | string, data: Partial<Task>) => Promise<string | null>;
  removeTask: (id: number | string) => Promise<string | null>;
  bulkRemoveTasks: (ids: number[]) => Promise<string | null>;
  fetchTasksByProject: (projectId: number | string) => Promise<TaskGroup[]>;
  bulkActionTasks: (data: TaskBulkActionRequest) => Promise<string | null>;
  unarchiveTask: (id: number | string) => Promise<string | null>;
  saveTaskAsTemplate: (id: number | string) => Promise<string | null>;
}
