import { and, count, desc, eq, ilike, ne, or } from "drizzle-orm";
import { db } from "../db";
import { applications, jobs, sessions, users } from "../db/schema";
import { AppError, notAllowed } from "../errors";
import type { Viewer } from "./auth";

const requireAdmin = (v: Viewer) => { if (v.role !== "admin") throw notAllowed(); };

export async function overview(viewer: Viewer, q = "") {
  requireAdmin(viewer);
  const like = `%${q.slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;
  const [[u], [j], [a], people, listings] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.kind, "real")),
    db.select({ n: count() }).from(jobs).innerJoin(users, eq(users.id, jobs.employerId)).where(and(eq(jobs.status, "open"), eq(users.kind, "real"))),
    db.select({ n: count() }).from(applications).innerJoin(users, eq(users.id, applications.workerId)).where(eq(users.kind, "real")),
    db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName, email: users.email, role: users.role, kind: users.kind, suspended: users.suspended })
      .from(users).where(and(ne(users.kind, "demo"), q ? or(ilike(users.email, like), ilike(users.firstName, like), ilike(users.lastName, like)) : undefined))
      .orderBy(desc(users.createdAt), users.id).limit(100),
    db.select({ id: jobs.id, title: jobs.title, area: jobs.area, status: jobs.status, createdAt: jobs.createdAt, kind: users.kind })
      .from(jobs).innerJoin(users, eq(users.id, jobs.employerId)).where(ne(users.kind, "demo")).orderBy(desc(jobs.createdAt), jobs.id).limit(100),
  ]);
  return { users: u.n, jobs: j.n, applications: a.n, people, listings };
}

export async function setSuspended(viewer: Viewer, id: string, suspended: boolean) {
  requireAdmin(viewer);
  await db.transaction(async (tx) => {
    const done = await tx.update(users).set({ suspended }).where(and(eq(users.id, id), ne(users.role, "admin"))).returning({ id: users.id });
    if (!done.length) throw new AppError("That account can't be changed.");
    if (suspended) await tx.delete(sessions).where(eq(sessions.userId, id));
  });
}
export async function removeUser(viewer: Viewer, id: string) {
  requireAdmin(viewer);
  const done = await db.delete(users).where(and(eq(users.id, id), ne(users.role, "admin"))).returning({ id: users.id });
  if (!done.length) throw new AppError("That account can't be deleted.");
}
export async function removeJob(viewer: Viewer, id: string) {
  requireAdmin(viewer);
  await db.delete(jobs).where(eq(jobs.id, id));
}
