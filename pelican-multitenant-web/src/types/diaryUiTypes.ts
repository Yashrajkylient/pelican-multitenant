import type { DiaryEntry } from "@/types/diaryTypes";

export type DiaryUserSummary = {
  id: number;
  name: string;
  role?: string | null;
  email?: string | null;
  avatar?: string | null;
  address?: {
    postcode?: string | null;
    address?: string | null;
  };
};

export type DiaryEntryWithTimes = DiaryEntry & {
  start_date?: string;
  start_time?: string;
  end_date?: string;
  end_time?: string;
  task_id?: number | string | null;
  visit_id?: number | string | null;
  internal_task_id?: number | string | null;
};

export type ActivitiesModalState = {
  isOpen: boolean;
  user?: DiaryUserSummary;
  dateLabel?: string;
  entries: DiaryEntryWithTimes[];
};

export type AssociatedVisitTaskInput = {
  id?: number | string | null;
  title?: string | null;
  name?: string | null;
  status?: string | null;
};

export type AssociatedVisitInput = {
  id?: number | string | null;
  title?: string | null;
  reason_name?: string | null;
  status?: string | null;
  tasks?: AssociatedVisitTaskInput[] | null;
};

export type ConfirmationModalState = null | {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText: string;
  variant?: "destructive" | "default";
  onConfirm: () => void | Promise<void>;
  handleCloseModal: () => void;
};
