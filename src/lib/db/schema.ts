import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgEnum, pgTable, primaryKey, smallint, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["worker", "employer", "admin"]);
/** real: signed up. sample: seeded, nobody can log in. demo: temporary account from a "Try as" button. */
export const kindEnum = pgEnum("account_kind", ["real", "sample", "demo"]);
export const jobStatusEnum = pgEnum("job_status", ["open", "closed"]);
export const applicationStatusEnum = pgEnum("application_status", ["pending", "accepted", "rejected", "completed"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  role: roleEnum("role").notNull(),
  kind: kindEnum("kind").notNull().default("real"),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [check("email_lowercase", sql`${t.email} = lower(${t.email})`)]);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("sessions_user").on(t.userId)]);

export const workerProfiles = pgTable("worker_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  headline: text("headline").notNull().default(""),
  bio: text("bio").notNull().default(""),
  skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
  area: text("area").notNull().default(""),
  phone: text("phone").notNull().default(""),
  portrait: text("portrait"),
  /** Workers choose whether to appear in the public directory. */
  listed: boolean("listed").notNull().default(false),
});

export const employerProfiles = pgTable("employer_profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  businessName: text("business_name").notNull().default(""),
  about: text("about").notNull().default(""),
  area: text("area").notNull().default(""),
  phone: text("phone").notNull().default(""),
});

export const jobs = pgTable("jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  employerId: uuid("employer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  area: text("area").notNull(),
  pay: integer("pay").notNull(),
  payUnit: text("pay_unit").notNull(),
  skills: text("skills").array().notNull().default(sql`'{}'::text[]`),
  status: jobStatusEnum("status").notNull().default("open"),
  createdAt: createdAt(),
}, (t) => [index("jobs_employer").on(t.employerId), index("jobs_status_created").on(t.status, t.createdAt), check("pay_positive", sql`${t.pay} > 0`)]);

export const applications = pgTable("applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  workerId: uuid("worker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  status: applicationStatusEnum("status").notNull().default("pending"),
  reviewNote: text("review_note").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [unique("one_application_per_job").on(t.jobId, t.workerId), index("applications_worker").on(t.workerId)]);

/** Ratings outlive the job and employer they came from, so nobody can erase a worker's record by deleting a job. */
export const ratings = pgTable("ratings", {
  id: uuid("id").primaryKey().defaultRandom(),
  applicationId: uuid("application_id").unique().references(() => applications.id, { onDelete: "set null" }),
  workerId: uuid("worker_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  employerId: uuid("employer_id").references(() => users.id, { onDelete: "set null" }),
  jobTitle: text("job_title").notNull(),
  employerName: text("employer_name").notNull(),
  score: smallint("score").notNull(),
  recommended: boolean("recommended").notNull(),
  feedback: text("feedback").notNull(),
  /** Left by a demo employer: never counted in public scores. */
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("ratings_worker").on(t.workerId), check("score_range", sql`${t.score} between 1 and 5`)]);

export const bookmarks = pgTable("bookmarks", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  jobId: uuid("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.userId, t.jobId] })]);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
