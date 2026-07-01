import { z } from "zod";

export const customerSchema = z
  .object({
    first_name: z
      .string()
      .min(1, "Full Name is required") // Message added
      .max(50)
      .regex(/^[a-zA-Z\s'’-]+$/, "Please enter a valid name"),
    surname: z
      .string()
      .min(1, "Full name is required")
      .max(50, "Surname must be at most 50 characters")
      .regex(/^[a-zA-Z\s'’-]+$/, "Please enter a valid name"),
    company: z.string().max(150, "Company name must be at most 150 characters").optional(),
    email: z
      .string()
      .min(1, "Email is required")
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email"),
    phone: z
      .string({ required_error: "Primary phone must be a string" })
      .min(1, "Phone number is required")
      .regex(
        /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/,
        "Phone must be a valid phone number"
      ),

    priority: z.union([z.enum(["high", "medium", "low", "urgent"]), z.literal("")]).optional(),

    customer_type: z.enum(["commercial", "residential"], {
      required_error: "Account type is required",
    }),
    // source: z.string().optional(),
    status: z.string().min(1, "Status is required"), // Message updated for consistency
    value: z.number().nonnegative().optional(),
    notes: z.string().optional(),
    contract_signed: z.boolean().optional().nullable(),
    customerNotes: z.array(z.string()).optional(),
    customerDocuments: z
      .array(
        z.object({
          document_name: z.string().optional(),
          document_type: z.string().optional(),
          file_url: z.string().optional(),
          mime_type: z.string().optional(),
        })
      )
      .optional(),
    customerAddresses: z
      .array(
        z
          .object({
            address_type: z
              .string()
              .refine(
                val =>
                  [
                    "primary",
                    "billing",
                    "workplace",
                    "home",
                    "temporary",
                    "site_location",
                    "shipping",
                    "legal_registered",
                    "head_office",
                    "branch_office",
                    "other",
                  ].includes(val),
                { message: "Address type is required" }
              ),

            line1: z
              .string()
              .trim()
              .min(1, { message: "Address line 1 is required" })
              .max(100, { message: "Address line 1 must be 100 characters or fewer" }),

            line2: z
              .string()
              .max(100, { message: "Address line 2 must be 100 characters or fewer" })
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
      .min(1, "At least one address is required"), // Message added for the array itself
  })
  .superRefine((data, ctx) => {
    // Conditional: company is required if customer_type is commercial
    if (data.customer_type === "commercial" && (!data.company || !data.company.trim())) {
      ctx.addIssue({
        path: ["company"],
        message: "Company Name is required.",
        code: z.ZodIssueCode.custom,
      });
    }
  });

export type CustomerFormValues = z.infer<typeof customerSchema>;
