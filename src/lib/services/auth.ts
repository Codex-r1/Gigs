import { createHash, randomBytes, randomUUID } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "../db";
import { employerProfiles, rateLimits, sessions, users, workerProfiles } from "../db/schema";
import { AppError } from "../errors";
import type { loginSchema, passwordSchema, registerSchema } from "../validation";

export type Viewer = Pick<typeof users.$inferSelect, "id" | "role" | "kind" | "firstName" | "lastName" | "email">;

const COST = process.env.NODE_ENV === "test" ? 4 : 12;
export const SESSION_DAYS = 14;
const DEMO_HOURS = 24;
// Compared against when an email is unknown, so response time does not reveal who has an account.
const DUMMY_HASH = "$2b$12$zqeX93IwCQs.Qp//zrJCm.RQNlCPXOwubeyZnkU9XbPHlLpHxARa6";

/** Only the hash is stored: a leaked database does not hand out working sessions. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string, demo = false) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + (demo ? DEMO_HOURS / 24 : SESSION_DAYS) * 86_400_000);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function viewerFromToken(token: string | undefined): Promise<Viewer | null> {
  if (!token) return null;
  const [row] = await db.select({
    id: users.id, role: users.role, kind: users.kind, firstName: users.firstName, lastName: users.lastName, email: users.email,
  }).from(sessions).innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date()), eq(users.suspended, false)));
  return row ?? null;
}

export const endSession = (token: string) => db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));

/** Counted in the database, because serverless instances do not share memory. */
export async function rateLimit(key: string, max: number, minutes: number) {
  const reset = new Date(Date.now() + minutes * 60_000).toISOString();
  const [row] = await db.insert(rateLimits).values({ key, count: 1, resetAt: new Date(reset) })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then ${reset}::timestamptz else ${rateLimits.resetAt} end`,
      },
    }).returning({ count: rateLimits.count });
  if (row.count > max) throw new AppError("Too many attempts. Wait a while, then try again.");
}

export async function register(input: z.infer<typeof registerSchema>) {
  const passwordHash = await hash(input.password, COST);
  return db.transaction(async (tx) => {
    const [user] = await tx.insert(users).values({
      firstName: input.firstName, lastName: input.lastName, email: input.email, role: input.role, passwordHash,
    }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!user) throw new AppError("That email already has an account. Log in instead.");
    await tx.insert(input.role === "worker" ? workerProfiles : employerProfiles).values({ userId: user.id });
    return user;
  });
}

export async function login(input: z.infer<typeof loginSchema>) {
  const [user] = await db.select().from(users).where(eq(users.email, input.email));
  const ok = await compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.passwordHash || !ok) throw new AppError("That email and password don't match.");
  if (user.suspended) throw new AppError("This account is suspended.");
  return { id: user.id };
}

export async function changePassword(viewer: Viewer, input: z.infer<typeof passwordSchema>) {
  await checkPassword(viewer, input.currentPassword);
  const passwordHash = await hash(input.newPassword, COST);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, viewer.id));
    // Sign out everywhere, so a stolen session dies with the old password.
    await tx.delete(sessions).where(eq(sessions.userId, viewer.id));
  });
}

export async function deleteAccount(viewer: Viewer, password: string) {
  await checkPassword(viewer, password);
  if (viewer.role === "admin") throw new AppError("Admin accounts can't be deleted here.");
  await db.delete(users).where(and(eq(users.id, viewer.id), ne(users.role, "admin")));
}

async function checkPassword(viewer: Viewer, password: string) {
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, viewer.id));
  if (!user?.passwordHash) throw new AppError("Demo accounts don't have a password.");
  if (!(await compare(password, user.passwordHash))) throw new AppError("Your current password is not right.");
}

export async function cleanUp() {
  const now = new Date();
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, now));
  const cutoff = new Date(now.getTime() - DEMO_HOURS * 3_600_000);
  await db.execute(sql`delete from ratings where is_demo and created_at < ${cutoff.toISOString()}::timestamptz`);
  await db.delete(users).where(and(eq(users.kind, "demo"), lt(users.createdAt, cutoff)));
  // Keep sample listings looking recent, however long the site has been up.
  await db.execute(sql`
    update jobs set created_at = jobs.created_at + (now() - newest.at) from users,
      (select max(j.created_at) as at from jobs j join users u on u.id = j.employer_id where u.kind = 'sample') newest
    where users.id = jobs.employer_id and users.kind = 'sample' and newest.at < now() - interval '3 days'`);
}

export const demoEmail = () => `demo-${randomUUID()}@demo.invalid`;
