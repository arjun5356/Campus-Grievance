import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => (value ? value : null));

/**
 * A select that is optional sends "" when no option is chosen, which is not a
 * UUID. Treat it as "no value" so an administrator account, for example, can be
 * saved without the department field that only appears for staff.
 */
const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.uuid().nullable(),
);

export const ticketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Use at least 5 characters.")
    .max(150, "Keep the title under 150 characters."),
  description: z
    .string()
    .trim()
    .min(15, "Describe the problem in at least 15 characters.")
    .max(5000, "Keep the description under 5000 characters."),
  category_id: z.uuid("Select a category."),
  location_id: z.uuid("Select a campus location."),
  location_detail: optionalText,
  priority: z.enum(["low", "medium", "high", "urgent"]),
});

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a comment.")
    .max(5000, "Keep the comment under 5000 characters."),
  is_internal: z.boolean(),
});

export const resolutionSchema = z.object({
  resolution_note: z
    .string()
    .trim()
    .min(10, "Describe the resolution in at least 10 characters.")
    .max(2000, "Keep the resolution under 2000 characters."),
});

export const measurementSchema = z.object({
  location_id: z.uuid("Select a campus location."),
  location_detail: optionalText,
  connection_type: z.enum(["wifi", "ethernet", "mobile"]),
  issue_type: z.enum([
    "slow",
    "intermittent",
    "no_connection",
    "high_latency",
    "other",
  ]),
  download_mbps: z.coerce
    .number()
    .min(0, "Enter 0 or higher.")
    .max(10000, "Enter a realistic value."),
  upload_mbps: z.coerce
    .number()
    .min(0, "Enter 0 or higher.")
    .max(10000, "Enter a realistic value."),
  latency_ms: z.coerce
    .number()
    .min(0, "Enter 0 or higher.")
    .max(60000, "Enter a realistic value."),
  packet_loss_pct: z.coerce
    .number()
    .min(0, "Enter between 0 and 100.")
    .max(100, "Enter between 0 and 100."),
  description: z
    .string()
    .trim()
    .min(10, "Describe the issue in at least 10 characters.")
    .max(2000, "Keep the description under 2000 characters."),
});

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Keep the name under 80 characters."),
  roll_number: z
    .string()
    .trim()
    .max(30, "Keep the roll number under 30 characters.")
    .optional()
    .transform((value) => (value ? value : null)),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Keep the name under 80 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters."),
    confirm_password: z.string().min(1, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

export const adminUserSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter the account holder's name.")
    .max(80, "Keep the name under 80 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  role: z.enum(["staff", "admin"]),
  department_id: optionalUuid,
});

export const adminUserUpdateSchema = z.object({
  profile_id: z.uuid(),
  role: z.enum(["student", "staff", "admin"]),
  department_id: optionalUuid,
  is_active: z.boolean(),
});

export const departmentSchema = z.object({
  id: z.uuid().optional(),
  code: z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(8, "Keep the code under 8 characters.")
    .regex(/^[A-Za-z]+$/, "Use letters only."),
  name: z
    .string()
    .trim()
    .min(3, "Use at least 3 characters.")
    .max(80, "Keep the name under 80 characters."),
  description: optionalText,
  is_active: z.boolean(),
});

export const categorySchema = z.object({
  id: z.uuid(),
  default_department_id: optionalUuid,
  is_active: z.boolean(),
});

export type TicketInput = z.infer<typeof ticketSchema>;
export type MeasurementInput = z.infer<typeof measurementSchema>;
