import { z } from "zod";

const dateField = z
  .string()
  .min(1, { message: "Target date is required" })
  .refine((val) => {
    if (!val) return true;
    const match = /^\d{4}-\d{2}-\d{2}$/.exec(val);
    if (!match) return false;

    const d = new Date(val + "T00:00:00Z");
    if (isNaN(d.getTime())) return false;

    const year = d.getFullYear();
    if (year < 1900 || year > 2100) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (d < today) return false;

    return true;
  }, { message: "Invalid or past date" });

export const milestoneFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: "Milestone title is required" })
    .max(100, { message: "Milestone title must not exceed 100 characters" }),

  description: z
    .string()
    .trim()
    .optional(),

  target_date: dateField,

  status: z.enum(["pending", "completed", "cancelled"], {
    required_error: "Status is required",
  }),

  visit_id: z
    .number()
    .optional()
    .nullable(),

  task_ids: z
    .array(z.number())
    .optional(),
});

// Types
export type MilestoneFormValues = z.infer<typeof milestoneFormSchema>;
