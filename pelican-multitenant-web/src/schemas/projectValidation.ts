import * as z from "zod";

const phoneRegex = /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/;

// Key Contact Schema
const keyContactSchema = z.object({
  type: z.enum(["phone_number", "other_number"]),
  number: z.string().trim().optional(),
}).superRefine((data, ctx) => {
  // Required check only for phone_number
  if (data.type === "phone_number" && !data.number) {
    ctx.addIssue({
      code: "custom",
      message: "Phone number is required",
      path: ["number"],
    });
  }

  // Format check for both types if number exists
  if (data.number && !phoneRegex.test(data.number)) {
    ctx.addIssue({
      code: "custom",
      message: "Invalid phone number format",
      path: ["number"],
    });
  }
});

// Date field validation
const dateField = z
  .string()
  .refine((val) => {
    if (!val) return true;

    // Must match YYYY-MM-DD
    const match = /^\d{4}-\d{2}-\d{2}$/.exec(val);
    if (!match) return false;

    const d = new Date(val);
    if (isNaN(d.getTime())) return false;

    const year = d.getFullYear();
    // Restrict to reasonable range
    if (year < 1900 || year > 2100) return false;

    return true;
  }, {
    message: "Invalid date format",
  });

// Main project form schema
export const projectFormSchema = z.object({
  template_id: z.string()
    .trim()
    .optional(),

  title: z.string()
    .trim()
    .min(2, "Project Title is required")
    .max(100, { message: "Title must be 100 characters or less" }),

  customer_id: z.string().trim()
    .min(2, "Customer is required"),

  start_date: dateField.optional(),
  end_date: dateField.optional(),

  status: z.enum(
    [
      "pending",
      "in_progress",
      "completed",
      "cancelled",
    ],
    {
      required_error: "Status is required",
      invalid_type_error: "Invalid status value",
    }
  ),

  priority: z.enum(["low", "medium", "high", "urgent"], {
    required_error: "Priority is required",
    invalid_type_error: "Invalid priority value",
  }),

  assign_operatives: z.array(z.number()).optional(),

  // Key contacts
  key_contacts: z.array(keyContactSchema),

  // Addresses (dynamic)
  address: z.array(
    z.object({
      address_type: z.enum([
        "primary",
        "secondary",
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
      ], {
        errorMap: () => ({ message: "Address type is required" })
      }),

      postcode: z
        .string()
        .trim()
        .min(1, { message: "Postcode is required" })
        .refine(
          (val) =>
            /^([Gg][Ii][Rr] 0[Aa]{2})|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9]?[A-Za-z]?))))\s?[0-9][A-Za-z]{2})$/.test(
              val
            ),
          { message: "Enter a valid postal code" }
        ),
      address_line1: z
        .string()
        .trim()
        .min(1, { message: "Address line 1 is required" })
        .max(100, { message: "Address line 1 must not exceed 100 characters" }),

      address_line2: z
        .string()
        .trim()
        .max(100, { message: "Address line 2 must not exceed 100 characters" })
        .optional(),

      city: z
        .string()
        .trim()
        .min(1, { message: "City is required" })
        .max(50, { message: "City must not exceed 50 characters" }),

      country: z
        .string()
        .trim()
        .min(1, { message: "Country is required" })
        .max(50, { message: "Country must not exceed 50 characters" }),
      is_default: z.boolean().optional(),
    })
  ).optional(),

  description: z.string().trim().optional(),
  notes: z.string().trim().optional(),

  save_as_template: z.boolean().optional(),
}).refine((data) => {
  // Only run if both start_date & end_date pass dateField validation
  if (!data.start_date || !data.end_date) return true;

  const start = new Date(data.start_date);
  const end = new Date(data.end_date);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return true; // skip cross-check if either date invalid
  }

  return end >= start;
}, {
  message: "End date must be after start date",
  path: ["end_date"],
});
// Type inference
export type ProjectFormValues = z.infer<typeof projectFormSchema>;
