import { z } from "zod";
import { CATEGORIES, PAY_UNITS } from "./constants";

const line = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}`).max(max, `Keep this under ${max} characters`);
const optional = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`).default("");
const longText = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `Write at least ${min} characters ${label}`).max(max, `Keep this under ${max} characters`);

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address"));
// bcrypt only reads the first 72 bytes, so anything longer would give a false sense of security.
const password = z.string().min(10, "Use at least 10 characters")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Use 72 characters or fewer");
const phone = z.string().trim().regex(/^(\+?[0-9][0-9 ]{7,16})?$/, "Enter a phone number like 0712 345 678").default("");
const skills = z.string().max(400, "That is too many skills").default("").transform((s) =>
  [...new Set(s.split(",").map((x) => x.trim().toLowerCase().replace(/\s+/g, " ")).filter(Boolean))])
  .refine((a) => a.length <= 12, "List up to 12 skills")
  .refine((a) => a.every((x) => x.length <= 40), "Keep each skill under 40 characters");
const checkbox = z.preprocess((v) => v === "on" || v === true, z.boolean());

export const registerSchema = z.object({
  firstName: line("your first name", 50), lastName: line("your last name", 50), email: emailSchema, password,
  // Admin is deliberately not an option here.
  role: z.enum(["worker", "employer"], "Choose how you will use Jijenge"),
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password").max(200) });
export const jobSchema = z.object({
  title: line("a job title", 90),
  description: longText("about the work", 30, 3000),
  category: z.enum(CATEGORIES, "Choose a category"),
  area: line("where the work is", 80),
  pay: z.coerce.number("Enter the pay in KES").int("Use a whole number").min(1, "Enter the pay in KES").max(10_000_000, "That looks too high"),
  payUnit: z.enum(PAY_UNITS, "Choose how the pay is counted"),
  skills,
});
export const applySchema = z.object({ message: longText("about why you suit this job", 30, 1500) });
export const rejectSchema = z.object({ reviewNote: longText("so they know why", 5, 500) });
export const ratingSchema = z.object({
  score: z.coerce.number("Choose a score").int().min(1, "Choose a score").max(5),
  recommended: z.enum(["yes", "no"], "Choose yes or no").transform((v) => v === "yes"),
  feedback: longText("about how it went", 10, 1000),
});
export const workerProfileSchema = z.object({
  firstName: line("your first name", 50), lastName: line("your last name", 50),
  headline: optional(80), bio: optional(1000), area: optional(80), phone, skills, listed: checkbox,
});
export const employerProfileSchema = z.object({
  firstName: line("your first name", 50), lastName: line("your last name", 50),
  businessName: optional(80), about: optional(1000), area: optional(80), phone,
});
export const passwordSchema = z.object({ currentPassword: z.string().min(1, "Enter your current password").max(200), newPassword: password });
export const uuid = z.uuid();
