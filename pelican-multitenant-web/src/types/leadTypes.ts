import { Meta } from "@/lib/meta";

/** Response shape from POST leads/:id/convert-with-check (success path) */
export interface ConvertLeadResult {
  action?: "converted_successfully" | "show_customer_list" | string;
  data?: {
    matching_customers?: unknown[];
  };
}

// ---- Lead Documents ----
export interface LeadDocument {
  id?: number; // optional, for edit/update cases
  document_name: string;
  document_type: string;
  file_url: string;
  mime_type: string;
}

// ---- Lead Addresses ----
export interface LeadAddress {
  address_type:
    | "primary"
    | "billing"
    | "workplace"
    | "home"
    | "temporary"
    | "site_location"
    | "shipping"
    | "legal_registered"
    | "head_office"
    | "branch_office"
    | "other";
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default?: boolean;
}

// ---- Lead Note ----
export interface LeadNote {
  note: string;
}
export interface Note {
  id: number;
  lead_id: number;
  created_by: number;
  created_by_name: string;
  created_at: string; // ISO date string
  note: string;
}

// ---- Lead Entity ----
export interface Lead {
  id?: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  lead_type: "commercial" | "residential";
  source:
    | "website"
    | "social_media"
    | "referral"
    | "email_campaign"
    | "cold_call"
    | "trade_show_event"
    | "advertisement"
    | "other"
    | "walkin"
    | "phone_call"
    | "paid_ads"
    | "partner_channel"
    | "organic_search"
    | "smc_campaign"
    | "crm_import"
    | "marketplace_listing"
    | "door_to_door";
  status:
    | "new"
    | "contacted"
    | "qualified"
    | "converted"
    | "lost"
    | "unqualified"
    | "hot"
    | "warm"
    | "cold"
    | "follow_up_scheduled"
    | "in_negotiation"
    | "inactive"
    | "disqualified"
    | "on_hold";
  contact_methods:
    | ("phone_call" | "email" | "sms" | "whatsapp" | "other")
    | ("phone_call" | "email" | "sms" | "whatsapp" | "other")[];
  account_type: "individual" | "company";
  business_size:
    | "micro"
    | "small"
    | "medium"
    | "large"
    | "enterprise_group"
    | "public_sector_government"
    | "charity_non_profit";
  priority: "high" | "medium" | "low" | "urgent";
  follow_up_date: string;

  notes?: string;
  is_archived?: boolean;
  initialNotes?: InitialNote[];
  leadNotes?: Note[];
  leadDocuments?: {
    document_name: string;
    document_type: string;
    file_url?: string;
    mime_type?: string;
    id?: number;
  }[];
  leadAddresses: LeadAddress[];
}
export interface InitialNote {
  id: number;
  lead_id: number;
  note: string;
  created_at: string; // ISO date string
  created_by: number;
  created_by_name: string;
}

// ---- Lead State (Zustand store) ----
export interface LeadState {
  leads: Lead[];
  lead: Lead | null;
  meta: Meta;
  /** List (table) loading state — should drive DataTable skeleton */
  loading: boolean;
  /** Non-list loads (edit/details/actions) — should NOT trigger DataTable skeleton */
  detailLoading: boolean;
  actionLoading: boolean;
  error: string | null;
  convertLead: (id: number) => Promise<ConvertLeadResult | string>;
  fetchLeads: (params?: Record<string, unknown>) => Promise<string | null>;
  fetchLeadById: (id: number | string) => Promise<string | null>;
  addLead: (data: Lead) => Promise<string | null>;
  editLead: (id: number | string, data: Lead) => Promise<string | null>;
  deleteLeads: (ids: number) => Promise<string | null>;
  unarchiveLeads: (ids: number | number[]) => Promise<string | null>;
  addLeadNote: (id: number | string, note: LeadNote) => Promise<string | null>;
}
