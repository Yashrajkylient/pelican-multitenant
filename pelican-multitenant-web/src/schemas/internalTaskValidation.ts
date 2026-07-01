import { z } from "zod";
import {
  isValidDateKey,
  refineStartDateNotInPast,
  type OriginalStartDateOptions,
} from "@/lib/formDateValidation";

const dateField = (message: string) =>
  z.string().min(1, { message }).refine(isValidDateKey, { message: "Invalid date format" });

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

const baseInternalTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: "Task title is required" })
    .max(100, { message: "Title must be 100 characters or less" }),
  category_id: z.string().trim().optional(),
  description: z
    .string()
    .trim()
    .max(250, { message: "Description must be 250 characters or less" })
    .optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z.string().optional(),
  assignees: z.array(z.number()).min(1, { message: "At least one assignee is required" }),
  start_date: dateField("Start date is required"),
  start_time: z.string().min(1, { message: "Start time is required" }),
  end_date: optionalDateField,
  end_time: z.string().optional(),
  estimated_duration: z.string().trim().optional(),
});

export type InternalTaskFormSchemaOptions = OriginalStartDateOptions;

export const internalTaskFormSchema = (options?: InternalTaskFormSchemaOptions) =>
  refineStartDateNotInPast(baseInternalTaskSchema, options)
    .refine(
      data => {
        if (!data.end_date) return true;
        const startDate = new Date(data.start_date + "T00:00:00Z");
        const endDate = new Date(data.end_date + "T00:00:00Z");
        return endDate >= startDate;
      },
      {
        message: "End date must be greater than or equal to start date",
        path: ["end_date"],
      }
    )
    .refine(
      data => {
        if (!data.end_date || !data.end_time) return true;
        if (data.end_date !== data.start_date) return true;

        const parseTime = (timeStr: string): number | null => {
          if (!timeStr || typeof timeStr !== "string") return null;
          const parts = timeStr.split(":").map(Number);
          if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
          if (parts[0] < 0 || parts[0] > 23 || parts[1] < 0 || parts[1] > 59) return null;
          return parts[0] * 60 + parts[1] + (parts[2] || 0) / 60;
        };

        const startMinutes = parseTime(data.start_time);
        const endMinutes = parseTime(data.end_time);

        if (startMinutes === null || endMinutes === null) return true;

        return endMinutes > startMinutes;
      },
      {
        message: "End time must be greater than start time",
        path: ["end_time"],
      }
    );

export type InternalTaskFormValues = z.infer<typeof baseInternalTaskSchema>;
