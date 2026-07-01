import { TenantUser } from "@/types/tenantUserTypes";

export type DiaryViewMode = "daily" | "weekly" | "monthly";

export type DiaryStatus = "Pending" | "In Progress" | "Completed" | string;
export interface DiaryUserAddress {
  postcode?: string | null;
  address?: string | null;
}
export interface DiaryEntry {
  id?: number | string;
  title: string;
  type?: string | null;
  status: DiaryStatus;
  start: string;
  end: string;
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  task_id?: number | string | null;
  visit_id?: number | string | null;
  user_id: number;
  user_email?: string | null;
  user_name: string;
  address?: DiaryUserAddress | null;
  user_avatar?: string | null;
}
export interface DiaryApiResponse {
  success: boolean;
  data: DiaryEntry[];
  message?: string;
}
export interface DiaryFetchParams {
  startDate: string;
  endDate: string;
  userIds: (number | string)[];
}
export interface DiaryState {
  entries: DiaryEntry[];
  loading: boolean;
  error: string | null;
  lastFetchedParams: DiaryFetchParams | null;
  fetchDiary: (params: DiaryFetchParams) => Promise<string | null>;
  clearDiary: () => void;
}
export interface DiaryUserProfile extends Partial<TenantUser> {
  id?: number;
  jobTitle?: string | null;
  avatarUrl?: string | null;
}
