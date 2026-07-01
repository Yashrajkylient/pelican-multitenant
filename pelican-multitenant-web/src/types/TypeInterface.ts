import { z } from "zod";
export interface RawAddress {
  type?: string;
  address_name?: string;
  county?: string;
  line1?: string;
  line2?: string;
  postcode?: string;
  city?: string;
  country?: string;
  phone?: string;
  is_primary?: boolean;
  notes?: string;
  isDefault?: boolean;
}
interface WorkingHours {
  day_of_week: string;
  /** API may send ISO strings; forms may use `Date` */
  shift_start: Date | string;
  shift_end: Date | string;
  is_day_off: boolean;
}
export interface ServiceArea {
  area_name: string;
  area_lat: number;
  area_lng: number;
  emergency_service: boolean;
  notes: string;
  working_hours: WorkingHours[];
}
export interface ContactInformation {
  is_primary: boolean;
  contact_name?: string;
  title?: string;
  primary_phone?: string;
  email?: string;
  time_zone?: string;
  contact_type?: string;
  department?: string;
  mobile_phone?: string;
  notes?: string;
}

export type AddressType =
  | "headquarters"
  | "billing"
  | "shipping"
  | "mailing"
  | "branch"
  | "warehouse"
  | "other";

export interface BusinessAddress {
  address_type: AddressType;
  address_name: string;
  state: string;
  address_line1: string;
  address_line2: string;
  postal_code: string;
  city: string;
  country: string;
  phone?: string;
  is_primary: boolean;
  notes: string;
}

// // Signup  API Payload Types

export interface RegisterPayload {
  first_name: string;
  email: string;
  password: string;
  phone_number: string;
  frontend_url: string;
  agreeTerms: boolean;
}

// BusinessRegistration API Payload

export interface BusinessRegistration {
  trader_type: "business" | "individual";
  industry: string;
  website_url: string;
  business_description: string;
  contact_information: ContactInformation[];
  business_addresses: BusinessAddress[];
  service_areas: ServiceArea[];

  // business only
  company_name?: string;
  business_name?: string;
  business_type?: string;
  business_mode?: string;
  business_license_number?: string;
  tax_identification_number?: string;
  year_established?: number;
  vat_number?: string;
  follow_up_date?: string;
}

export interface Category {
  id: string;
  title: string;
  category_heading: string;
  popular?: boolean;
  name: string;
  description: string;
  color: string;
  icon: string;
}

export interface TradeCategoryData {
  tradeCategory: string | string[]; // Can be single string or array
  customCategory?: string;
  tradeCategoryName?: string;
}

// Schema

// Reusable Schemas

export const contactPersonSchema = z.object({
  contact_name: z
    .string({ required_error: "Contact name must be a string" })
    .min(1, "Full name is required")
    .regex(/^[a-zA-Z\s]+$/, "Must contain only letters and spaces"),

  title: z
    .string({ required_error: "Position/Title must be a string" })
    .min(1, "Position/Title is required")
    .regex(/^[a-zA-Z.\s]+$/, "Position/Title must contain only letters, spaces, and dots"),

  primary_phone: z
    .string({ required_error: "Primary phone must be a string" })
    .min(1, "Primary phone is required")
    .regex(/^\+?[0-9]{10,15}$/, "Primary phone must be a valid phone number"),

  email: z
    .string({ required_error: "Email must be a string" })
    .min(1, "Email is required")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email address"),

  time_zone: z
    .string({ required_error: "Time zone must be a string" })
    .regex(/^[a-zA-Z_\/\-]+$/, "Invalid time zone format")
    .optional(),

  contact_type: z
    .string({ required_error: "Contact type is required" })
    .min(1, { message: "Contact type is required" }) // For empty string
    .refine(val => /^[a-zA-Z\s]+$/.test(val), {
      message: "Contact type must contain only letters and spaces",
    }),

  department: z
    .string({ required_error: "Department must be a string" })
    .optional()
    .refine(val => !val || /^[a-zA-Z\s]+$/.test(val), {
      message: "Department must contain only letters and spaces",
    }),

  mobile_phone: z
    .string({ required_error: "Mobile phone must be a string" })
    .min(1, "Mobile phone is required")
    .regex(/^\+?[0-9]{10,15}$/, "Please enter a valid mobile phone number"),

  fax_number: z
    .string({ required_error: "Fax number must be a string" })
    .optional()
    .refine(val => !val || /^\+?[0-9]{10,15}$/.test(val), {
      message: "Please enter a valid fax number",
    }),

  preferred_contact_method: z
    .string({ required_error: "Preferred contact method must be a string" })
    .optional()
    .refine(val => !val || /^[a-zA-Z\s]+$/.test(val), {
      message: "Preferred contact method must contain only letters and spaces",
    }),

  notes: z.string({ required_error: "Notes must be a string" }).optional(),
});

