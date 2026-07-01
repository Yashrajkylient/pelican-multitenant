import { Meta } from "@/lib/meta";
export interface Task {
  id: number;
  project_id: number;
  milestone_id: number;
  title: string;
  description?: string | null;
  status: "pending" | "in_progress" | "completed" | string;
  priority?: "High" | "Medium" | "Normal" | "Low" | string | null;
  assigned_to?: number | null;
  assigned_user?: string;
  start_date?: string | null;
  due_date?: string | null;
  completed_at?: string | null;
  estimated_hours?: number | null;
  actual_hours?: number | null;
  notes?: unknown[];
  attachments?: unknown[];
  tenant_id?: number;
  created_at?: string;
  updated_at?: string;
}
export interface Milestone {
  id: number;
  project_id: number;
  title: string;
  description?: string | null;
  status: "pending" | "in_progress" | "completed" | string;
  order_index?: number | null;
  due_date?: string | null;
  completed_at?: string | null;
  priority_id?: number | null;
  priority_title?: string | null;
  created_at?: string;
  updated_at?: string;
  // progress tracking
  tasks?: Task[];
  completed_tasks?: number;
  incompleted_tasks?: number;
  progress_percentage?: number;
  progress?: number;
}
export interface MilestoneState {
  milestones: Milestone[];
  milestone: Milestone | null;
  meta: Meta;
  /** List loading state */
  loading: boolean;
  /** Non-list loads/actions */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;
  fetchMilestones: () => Promise<string | null>;
  fetchMilestoneById: (milestoneId: number) => Promise<Milestone | null>;
  addMilestones: (data: Milestone) => Promise<string | null>;
  editMilestone: (milestoneId: number, data: Partial<Milestone>) => Promise<string | null>;
  removeMilestone: (milestoneId: number) => Promise<string | null>;
}
