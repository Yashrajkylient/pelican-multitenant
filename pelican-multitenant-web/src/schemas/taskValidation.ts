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

const baseTaskSchema = z.object({
  template_id: z.string().trim().optional(),
  title: z
    .string()
    .trim()
    .min(1, { message: "Task title is required" })
    .max(100, { message: "Title must be 100 characters or less" }),
  description: z.string().trim().optional(),
  assignees: z.array(z.number()).optional(),
  customer_id: z.string().trim().optional(),
  project_id: z.string().trim().optional(),
  start_date: dateField("Start date is required"),
  start_time: z.string().min(1, { message: "Start time is required" }),
  due_date: optionalDateField,
  due_time: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  milestone_id: z.string().trim().optional(),
  visit_id: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  attachments: z
    .array(z.union([z.custom<File>(), z.object({ file_name: z.string(), file_url: z.string() })]))
    .max(10, { message: "You can upload up to 10 files only" })
    .optional(),
  save_as_template: z.boolean().optional(),
});

export type TaskFormSchemaOptions = OriginalStartDateOptions;

export const taskFormSchema = (context?: "task" | "project", options?: TaskFormSchemaOptions) => {
  const schema =
    context === "task"
      ? baseTaskSchema.extend({
          customer_id: z.string().trim().min(1, { message: "Customer is required" }),
          project_id: z.string().trim().min(1, { message: "Project is required" }),
        })
      : baseTaskSchema;

  return refineStartDateNotInPast(schema, options)
    .refine(
      data => {
        if (!data.due_date) return true;
        const startDate = new Date(data.start_date + "T00:00:00Z");
        const endDate = new Date(data.due_date + "T00:00:00Z");
        return endDate >= startDate;
      },
      {
        message: "End date must be greater than or equal to start date",
        path: ["due_date"],
      }
    )
    .refine(
      data => {
        if (!data.due_date || !data.due_time) return true;
        if (data.due_date !== data.start_date) return true;

        const parseTime = (timeStr: string): number | null => {
          if (!timeStr || typeof timeStr !== "string") return null;
          const parts = timeStr.split(":").map(Number);
          if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
          if (parts[0] < 0 || parts[0] > 23 || parts[1] < 0 || parts[1] > 59) return null;
          return parts[0] * 60 + parts[1] + (parts[2] || 0) / 60;
        };

        const startMinutes = parseTime(data.start_time);
        const endMinutes = parseTime(data.due_time);

        if (startMinutes === null || endMinutes === null) return true;

        return endMinutes > startMinutes;
      },
      {
        message: "End time must be greater than start time",
        path: ["due_time"],
      }
    );
};

export type TaskFormValues = z.infer<typeof baseTaskSchema>;