const individualContactPersonSchema = contactPersonSchema.extend({
  contact_type: z
    .string()
    .optional()
    .refine(val => !val || /^[a-zA-Z\s]+$/.test(val), {
      message: "Contact type must contain only letters and spaces",
    }),
});

export const rawAddressSchema = z.object({
  address_type: z.string().min(1, "Address type is required"),
  address_name: z.string().optional(),
  state: z.string().min(1, "County is required"),
  address_line1: z.string().min(1, "Address Line 1 is required"),
  address_line2: z.string().optional(),
  postal_code: z
    .string()
    .min(1, "Postal Code is required")
    .regex(/^[a-zA-Z0-9\s]+$/, {
      message: "Postal Code must contain only letters, numbers, and spaces",
    }),
  city: z.string().min(1, "City is required"),
  country: z.string().min(1, "Country is required"),
  phone: z.string().optional(),
  is_primary: z.boolean().optional(),
  notes: z.string().optional(),
  isDefault: z.boolean().optional(),
});

const individualRawAddressSchema = rawAddressSchema.extend({
  address_type: z.string().optional(),
});

export const businessAddressSchema = z.object({
  address_type: z.enum(
    ["", "headquarters", "billing", "shipping", "mailing", "branch", "warehouse", "other"],
    { errorMap: () => ({ message: "Please select a valid address type" }) }
  ),
  address_name: z.string({ required_error: "Address name is required" }),
  state: z.string({ required_error: "State is required" }),
  address_line1: z.string().min(1, "Address Line 1 is required"),
  address_line2: z.string().optional(),
  postal_code: z.string({ required_error: "Postal code is required" }),
  city: z.string({ required_error: "City is required" }),
  country: z.string({ required_error: "Country is required" }),
  phone: z.string({ required_error: "Phone must be a string" }).optional(),
  is_primary: z.boolean({ required_error: "Primary address flag is required" }),
  notes: z.string({ required_error: "Notes are required" }),
});

export const serviceAreaSchema = z.object({
  area_name: z.string().min(1, "City name is required"),
  emergency_service: z.boolean(),
  working_hours: z.array(
    z
      .object({
        day_of_week: z.string(),
        shift_start: z.date(),
        shift_end: z.date(),
        // z.date().superRefine((val, ctx) => {
        //   const { parent } = ctx;
        //   const start = parent?.shift_start;
        //   if (val <= start) {
        //     ctx.addIssue({
        //       code: z.ZodIssueCode.custom,
        //       message: "End time must be after start time"
        //     });
        //   }
        // }),
        is_day_off: z.boolean(),
      })
      .optional()
  ),
});

