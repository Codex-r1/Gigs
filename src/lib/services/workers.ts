import { and, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../db";
import { applications, employerProfiles, jobs, ratings, users, workerProfiles } from "../db/schema";
import { AppError, notAllowed } from "../errors";
import type { employerProfileSchema, workerProfileSchema } from "../validation";
import type { Viewer } from "./auth";

export type WorkerStats = { score: number; jobsDone: number; recommended: number };

export async function statsFor(ids: string[]) {
  if (!ids.length) return new Map<string, WorkerStats>();
  const rows = await db.select({
    workerId: ratings.workerId,
    score: sql<number>`avg(${ratings.score})::float`,
    jobsDone: sql<number>`count(*)::int`,
    recommended: sql<number>`(count(*) filter (where ${ratings.recommended}))::int`,
  }).from(ratings).where(and(inArray(ratings.workerId, ids), eq(ratings.isDemo, false))).groupBy(ratings.workerId);
  return new Map(rows.map(({ workerId, ...s }) => [workerId, s]));
}

// No surname, email or phone in anything public: only the initial.
const card = {
  id: users.id, firstName: users.firstName, initial: sql<string>`left(${users.lastName}, 1)`,
  kind: users.kind, headline: workerProfiles.headline, bio: workerProfiles.bio, skills: workerProfiles.skills,
  area: workerProfiles.area, portrait: workerProfiles.portrait,
};

export async function listWorkers(q = "") {
  const like = `%${q.slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db.select(card).from(users).innerJoin(workerProfiles, eq(workerProfiles.userId, users.id)).where(and(
    eq(workerProfiles.listed, true), eq(users.suspended, false), eq(users.role, "worker"), ne(users.kind, "demo"),
    q ? or(ilike(workerProfiles.headline, like), ilike(workerProfiles.area, like), sql`array_to_string(${workerProfiles.skills}, ' ') ilike ${like}`) : undefined,
  )).orderBy(users.createdAt, users.id).limit(60);
  const stats = await statsFor(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, stats: stats.get(r.id) ?? null }))
    .sort((a, b) => (b.stats?.jobsDone ?? 0) - (a.stats?.jobsDone ?? 0));
}

/** Visible if the worker is listed, is the viewer, or applied to one of the viewer's jobs. */
export async function getWorker(viewer: Viewer | null, id: string) {
  const [row] = await db.select({ ...card, listed: workerProfiles.listed }).from(users)
    .innerJoin(workerProfiles, eq(workerProfiles.userId, users.id))
    .where(and(eq(users.id, id), eq(users.role, "worker"), eq(users.suspended, false)));
  if (!row) return null;
  let allowed = (row.listed && row.kind !== "demo") || viewer?.id === id || viewer?.role === "admin";
  if (!allowed && viewer?.role === "employer") {
    allowed = (await db.select({ id: applications.id }).from(applications).innerJoin(jobs, eq(jobs.id, applications.jobId))
      .where(and(eq(applications.workerId, id), eq(jobs.employerId, viewer.id))).limit(1)).length > 0;
  }
  if (!allowed) return null;
  const [stats, reviews] = await Promise.all([statsFor([id]), reviewsFor(id)]);
  return { ...row, stats: stats.get(id) ?? null, reviews };
}

export const reviewsFor = (id: string) => db.select({
  id: ratings.id, score: ratings.score, recommended: ratings.recommended, feedback: ratings.feedback,
  jobTitle: ratings.jobTitle, employerName: ratings.employerName, createdAt: ratings.createdAt,
}).from(ratings).where(and(eq(ratings.workerId, id), eq(ratings.isDemo, false))).orderBy(desc(ratings.createdAt)).limit(50);

export async function myWorkerProfile(viewer: Viewer) {
  return (await db.select().from(workerProfiles).where(eq(workerProfiles.userId, viewer.id)))[0] ?? null;
}
export async function myEmployerProfile(viewer: Viewer) {
  return (await db.select().from(employerProfiles).where(eq(employerProfiles.userId, viewer.id)))[0] ?? null;
}

export async function updateWorkerProfile(viewer: Viewer, { firstName, lastName, ...profile }: z.infer<typeof workerProfileSchema>) {
  if (viewer.role !== "worker") throw notAllowed();
  if (profile.listed && !(profile.headline && profile.area && profile.skills.length))
    throw new AppError("Add what you do, your area and at least one skill before appearing in the directory.");
  await db.transaction(async (tx) => {
    await tx.update(users).set({ firstName, lastName }).where(eq(users.id, viewer.id));
    await tx.insert(workerProfiles).values({ userId: viewer.id, ...profile }).onConflictDoUpdate({ target: workerProfiles.userId, set: profile });
  });
}
export async function updateEmployerProfile(viewer: Viewer, { firstName, lastName, ...profile }: z.infer<typeof employerProfileSchema>) {
  if (viewer.role !== "employer") throw notAllowed();
  await db.transaction(async (tx) => {
    await tx.update(users).set({ firstName, lastName }).where(eq(users.id, viewer.id));
    await tx.insert(employerProfiles).values({ userId: viewer.id, ...profile }).onConflictDoUpdate({ target: employerProfiles.userId, set: profile });
  });
}
