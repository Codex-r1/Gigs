import { and, count, desc, eq, gte, ilike, ne, or, sql, type SQL } from "drizzle-orm";
import type { z } from "zod";
import { PAGE_SIZE } from "../constants";
import { db } from "../db";
import { applications, bookmarks, employerProfiles, jobs, users } from "../db/schema";
import { AppError, notAllowed } from "../errors";
import type { jobSchema } from "../validation";
import type { Viewer } from "./auth";

type JobInput = z.infer<typeof jobSchema>;
export type JobFilters = { q?: string; area?: string; category?: string; minPay?: number; page?: number };

const employerName = sql<string>`coalesce(nullif(${employerProfiles.businessName}, ''), ${users.firstName})`;
const like = (s: string) => `%${s.slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;

/** Demo jobs are private to the demo account that made them. Suspended employers' jobs are hidden. */
const visibleTo = (viewer: Viewer | null): SQL => and(
  eq(users.suspended, false),
  viewer ? or(ne(users.kind, "demo"), eq(jobs.employerId, viewer.id)) : ne(users.kind, "demo"),
)!;

// Never add the employer's email or phone here. See applications.employerContact.
const publicFields = {
  id: jobs.id, title: jobs.title, description: jobs.description, category: jobs.category, area: jobs.area, pay: jobs.pay,
  payUnit: jobs.payUnit, skills: jobs.skills, status: jobs.status, createdAt: jobs.createdAt, employerId: jobs.employerId,
  employerName, employerKind: users.kind,
};
const base = () => db.select(publicFields).from(jobs).innerJoin(users, eq(jobs.employerId, users.id))
  .leftJoin(employerProfiles, eq(employerProfiles.userId, users.id));
export type JobRow = Awaited<ReturnType<typeof base>>[number];

export async function listJobs(viewer: Viewer | null, f: JobFilters = {}, size = PAGE_SIZE) {
  const page = Math.max(1, f.page ?? 1);
  const where = and(
    visibleTo(viewer), eq(jobs.status, "open"),
    f.q ? or(ilike(jobs.title, like(f.q)), ilike(jobs.description, like(f.q)), ilike(jobs.category, like(f.q)),
      sql`array_to_string(${jobs.skills}, ' ') ilike ${like(f.q)}`) : undefined,
    f.area ? ilike(jobs.area, like(f.area)) : undefined,
    f.category ? eq(jobs.category, f.category) : undefined,
    f.minPay ? gte(jobs.pay, f.minPay) : undefined,
  );
  const [rows, [{ total }]] = await Promise.all([
    base().where(where).orderBy(desc(jobs.createdAt), jobs.id).limit(size).offset((page - 1) * size),
    db.select({ total: count() }).from(jobs).innerJoin(users, eq(jobs.employerId, users.id)).where(where),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / size)) };
}

export async function getJob(viewer: Viewer | null, id: string) {
  const [job] = await base().where(and(eq(jobs.id, id), visibleTo(viewer)));
  return job ?? null;
}

const requireEmployer = (v: Viewer) => { if (v.role !== "employer") throw notAllowed(); };
const owned = (v: Viewer, id: string) => and(eq(jobs.id, id), eq(jobs.employerId, v.id));
const missing = () => new AppError("That job isn't yours, or it no longer exists.");

export async function createJob(viewer: Viewer, input: JobInput) {
  requireEmployer(viewer);
  const [job] = await db.insert(jobs).values({ ...input, employerId: viewer.id }).returning({ id: jobs.id });
  return job;
}
export async function updateJob(viewer: Viewer, id: string, input: JobInput) {
  requireEmployer(viewer);
  const done = await db.update(jobs).set(input).where(owned(viewer, id)).returning({ id: jobs.id });
  if (!done.length) throw missing();
}
export async function setJobStatus(viewer: Viewer, id: string, status: "open" | "closed") {
  requireEmployer(viewer);
  const done = await db.update(jobs).set({ status }).where(owned(viewer, id)).returning({ id: jobs.id });
  if (!done.length) throw missing();
}
export async function deleteJob(viewer: Viewer, id: string) {
  requireEmployer(viewer);
  const done = await db.delete(jobs).where(owned(viewer, id)).returning({ id: jobs.id });
  if (!done.length) throw missing();
}

export function myJobs(viewer: Viewer) {
  return db.select({
    id: jobs.id, title: jobs.title, area: jobs.area, pay: jobs.pay, payUnit: jobs.payUnit, status: jobs.status, createdAt: jobs.createdAt,
    applicants: sql<number>`count(${applications.id})::int`,
    pending: sql<number>`(count(*) filter (where ${applications.status} = 'pending'))::int`,
    hired: sql<number>`(count(*) filter (where ${applications.status} = 'accepted'))::int`,
  }).from(jobs).leftJoin(applications, eq(applications.jobId, jobs.id))
    .where(eq(jobs.employerId, viewer.id)).groupBy(jobs.id).orderBy(jobs.status, desc(jobs.createdAt));
}

export async function setBookmark(viewer: Viewer, jobId: string, saved: boolean) {
  if (viewer.role !== "worker") throw notAllowed();
  if (!saved) return void await db.delete(bookmarks).where(and(eq(bookmarks.userId, viewer.id), eq(bookmarks.jobId, jobId)));
  if (!(await getJob(viewer, jobId))) throw new AppError("That job no longer exists.");
  await db.insert(bookmarks).values({ userId: viewer.id, jobId }).onConflictDoNothing();
}
export async function isBookmarked(viewer: Viewer, jobId: string) {
  return (await db.select().from(bookmarks).where(and(eq(bookmarks.userId, viewer.id), eq(bookmarks.jobId, jobId)))).length > 0;
}
export const savedJobs = (viewer: Viewer) =>
  base().innerJoin(bookmarks, and(eq(bookmarks.jobId, jobs.id), eq(bookmarks.userId, viewer.id)))
    .where(visibleTo(viewer)).orderBy(desc(bookmarks.createdAt));