export const businessRegisterSchema = z.discriminatedUnion("userType", [
  z.object({
    userType: z.literal("business"),

    business_name: z
      .string()
      .min(1, "Business name is required")
      .regex(/^[a-zA-Z\s]+$/, "Business name must contain only letters and spaces"),

    company_name: z
      .string()
      .min(1, "Company name is required")
      .regex(/^[a-zA-Z\s]+$/, "Company name must contain only letters and spaces"),

    business_type: z.string().min(1, "Business type is required"),

    industry: z
      .string()
      .min(1, "Industry is required")
      .regex(/^[a-zA-Z\s]+$/, "Industry must contain only letters and spaces"),

    year_established: z
      .string()
      .optional()
      .refine(val => !val || /^\d{4}$/.test(val), {
        message: "Year established must be up to 4 digits",
      }),

    companyNumber: z.string().regex(/^\d+$/, "Company number must contain only digits").optional(),

    vat_number: z
      .string()
      .optional()
      .refine(val => !val || /^\d+$/.test(val), {
        message: "VAT number must contain only digits",
      }),

    business_license_number: z
      .string()
      .optional()
      .refine(val => !val || /^[0-9]{8}$/.test(val) || /^[A-Z]{2}[0-9]{6}$/.test(val), {
        message:
          "Business license number must be 8 digits or 2 uppercase letters followed by 6 digits (e.g., 12345678 or AB123456)",
      }),

    tax_identification_number: z
      .string()
      .optional()
      .refine(val => !val || /^[0-9]{10}$/.test(val), {
        message: "Tax identification number must be exactly 10 digits",
      }),

    website_url: z
      .string()
      .optional()
      .refine(val => !val || /^https?:\/\/.+\..+/.test(val), {
        message: "Please enter a valid website URL",
      }),

    business_description: z.string().optional(),

    emergencyService: z.boolean().optional(),

    contactPersons: z.array(contactPersonSchema).min(1, "At least one contact person is required"),

    businessAddresses: z
      .array(rawAddressSchema)
      .min(1, "At least one business address is required"),

    addresses: z.array(businessAddressSchema).optional(),

    serviceArea: z.array(serviceAreaSchema).min(1, "At least one service area is required"),

    // serviceCities: z.array(z.string()).optional(),

    // workingHours: z.string().min(1, "Working hours are required"),
  }),

  z.object({
    userType: z.literal("individual"),

    business_name: z
      .string()
      .min(1, "Business name is required")
      .regex(/^[a-zA-Z\s]+$/, "Business name must contain only letters and spaces")
      .optional(),

    company_name: z
      .string()
      .min(1, "Company name is required")
      .regex(/^[a-zA-Z\s]+$/, "Company name must contain only letters and spaces")
      .optional(),

    business_type: z.string().min(1, "Business type is required").optional(),

    industry: z
      .string()
      .min(1, "Industry is required")
      .regex(/^[a-zA-Z\s]+$/, "Industry must contain only letters and spaces"),

    year_established: z
      .string()
      .optional()
      .refine(val => !val || /^\d{4}$/.test(val), {
        message: "Year established must be up to 4 digits",
      })
      .optional(),

    companyNumber: z.string().regex(/^\d+$/, "Company number must contain only digits").optional(),

    vat_number: z
      .string()
      .optional()
      .refine(val => !val || /^\d+$/.test(val), {
        message: "VAT number must contain only digits",
      })
      .optional(),

    business_license_number: z
      .string()
      .optional()
      .refine(val => !val || /^[a-zA-Z0-9]+$/.test(val), {
        message: "Business license number must be alphanumeric",
      })
      .optional(),

    tax_identification_number: z
      .string()
      .optional()
      .refine(val => !val || /^[a-zA-Z0-9]+$/.test(val), {
        message: "Tax identification number must be alphanumeric",
      })
      .optional(),

    website_url: z
      .string()
      .optional()
      .refine(val => !val || /^https?:\/\/.+\..+/.test(val), {
        message: "Please enter a valid website URL",
      }),

    business_description: z.string().optional(),

    emergencyService: z.boolean().optional(),

    contactPersons: z
      .array(individualContactPersonSchema)
      .min(1, "At least one contact person is required"),

    businessAddresses: z
      .array(individualRawAddressSchema)
      .min(1, "At least one business address is required"),

    addresses: z.array(businessAddressSchema).optional(),

    // serviceArea: z
    //   .array(z.string())
    //   .min(1, "At least one service area is required")
    //   .refine(
    //     areas => areas.some(area => area.trim() !== ""),
    //     "At least one service area must be provided"
    //   ),

    serviceCities: z.array(z.string()).optional(),

    // workingHours: z.string().min(1, "Working hours are required"),
  }),
]);

export type BusinessRegisterSchemaType = z.infer<typeof businessRegisterSchema>;
