import { Meta } from "@/lib/meta";
import type { InternalTaskFormValues } from "@/schemas/internalTaskValidation";
export interface InternalTaskCategory {
  id: number;
  name: string;
  description?: string;
  created_at?: string;
  updated_at?: string;
}
export interface InternalTask {
  id?: number;
  tenant_id?: number;
  title: string;
  category_id?: number;
  category?: InternalTaskCategory;
  description?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  status?: "pending" | "completed" | "cancelled";
  is_archived?: boolean;
  assignees?: number[];
  assignee_details?: Array<{
    user_id: number;
    name: string;
  }>;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  estimated_duration?: string;
  created_at?: string;
  updated_at?: string;
}
export interface InternalTaskState {
  tasks: InternalTask[];
  task: InternalTask | null;
  categories: InternalTaskCategory[];
  meta: Meta;
  /** List (table) loading state — should drive DataTable skeleton */
  loading: boolean;
  /** Non-list loads (edit/details/actions) — should NOT trigger DataTable skeleton */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;
  fetchTasks: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchTaskById: (id: number | string) => Promise<InternalTask | null>;
  fetchCategories: () => Promise<string | null>;
  addTask: (data: InternalTaskFormValues) => Promise<string | null>;
  editTask: (
    id: number | string,
    data: InternalTaskFormValues | Partial<InternalTask>
  ) => Promise<string | null>;
  removeTask: (id: number | string) => Promise<string | null>;
  unarchiveTask: (id: number | string) => Promise<string | null>;
}
