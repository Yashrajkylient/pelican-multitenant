import { Meta } from "@/lib/meta";
import { Project } from "./projectTypes";
export interface CustomerDocument {
  document_name?: string;
  name?: string;
  document_type: string;
  file_url: string;
  mime_type: string;
}
export interface CustomerAddress {
  address_type: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default?: boolean;
}
export interface CustomerNote {
  note?: string;
  content?: string;
}
export interface CustomerContact {
  contact_type?: string;
  contact_value?: string;
}
export interface Customer {
  id?: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  position: string;
  value: number;
  notes?: string;
  address?: string;
  customer_type?: string;
  status?: string;
  contract_signed?: boolean | string;
  priority?: string;
  contact_methods?:
    | ("phone_call" | "email" | "sms" | "whatsapp" | "other")
    | ("phone_call" | "email" | "sms" | "whatsapp" | "other")[];
  is_archived: boolean;
  tags?: number[];
  customerNotes?: CustomerNote[];
  customerContacts?: CustomerContact[];
  customerDocuments?: {
    document_name?: string;
    name?: string;
    document_type: string;
    file_url?: string;
    mime_type?: string;
    id?: number;
  }[];
  customerAddresses?: CustomerAddress[];
  projects?: Project[];
}
export interface CustomerState {
  customers: Customer[];
  customer: Customer | null;
  meta: Meta;
  /** List loading state */
  loading: boolean;
  /** Non-list loads/actions */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;

  fetchCustomers: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchCustomersWithProjects: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchCustomerById: (id: number | string) => Promise<string | null>;
  addCustomer: (data: Customer) => Promise<string | null>;
  editCustomer: (id: number | string, data: Customer) => Promise<string | null>;
  deleteCustomers: (ids: number[]) => Promise<string | null>;
  addCustomerNote: (id: number | string, note: CustomerNote) => Promise<string | null>;
  unarchiveCustomers: (ids: number[]) => Promise<string | null>;
  latestedCustomerAdded?: { data: Customer } | null;
  addLatestedCustomerAdded: (customer: Customer) => void;
}
