import { z } from "zod";
import {
  isValidDateKey,
  refineStartDateNotInPast,
  type OriginalStartDateOptions,
} from "@/lib/formDateValidation";

const dateField = z
  .string()
  .min(1, { message: "Date is required" })
  .refine(isValidDateKey, { message: "Invalid date format" });

const optionalDateField = z
  .string()
  .optional()
  .refine(
    val => {
      if (!val) return true;
      return isValidDateKey(val);
    },
    { message: "Invalid date format" }
  );

const baseVisitSchema = z.object({
  template_id: z.string().trim().optional(),
  title: z
    .string()
    .trim()
    .min(1, { message: "Title is required" })
    .max(100, { message: "Title must be 100 characters or less" }),
  description: z.string().trim().optional(),
  milestone_id: z.string().trim().optional(),
  project_id: z.string().trim().min(1, { message: "Project is required" }),
  customer_id: z.string().trim().min(1, { message: "Customer is required" }),
  date: dateField,
  time: z.string().trim().min(1, { message: "Start time is required" }),
  end_date: optionalDateField,
  end_time: z.string().trim().optional(),
  operative_id: z.array(z.number()).optional(),
  task_ids: z.array(z.number()).optional(),
  status: z.string().trim().min(1, { message: "Status is required" }),
  is_follow_up_required: z.boolean().optional(),
  notes: z.string().trim().optional(),
  notification_send: z.boolean().optional(),
  save_as_template: z.boolean().optional(),
  address: z
    .array(
      z.object({
        address_type: z.enum(
          [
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
          ],
          {
            errorMap: () => ({ message: "Address type is required" }),
          }
        ),
        postcode: z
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
    )
    .optional(),
  attachments: z
    .array(z.union([z.custom<File>(), z.object({ file_name: z.string(), file_url: z.string() })]))
    .max(10, { message: "You can upload up to 10 files only" })
    .optional(),
});

export type VisitFormSchemaOptions = OriginalStartDateOptions;

export const visitFormSchema = (options?: VisitFormSchemaOptions) =>
  refineStartDateNotInPast(baseVisitSchema, { ...options, field: "date" })
    .refine(
      data => {
        if (!data.end_date || !data.date) return true;

        const start = new Date(data.date);
        const end = new Date(data.end_date);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) return true;

        return end >= start;
      },
      {
        message: "End date must be greater than or equal to start date",
        path: ["end_date"],
      }
    )
    .refine(
      data => {
        if (!data.end_date || !data.end_time || data.end_date !== data.date || !data.time) {
          return true;
        }

        const parseTime = (time: string): number | null => {
          if (!time) return null;
          const parts = time.split(":").map(Number);
          if (parts.length < 2 || parts.some(p => Number.isNaN(p))) return null;
          if (parts[0] < 0 || parts[0] > 23 || parts[1] < 0 || parts[1] > 59) return null;
          return parts[0] * 60 + parts[1];
        };

        const startMinutes = parseTime(data.time);
        const endMinutes = parseTime(data.end_time);
        if (startMinutes === null || endMinutes === null) return true;

        return endMinutes > startMinutes;
      },
      {
        message: "End time must be greater than start time when dates match",
        path: ["end_time"],
      }
    );

export type VisitFormValues = z.infer<typeof baseVisitSchema>;
