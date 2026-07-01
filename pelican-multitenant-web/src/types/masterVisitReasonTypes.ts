import { Meta } from "@/lib/meta";
export interface MasterVisitReason {
  id?: number;
  name: string;
  description?: string;
  is_active?: string;
}
export interface MasterVisitReasonState {
  masterVisitReasons: MasterVisitReason[];
  masterVisitReason: MasterVisitReason | null;
  meta: Meta;
  loading: boolean;
  error: string | null;
  fetchMasterVisitReasons: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchMasterVisitReasonById: (id: number | string) => Promise<string | null>;
  addMasterVisitReason: (data: MasterVisitReason) => Promise<string | null>;
  editMasterVisitReason: (
    id: number | string,
    data: Partial<MasterVisitReason>
  ) => Promise<string | null>;
  removeMasterVisitReason: (id: number | string) => Promise<string | null>;
}
