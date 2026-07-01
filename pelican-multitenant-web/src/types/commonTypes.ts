import type {
  BusinessAddress,
  Category,
  ContactInformation,
  ServiceArea,
} from "@/types/TypeInterface";

export interface TenantUser {
  id: number;
  name: string;
  email: string;
  phone_number: string;
  role: string;
  email_verified_at: string | null;
  is_active: boolean;
}
export interface TenantData {
  trader_type: string;
  industry: string;
  access_key?: string;
  website_url: string;
  business_license_number: string;
  business_description: string;
  company_name: string;
  business_name: string;
  business_type: string;
  tax_identification_number: string;
  year_established: number;
  vat_number: string;
  business_mode: string;
  postal_code: string;
  registered_address: string;
  logo_url: string;
  contact_information: ContactInformation[];
  business_addresses: BusinessAddress[];
  service_areas: ServiceArea[];
  trade_categories: Category[];
  tenant_categories: Category[];
  users: TenantUser[];
  isTourDataAvailable: boolean;
}
// Autocomplete suggestion
export interface AddressSuggestion {
  address: string;
  url: string;
  id: string;
}
export interface LookupAddressResponse {
  success: boolean;
  postcode: string;
  suggestions: AddressSuggestion[];
  metadata: Record<string, unknown>;
}
// Detailed address info
export interface AddressDetails {
  line1: string;
  line2: string;
  line3: string;
  line4: string;
  locality: string;
  town: string;
  county: string;
  postcode: string;
  country: string;
  latitude: number;
  longitude: number;
  uprn: string;
  udprn: string;
  umprn: string;
  formatted_address: string;
}
export interface AddressDetailsResponse {
  success: boolean;
  address: AddressDetails;
  metadata: Record<string, unknown>;
}
export interface CommonState {
  tenant: TenantData | null;
  loading: boolean;
  error: string | null;
  fetchTenantData: () => Promise<TenantData | null>;
  fetchLookupAddress: (postcode: string, code?: string) => Promise<LookupAddressResponse>;
  fetchAddressDetails: (url: string, code?: string) => Promise<AddressDetailsResponse>;
}

export type GlobalSearchModule =
  | "all"
  | "leads"
  | "customers"
  | "projects"
  | "tasks"
  | "invoices"
  | "quotes"
  | "visits"
  | "milestones"
  | "users"
  | "internal_tasks"
  | "feedback";

export interface GlobalSearchParams {
  query: string;
  module?: GlobalSearchModule;
  limit?: number;
  offset?: number;
}
export interface GlobalSearchTotalsEntry {
  total: number;
  error: string | null;
}

export type GlobalSearchTotals = Record<string, GlobalSearchTotalsEntry>;
export interface GlobalSearchResultItem {
  module: GlobalSearchModule | string;
  id: number | string;
  title: string;
  /** Some modules return display name instead of or in addition to `title` */
  name?: string;
  email?: string;
  phone?: string;
  status?: string;
  created_at?: string;
  [key: string]: unknown;
}
export interface GlobalSearchResponse {
  query: string;
  module: GlobalSearchModule;
  limit: number;
  offset: number;
  availableModules: GlobalSearchModule[];
  totals: GlobalSearchTotals;
  items: GlobalSearchResultItem[];
  errors: Record<string, string | null> | null;
}

// Templates
export interface Template {
  [key: string]: unknown;
  id: number;
  tenant_id: number;
  module: string;
  name: string;
  description?: string;
  template_data: Record<string, unknown>;
  created_by: number;
  created_by_name?: string;
  created_at: string;
  updated_at: string;
}

export interface TemplatesPagination {
  total: number;
  count: number;
  per_page: number;
  current_page: number;
  total_pages: number;
}

export interface TemplatesResponse {
  success: boolean;
  data: Template[];
  pagination: TemplatesPagination;
}

export interface TemplateResponse {
  success: boolean;
  data: Template;
}
