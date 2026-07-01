import { z } from "zod";
import { getPasswordRules } from "@/lib/passwordValidation";

export const companySettingsSchema = z.object({
  companyName: z
    .string()
    .min(2, "Enter a company name")
    .regex(/^[A-Za-z0-9]+(?:[ .&-][A-Za-z0-9]+)*$/, "Invalid company name"),
  vatNumber: z
    .string()
    .optional()
    .refine(val => !val || /^[A-Z]{2}\d{9}(\d{3})?$/.test(val), {
      message: "Enter a valid VAT number (e.g. GB123456789)",
    }),
  tradeCategory: z.string().optional(),
  tenantName: z.string().min(1, "Tenant Admin Name is required"),
  emailAddress: z
    .string()
    .optional()
    .refine(val => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Enter a valid email address",
    }),
  phoneNumber: z
    .string()
    .optional()
    .refine(
      val =>
        !val ||
        /^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/.test(val),
      {
        message: "Phone must be a valid UK phone number",
      }
    ),
  defaultTaxRate: z
    .string()
    .optional()
    .refine(
      val => {
        if (!val || val.trim() === "") return true;
        // Remove % sign if present and trim whitespace
        const cleaned = val.replace(/%/g, "").trim();
        // If empty after removing % and trimming, it's invalid
        if (cleaned === "") return false;
        // Check if it's a valid number format (allows integers and decimals)
        if (!/^\d+(\.\d+)?$/.test(cleaned)) {
          return false;
        }
        const num = parseFloat(cleaned);
        // Check if it's a valid number
        if (isNaN(num)) {
          return false;
        }
        // Check range (0 to 100 inclusive)
        if (num < 0 || num > 100) {
          return false;
        }
        // Check decimal places (max 2)
        const decimalParts = cleaned.split(".");
        if (decimalParts.length > 1 && decimalParts[1].length > 2) {
          return false;
        }
        return true;
      },
      {
        message: "Default tax rate must be 0–100% with up to 2 decimal places",
      }
    ),
  dateFormat: z.string().optional(),
  currencySymbol: z.string().optional(),
  registeredAddress: z.string().optional(),
  postalCode: z.string().optional(),
  logoUrl: z.string().optional(),
  feedbackUrl: z.string().optional(),
  termsAndConditions: z.string().optional(),
});

const isPasswordComplexityValid = (password: string) =>
  Object.values(getPasswordRules(password)).every(Boolean);

export const profileSettingsSchema = z
  .object({
    name: z.string().min(2, "Enter your name"),
    email: z.string().email(),
    currentPassword: z.string().optional(),
    newPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const { currentPassword, newPassword, confirmPassword } = data;
    const hasAnyPassword = Boolean(newPassword || confirmPassword);

    if (!hasAnyPassword) {
      return;
    }

    if (!currentPassword || currentPassword.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentPassword"],
        message: "Enter your current password",
      });
    }

    if (!newPassword || !isPasswordComplexityValid(newPassword)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message:
          "New password must be at least 8 characters and include uppercase, lowercase, number, and special character",
      });
    }

    if (!confirmPassword || confirmPassword.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Confirm your new password",
      });
    }

    if (newPassword && currentPassword && newPassword === currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "New password must be different from current password",
      });
    }

    if (newPassword && confirmPassword && newPassword !== confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }
  });

export type ProfileSettingsFormValues = z.infer<typeof profileSettingsSchema>;
