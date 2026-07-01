import { Meta } from "@/lib/meta";
import type { Customer } from "@/types/customerTypes";

export interface CustomerAddress {
  id: number;
  address_line_1: string;
  address_line_2?: string;
  city: string;
  state?: string;
  postal_code?: string;
  country?: string;
  is_primary: boolean;
}

export interface ProjectMilestone {
  id: number;
  title: string;
  description?: string;
  status: string;
  priority_id?: number;
  priority_title?: string;
  due_date?: string;
  order_index?: number;
}

/** Task shape in GET /projects/:id/milestones response (visit.tasks or standalone_tasks) */
export interface ProjectMilestoneTask {
  id: number;
  project_id: number;
  title: string;
  status: string;
  completed_at?: string | null;
  [key: string]: unknown;
}

/** Visit shape in GET /projects/:id/milestones response (milestone.visits) */
export interface ProjectMilestoneVisit {
  id: number;
  title: string;
  status: string;
  tasks: ProjectMilestoneTask[];
  [key: string]: unknown;
}

/** Milestone item in GET /projects/:id/milestones response (with visits and standalone_tasks) */
export interface ProjectMilestoneWithDetails {
  id: number;
  project_id: number;
  title: string;
  description?: string | null;
  due_date?: string | null;
  status: string;
  progress?: number;
  visits: ProjectMilestoneVisit[];
  standalone_tasks: ProjectMilestoneTask[];
  [key: string]: unknown;
}

/** Project-level visits and tasks in GET /projects/:id/milestones response */
export interface ProjectLevelData {
  visits: ProjectMilestoneVisit[];
  standalone_tasks: ProjectMilestoneTask[];
}

/** Full response from GET /projects/:id/milestones */
export interface ProjectMilestonesResponse {
  data: ProjectMilestoneWithDetails[];
  project_level: ProjectLevelData;
}

export interface ProjectDocument {
  id: number;
  file_name: string;
  file_url: string;
  type?: string;
  uploaded_at?: string;
}

export interface ProjectDocumentItem {
  file_name: string;
  file_url: string;
  type?: string;
}

export interface ProjectNote {
  id: number;
  note: string;
  created_by?: number;
  created_by_name?: string;
  created_at: string;
}

export interface Project {
  id?: number;
  customer_id?: number;
  customer_name?: string;
  customer_email?: string;
  customer_phone_number?: string;
  customer_address?: CustomerAddress;
  title?: string;
  name?: string;
  description?: string;
  status?: string;
  is_archived?: boolean;
  priority?: string;
  start_date?: string;
  end_date?: string;
  due_date?: string;
  price?: number;
  created_by?: number;
  created_by_name?: string;
  created_by_email?: string;
  created_at?: string;
  updated_at?: string;
  projectMilestones?: ProjectMilestone[];
  documents?: ProjectDocument[];
  customer?: Customer;
}

export interface ProjectDocumentPayload {
  documents: ProjectDocumentItem[];
}

export interface ProjectParams {
  search?: string;
  status?: string;
  page?: number;
  per_page?: number;
  [key: string]: unknown;
}

export interface ProjectState {
  projects: Project[];
  project: Project | null;
  statuses: unknown[];
  projectMilestones: ProjectMilestoneWithDetails[];
  projectLevelData: ProjectLevelData | null;
  logs: unknown[];
  meta: Meta;
  /** List (table) loading state — should drive DataTable skeleton */
  loading: boolean;
  /** Non-list loads (edit/details/actions) — should NOT trigger DataTable skeleton */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;

  fetchProjectStatuses: () => Promise<string | null>;
  fetchProjects: (params?: ProjectParams) => Promise<string | null>;
  fetchProjectById: (id: number | string) => Promise<string | null>;
  addProject: (data: Project) => Promise<string | null>;
  editProject: (id: number | string, data: Project) => Promise<string | null>;
  removeProject: (id: number | string) => Promise<string | null>;
  bulkCancelProjects: (ids: number[]) => Promise<string | null>;
  addDocuments: (
    projectId: number | string,
    data: ProjectDocumentPayload
  ) => Promise<string | null>;
  deleteDocument: (documentId: number | string) => Promise<string | null>;
  fetchProjectLogs: (projectId: number | string) => Promise<string | null>;
  fetchProjectMilestones: (projectId: number | string) => Promise<string | null>;
  unarchiveProject: (ids: number | number[]) => Promise<string | null>;
  saveProjectAsTemplate: (id: number | string) => Promise<string | null>;
}
