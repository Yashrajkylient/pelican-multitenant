import { Meta } from "@/lib/meta";
import type { VisitFormValues } from "@/schemas/siteVisitValidation";
export interface SiteVisitOperative {
  user_id: number;
  name: string;
}
export interface SiteVisitAddress {
  id: number;
  address_type: string;
  postcode: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  country: string;
}
export interface SiteVisitAttachment {
  id: number;
  file_name: string;
  file_url: string;
  uploaded_by: number;
  uploaded_at: string;
  user_name: string;
}
export interface SiteVisitTask {
  id: number;
  title: string;
  customer_id: number;
  customer_name: string;
  project_title: string;
  milestone_title: string;
  status?: string;
}
export interface SiteVisit {
  id: number;
  template_id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  end_date?: string | null;
  end_time?: string | null;
  operative_id?: number[];
  task_ids?: number[];
  milestone_id?: number;
  customer_id?: number;
  project_id?: number;
  status: string;
  is_archived?: boolean;
  is_follow_up_required: boolean;
  notification_send: boolean;
  notes: string;
  progress_percentage?: number | null;
  reason_name?: string;
  customer_name?: string;
  project_title?: string;
  milestone_title?: string;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  operatives?: SiteVisitOperative[];
  addresses?: SiteVisitAddress[];
  attachments?: SiteVisitAttachment[];
  tasks?: SiteVisitTask[];
}
export interface SiteVisitState {
  siteVisits: SiteVisit[];
  siteVisit: SiteVisit | null;
  meta: Meta;
  /** List (table) loading state — should drive DataTable skeleton */
  loading: boolean;
  /** Non-list loads (edit/details/actions) — should NOT trigger DataTable skeleton */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;
  fetchSiteVisits: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchSiteVisitById: (id: number | string) => Promise<SiteVisit | null>;
  fetchSiteVisitsByProjectId: (projectId: number | string) => Promise<SiteVisit[] | null>;
  fetchSiteVisitsByCustomerId: (customerId: number | string) => Promise<SiteVisit[] | null>;
  addSiteVisit: (data: VisitFormValues) => Promise<string | null>;
  editSiteVisit: (
    id: number | string,
    data: Partial<VisitFormValues> | Partial<SiteVisit>
  ) => Promise<string | null>;
  removeSiteVisit: (id: number | string) => Promise<string | null>;
  unarchiveSiteVisit: (id: number | string) => Promise<string | null>;
  saveSiteVisitAsTemplate: (id: number | string) => Promise<string | null>;
}

export interface SiteVisitTemplate {
  id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  end_date?: string | null;
  end_time?: string | null;
  operative_id?: number[];
  task_ids?: number[];
  milestone_id?: number;
  customer_id?: number;
  project_id?: number;
  status: string;
  is_archived?: boolean;
  is_follow_up_required: boolean;
  notification_send: boolean;
  notes: string;
  progress_percentage?: number | null;
  reason_name?: string;
  customer_name?: string;
  project_title?: string;
  milestone_title?: string;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
  operatives?: SiteVisitOperative[];
  addresses?: SiteVisitAddress[];
  attachments?: SiteVisitAttachment[];
  tasks?: SiteVisitTask[];
}
