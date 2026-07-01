import { z } from "zod";

// Lead form schema
export const leadFormSchema = z
  .object({
    first_name: z
      .string()
      .min(1, "Full name is required")
      .regex(/^[a-zA-Z\s'.-]+$/, "Invalid first name"),
    surname: z
      .string()
      .min(1, "Surname is required")
      .regex(/^[a-zA-Z\s'.-]+$/, "Invalid surname"),
    email: z
      .string()
      .min(1, "Email is required") // Message added
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email"),
    phone: z
      .string({ required_error: "Primary phone must be a string" })
      .regex(
        /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/,
        "Phone must be a valid phone number"
      )
      .min(1, "Phone number is required"),
    lead_type: z
      .string()
      .min(1, { message: "Lead Type is required" }) // catches empty string
      .refine(val => ["commercial", "residential"].includes(val), {
        message: "Invalid lead type",
      }),

    source: z.union([
      z.enum([
        "website_enquiry",
        "social_media",
        "referral",
        "email_campaign",
        "cold_call",
        "trade_show_event",
        "advertisement",
        "other",
        "walkin",
        "phone_call",
        "paid_ads",
        "partner_channel",
        "organic_search",
        "smc_campaign",
        "crm_import",
        "marketplace_listing",
        "door_to_door",
      ]),
      z.literal(""),
    ]),
    company: z
      .string()
      .optional()
      .refine(
        val => !val || /^[A-Za-z0-9]+(?:[ .&-][A-Za-z0-9]+)*$/.test(val),
        "Invalid company name"
      ),
    status: z.enum(
      ["new", "contacted", "converted", "lost", "cold", "follow_up_scheduled", "on_hold"],
      {
        required_error: "Status is required",
      }
    ),

    contact_method: z.array(z.string()).min(1, "At least one contact method is required"),

    account_type: z.enum(["individual", "company"], {
      required_error: "Account type is required",
    }),
    business_size: z.enum([
      "micro",
      "small",
      "medium",
      "large",
      "enterprise_group",
      "public_sector_government",
      "charity_non_profit",
    ]),

    priority: z.enum(["high", "medium", "low", "urgent"], {
      required_error: "Priority is required",
    }),

    follow_up_date: z.string().min(1, "Follow-up Date is required"),

    leadDocuments: z
      .array(
        z.object({
          document_name: z.string(),
          document_type: z.string(),
          file_url: z.union([z.string().url(), z.literal("")]),
          mime_type: z.string(),
        })
      )
      .optional(),
    leadAddresses: z
      .array(
        z
          .object({
            address_type: z.string().min(1, "Address type is required"),
            address_line1: z
              .string()
              .trim()
              .min(1, { message: "Address line 1 is required" })
              .max(100, { message: "Address line 1 must be 100 characters or fewer" }),
            address_line2: z
              .string()
              .max(100, "Address line 2 must be 100 characters or fewer")
              .optional(),
            city: z
              .string()
              .trim()
              .min(1, { message: "City is required" })
              .max(50, { message: "City must not exceed 50 characters" }),
            state: z.string().optional(),
            postal_code: z
              .string()
              .trim()
              .min(1, { message: "Postcode is required" })
              .refine(
                val =>
                  /^([Gg][Ii][Rr] 0[Aa]{2})|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9]?[A-Za-z]?))))\s?[0-9][A-Za-z]{2})$/.test(
                    val
                  ),
                { message: "Enter a valid postal code" }
              ),
            country: z
              .string()
              .trim()
              .min(1, { message: "Country is required" })
              .max(50, { message: "Country must not exceed 50 characters" }),
            is_default: z.boolean().optional(),
          })
          .refine(data => data.city || data.country, {
            message: "Either city or country is required",
            path: ["city"],
          })
      )
      .min(1, { message: "At least one address is required" }),

    notes: z.string().optional(),
    initialNotes: z.array(z.string()).optional(),
  })
  .refine(
    data => {
      if (data.lead_type === "commercial") {
        return data.company && data.company.trim().length > 0;
      }
      return true;
    },
    {
      message: "Company name is required for commercial leads",
      path: ["company"],
    }
  );

export type LeadFormValues = z.infer<typeof leadFormSchema>;
