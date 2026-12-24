import { and, desc, eq, exists, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../db";
import { applications, employerProfiles, jobs, ratings, users, workerProfiles } from "../db/schema";
import { AppError, notAllowed } from "../errors";
import type { ratingSchema } from "../validation";
import type { Viewer } from "./auth";
import { getJob } from "./jobs";
import { statsFor } from "./workers";

export async function apply(viewer: Viewer, jobId: string, message: string) {
  if (viewer.role !== "worker") throw notAllowed();
  const job = await getJob(viewer, jobId);
  if (!job) throw new AppError("That job no longer exists.");
  if (job.status !== "open") throw new AppError("This job is closed.");
  // Demo visitors never reach real employers, and real workers don't waste time on sample listings.
  if (viewer.kind === "demo" && job.employerKind !== "sample") throw new AppError("Demo accounts can only apply to sample jobs.");
  if (viewer.kind === "real" && job.employerKind !== "real") throw new AppError("This is a sample listing, so it isn't taking applications.");
  const done = await db.insert(applications).values({ jobId, workerId: viewer.id, message }).onConflictDoNothing().returning({ id: applications.id });
  if (!done.length) throw new AppError("You have already applied to this job.");
}

export async function withdraw(viewer: Viewer, id: string) {
  const done = await db.delete(applications)
    .where(and(eq(applications.id, id), eq(applications.workerId, viewer.id), eq(applications.status, "pending"))).returning({ id: applications.id });
  if (!done.length) throw new AppError("Only applications still waiting for an answer can be withdrawn.");
}

export async function applicationFor(viewer: Viewer, jobId: string) {
  const [row] = await db.select({ id: applications.id, status: applications.status }).from(applications)
    .where(and(eq(applications.jobId, jobId), eq(applications.workerId, viewer.id)));
  return row ?? null;
}

export function myApplications(viewer: Viewer) {
  // Contact details are only selected once the employer has accepted this worker.
  const ifHired = <T,>(col: T) => sql<string | null>`case when ${applications.status} in ('accepted', 'completed') then ${col} end`;
  return db.select({
    id: applications.id, status: applications.status, reviewNote: applications.reviewNote, createdAt: applications.createdAt,
    jobId: jobs.id, title: jobs.title, area: jobs.area, pay: jobs.pay, payUnit: jobs.payUnit,
    employerName: sql<string>`coalesce(nullif(${employerProfiles.businessName}, ''), ${users.firstName})`,
    contactName: ifHired(sql`${users.firstName} || ' ' || ${users.lastName}`),
    contactEmail: ifHired(users.email),
    contactPhone: ifHired(employerProfiles.phone),
  }).from(applications).innerJoin(jobs, eq(applications.jobId, jobs.id)).innerJoin(users, eq(jobs.employerId, users.id))
    .leftJoin(employerProfiles, eq(employerProfiles.userId, users.id))
    .where(eq(applications.workerId, viewer.id)).orderBy(desc(applications.createdAt));
}

/** Everyone who applied to one job, only for the employer who posted it. */
export async function applicantsFor(viewer: Viewer, jobId: string) {
  const [job] = await db.select().from(jobs).where(and(eq(jobs.id, jobId), eq(jobs.employerId, viewer.id)));
  if (!job) return null;
  const ifHired = <T,>(col: T) => sql<string | null>`case when ${applications.status} in ('accepted', 'completed') then ${col} end`;
  const rows = await db.select({
    id: applications.id, status: applications.status, message: applications.message, reviewNote: applications.reviewNote, createdAt: applications.createdAt,
    workerId: users.id, firstName: users.firstName, lastName: users.lastName,
    headline: workerProfiles.headline, skills: workerProfiles.skills, area: workerProfiles.area, portrait: workerProfiles.portrait,
    email: ifHired(users.email), phone: ifHired(workerProfiles.phone),
    myScore: ratings.score, myFeedback: ratings.feedback,
  }).from(applications).innerJoin(users, eq(applications.workerId, users.id))
    .leftJoin(workerProfiles, eq(workerProfiles.userId, users.id)).leftJoin(ratings, eq(ratings.applicationId, applications.id))
    .where(and(eq(applications.jobId, jobId), eq(users.suspended, false)));
  const stats = await statsFor(rows.map((r) => r.workerId));
  const applicants = rows.map((r) => {
    const matched = job.skills.filter((s) => r.skills?.includes(s));
    return { ...r, matched, stats: stats.get(r.workerId) ?? null };
  });
  const order = { pending: 0, accepted: 1, completed: 2, rejected: 3 };
  applicants.sort((a, b) => order[a.status] - order[b.status] || b.matched.length - a.matched.length || +a.createdAt - +b.createdAt);
  return { job, applicants };
}

/** The ownership check is part of the UPDATE itself: there is no gap to race through. */
const onMyJob = (viewer: Viewer) => exists(
  db.select({ one: sql`1` }).from(jobs).where(and(eq(jobs.id, applications.jobId), eq(jobs.employerId, viewer.id))));

export async function decide(viewer: Viewer, id: string, status: "accepted" | "rejected", reviewNote = "") {
  if (viewer.role !== "employer") throw notAllowed();
  const done = await db.update(applications).set({ status, reviewNote })
    .where(and(eq(applications.id, id), eq(applications.status, "pending"), onMyJob(viewer))).returning({ id: applications.id });
  if (!done.length) throw new AppError("That application has already been answered, or it isn't for one of your jobs.");
}

/** Finishing a job and rating the worker happen together, once, and only for someone you actually hired. */
export async function completeAndRate(viewer: Viewer, id: string, input: z.infer<typeof ratingSchema>) {
  if (viewer.role !== "employer") throw notAllowed();
  await db.transaction(async (tx) => {
    const [app] = await tx.update(applications).set({ status: "completed" })
      .where(and(eq(applications.id, id), inArray(applications.status, ["accepted"]), onMyJob(viewer)))
      .returning({ jobId: applications.jobId, workerId: applications.workerId });
    if (!app) throw new AppError("You can only rate someone you hired, once per job.");
    const [job] = await tx.select({ title: jobs.title, name: employerProfiles.businessName }).from(jobs)
      .leftJoin(employerProfiles, eq(employerProfiles.userId, jobs.employerId)).where(eq(jobs.id, app.jobId));
    await tx.insert(ratings).values({
      ...input, applicationId: id, workerId: app.workerId, employerId: viewer.id,
      jobTitle: job.title, employerName: job.name || viewer.firstName, isDemo: viewer.kind === "demo",
    });
  });
}
