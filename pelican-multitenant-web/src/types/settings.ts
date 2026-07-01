export interface CompanyDetails {
  companyName: string;
  vatNumber: string;
  tradeCategory: string;
  tradeCategories?: Array<{
    id: number;
    title: string;
    category_heading?: string;
    icon?: string;
    status?: string;
  }>;
}
export interface TenantDetails {
  tenantName: string;
  emailAddress: string;
  phoneNumber: string;
  defaultTaxRate: string;
}
export interface OperationalPreference {
  dateFormat: string;
  currencySymbol: string;
}
export interface RegisteredAddress {
  address: string;
  postalCode: string;
}
export interface CompanyBranding {
  logoUrl: string;
  feedbackUrl: string;
  termsAndConditions: string;
}
export interface CompanySettingsResponseData {
  companyDetails: CompanyDetails;
  tenantDetails: TenantDetails;
  operationalPreference: OperationalPreference;
  registeredAddress: RegisteredAddress;
  companyBranding: CompanyBranding;
}
export interface CompanySettingsResponse {
  success: boolean;
  data: CompanySettingsResponseData;
}
export interface CompanySettingsPayload {
  companyName: string;
  vatNumber?: string;
  tradeCategory?: string;
  tradeCategories?: (number | { category_name: string })[];
  tenantName?: string;
  emailAddress?: string;
  phoneNumber?: string;
  defaultTaxRate?: string;
  dateFormat?: string;
  currencySymbol?: string;
  registeredAddress?: string;
  postalCode?: string;
  registeredAddressStructured?: {
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  logoUrl?: string;
  feedbackUrl?: string;
  termsAndConditions?: string;
}

export type CompanySettingsFormValues = CompanySettingsPayload;
export interface ChangePasswordPayload {
  current_password?: string;
  new_password?: string;
  name: string;
  profile_picture_url?: string;
}
