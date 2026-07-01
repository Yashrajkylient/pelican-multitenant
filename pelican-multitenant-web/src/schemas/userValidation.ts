import { z } from "zod";

export const userFormSchema = z.object({
  name: z
    .string()
    .min(1, "Full Name is required") // Message added
    .regex(/^[a-zA-Z\s]+$/, "Name must contain only letters and spaces"),
  email: z
    .string()
    .min(1, "Email is required") // Message added
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email"),
  alternate_email: z
    .string()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email")
    .or(z.literal("")),

  phone_number: z
    .string({ required_error: "Primary phone must be a string" })
    .min(1, "Phone number is required")
    .regex(/^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/, "Phone must be a valid phone number"),

  alternate_phone: z
    .string({ required_error: " Phone number must be a string" })
    .regex(/^(?:\+44\s?(?:7\d{9}|[123]\d{8,9})|07\d{9}|0(?:1\d{8,9}|2\d{8,9}|3\d{8,9}))$/, "Phone must be a valid")
    .or(z.literal("")),

  role: z.string().min(1, "Please select user role"),
  gender: z.string().min(1, "Gender is required"),
  date_of_birth: z.string().min(1, "DOB is required"),

  address: z
    .string()
    .min(1, { message: "Address line 1 is required" })
    .max(500, { message: "Address line 1 must be 500 characters or fewer" }),

  city: z.string().min(1, { message: "City is required" }),
  state: z.string().min(1, { message: "County is required" }),
  postal_code: z
    .string()
    .min(1, "Postal code is required")
    .refine(
      (val) =>
        /^([Gg][Ii][Rr] 0[Aa]{2})|((([A-Za-z][0-9]{1,2})|(([A-Za-z][A-Ha-hJ-Yj-y][0-9]{1,2})|(([A-Za-z][0-9][A-Za-z])|([A-Za-z][A-Ha-hJ-Yj-y][0-9]?[A-Za-z]?))))\s?[0-9][A-Za-z]{2})$/.test(
          val
        ),
      { message: "Enter a valid postal code" }
    ),
  country: z.string().min(1, { message: "Country is required" }),
  profile_picture_url: z.string().optional(),
});

export type UserFormValues = z.infer<typeof userFormSchema>;
