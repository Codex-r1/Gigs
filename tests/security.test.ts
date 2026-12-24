import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb, db } from "@/lib/db";
import { applications, jobs, ratings, sessions, users } from "@/lib/db/schema";
import * as admin from "@/lib/services/admin";
import * as apps from "@/lib/services/applications";
import * as auth from "@/lib/services/auth";
import { seedSamples, startDemo } from "@/lib/services/demo";
import * as jobsService from "@/lib/services/jobs";
import * as workers from "@/lib/services/workers";
import { safeNext } from "@/lib/safe-next";
import { jobSchema, registerSchema } from "@/lib/validation";

const PASSWORD = "correct horse battery";
const MESSAGE = "I have done this kind of work for several years.";
let n = 0;

async function person(role: "worker" | "employer") {
  const input = registerSchema.parse({ firstName: "Test", lastName: "Person", email: `T${++n}@Example.com`, password: PASSWORD, role });
  const { id } = await auth.register(input);
  return viewer(id);
}
async function viewer(id: string): Promise<auth.Viewer> {
  const { token } = await auth.createSession(id);
  return (await auth.viewerFromToken(token))!;
}
async function makeAdmin() {
  const v = await person("worker");
  await db.update(users).set({ role: "admin" }).where(eq(users.id, v.id));
  return viewer(v.id);
}
const jobInput = jobSchema.parse({ title: "Paint a gate", description: "Sand and repaint one metal gate, about half a day.", category: "Repairs", area: "Ruaka", pay: "1500", payUnit: "job", skills: "Painting, painting , sanding" });
async function hiringSetup() {
  const [boss, worker] = [await person("employer"), await person("worker")];
  const job = await jobsService.createJob(boss, jobInput);
  await apps.apply(worker, job.id, MESSAGE);
  const app = (await apps.applicationFor(worker, job.id))!;
  return { boss, worker, job, app };
}

beforeEach(() => db.execute(sql`truncate users, rate_limits cascade`));
afterAll(closeDb);

describe("accounts", () => {
  it("refuses to register an admin", () => {
    const r = registerSchema.safeParse({ firstName: "A", lastName: "B", email: "a@b.co", password: PASSWORD, role: "admin" });
    expect(r.success).toBe(false);
  });
  it("treats emails as case-insensitive and refuses duplicates", async () => {
    await person("worker");
    const { email } = (await db.select().from(users))[0];
    expect(email).toBe(email.toLowerCase());
    await expect(auth.register(registerSchema.parse({ firstName: "A", lastName: "B", email: email.toUpperCase(), password: PASSWORD, role: "worker" }))).rejects.toThrow("already has an account");
  });
  it("gives the same error for a wrong password and an unknown email", async () => {
    const v = await person("worker");
    const a = await auth.login({ email: v.email, password: "nope" }).catch((e) => e.message);
    const b = await auth.login({ email: "nobody@example.com", password: "nope" }).catch((e) => e.message);
    expect(a).toBe(b);
    expect(await auth.login({ email: v.email, password: PASSWORD })).toEqual({ id: v.id });
  });
  it("stores only a hash of the session token, and logging out ends it", async () => {
    const v = await person("worker");
    const { token } = await auth.createSession(v.id);
    const stored = await db.select().from(sessions);
    expect(stored.some((s) => s.tokenHash === token)).toBe(false);
    await auth.endSession(token);
    expect(await auth.viewerFromToken(token)).toBeNull();
  });
  it("ignores expired and invented sessions", async () => {
    const v = await person("worker");
    const { token } = await auth.createSession(v.id);
    await db.update(sessions).set({ expiresAt: new Date(0) });
    expect(await auth.viewerFromToken(token)).toBeNull();
    expect(await auth.viewerFromToken("made-up")).toBeNull();
  });
  it("signs out every session when the password changes", async () => {
    const v = await person("worker");
    const { token } = await auth.createSession(v.id);
    await expect(auth.changePassword(v, { currentPassword: "wrong", newPassword: PASSWORD })).rejects.toThrow();
    await auth.changePassword(v, { currentPassword: PASSWORD, newPassword: "another long password" });
    expect(await auth.viewerFromToken(token)).toBeNull();
  });
  it("limits repeated attempts", async () => {
    for (let i = 0; i < 3; i++) await auth.rateLimit("k", 3, 5);
    await expect(auth.rateLimit("k", 3, 5)).rejects.toThrow("Too many attempts");
  });
  it("needs the password to delete an account", async () => {
    const v = await person("worker");
    await expect(auth.deleteAccount(v, "wrong")).rejects.toThrow();
    await auth.deleteAccount(v, PASSWORD);
    expect(await db.select().from(users)).toHaveLength(0);
  });
  it("only redirects within the site after login", () => {
    expect(safeNext("/jobs/1?x=2")).toBe("/jobs/1?x=2");
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/..//evil.test", "/.//evil.test", "javascript:alert(1)", undefined]) expect(safeNext(bad)).toBe("/dashboard");
  });
});

describe("jobs", () => {
  it("only employers can post, and only the owner can change a job", async () => {
    const [a, b, w] = [await person("employer"), await person("employer"), await person("worker")];
    await expect(jobsService.createJob(w, jobInput)).rejects.toThrow();
    const job = await jobsService.createJob(a, jobInput);
    await expect(jobsService.updateJob(b, job.id, jobInput)).rejects.toThrow("isn't yours");
    await expect(jobsService.setJobStatus(b, job.id, "closed")).rejects.toThrow("isn't yours");
    await expect(jobsService.deleteJob(b, job.id)).rejects.toThrow("isn't yours");
    expect((await jobsService.getJob(null, job.id))?.status).toBe("open");
  });
  it("never exposes employer contact details publicly", async () => {
    const boss = await person("employer");
    await jobsService.createJob(boss, jobInput);
    expect(JSON.stringify(await jobsService.listJobs(null))).not.toContain(boss.email);
  });
  it("treats search wildcards as plain text and cleans up skills", async () => {
    await jobsService.createJob(await person("employer"), jobInput);
    expect((await jobsService.listJobs(null, { q: "%" })).total).toBe(0);
    const { rows } = await jobsService.listJobs(null, { q: "gate" });
    expect(rows[0].skills).toEqual(["painting", "sanding"]);
  });
});

describe("applications", () => {
  it("blocks other employers from reading or answering applications", async () => {
    const { boss, job, app } = await hiringSetup();
    const other = await person("employer");
    expect(await apps.applicantsFor(other, job.id)).toBeNull();
    await expect(apps.decide(other, app.id, "accepted")).rejects.toThrow();
    await apps.decide(boss, app.id, "accepted");
    await expect(apps.completeAndRate(other, app.id, { score: 1, recommended: false, feedback: "Not my worker" })).rejects.toThrow();
    expect((await db.select().from(applications))[0].status).toBe("accepted");
  });
  it("stops workers answering their own application", async () => {
    const { worker, app } = await hiringSetup();
    await expect(apps.decide(worker, app.id, "accepted")).rejects.toThrow();
  });
  it("allows one application per job, and none once it is closed", async () => {
    const { boss, worker, job } = await hiringSetup();
    await expect(apps.apply(worker, job.id, MESSAGE)).rejects.toThrow("already applied");
    await jobsService.setJobStatus(boss, job.id, "closed");
    await expect(apps.apply(await person("worker"), job.id, MESSAGE)).rejects.toThrow("closed");
  });
  it("shares contact details both ways only after hiring", async () => {
    const { boss, worker, job, app } = await hiringSetup();
    expect((await apps.myApplications(worker))[0].contactEmail).toBeNull();
    expect((await apps.applicantsFor(boss, job.id))!.applicants[0].email).toBeNull();
    await apps.decide(boss, app.id, "accepted");
    expect((await apps.myApplications(worker))[0].contactEmail).toBe(boss.email);
    expect((await apps.applicantsFor(boss, job.id))!.applicants[0].email).toBe(worker.email);
  });
  it("only withdraws your own pending application", async () => {
    const { boss, worker, app } = await hiringSetup();
    await expect(apps.withdraw(await person("worker"), app.id)).rejects.toThrow();
    await apps.decide(boss, app.id, "accepted");
    await expect(apps.withdraw(worker, app.id)).rejects.toThrow();
  });
});

describe("ratings", () => {
  const good = { score: 5, recommended: true, feedback: "Great work on the gate." };
  it("needs a completed hire, and counts once", async () => {
    const { boss, worker, app } = await hiringSetup();
    await expect(apps.completeAndRate(boss, app.id, good)).rejects.toThrow("someone you hired");
    await apps.decide(boss, app.id, "accepted");
    const twice = await Promise.allSettled([apps.completeAndRate(boss, app.id, good), apps.completeAndRate(boss, app.id, good)]);
    expect(twice.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await workers.statsFor([worker.id])).get(worker.id)).toEqual({ score: 5, jobsDone: 1, recommended: 1 });
  });
  it("survives the job and the employer being deleted", async () => {
    const { boss, worker, job, app } = await hiringSetup();
    await apps.decide(boss, app.id, "accepted");
    await apps.completeAndRate(boss, app.id, good);
    await jobsService.deleteJob(boss, job.id);
    await auth.deleteAccount(boss, PASSWORD);
    expect(await workers.reviewsFor(worker.id)).toHaveLength(1);
  });
});

describe("worker profiles", () => {
  it("stay private until the worker chooses to be listed", async () => {
    const { boss, worker } = await hiringSetup();
    expect(await workers.getWorker(null, worker.id)).toBeNull();
    expect(await workers.getWorker(await person("employer"), worker.id)).toBeNull();
    expect(await workers.getWorker(boss, worker.id)).not.toBeNull();
    await workers.updateWorkerProfile(worker, { firstName: "Test", lastName: "Person", headline: "Painter", bio: "", area: "Ruaka", phone: "0712345678", skills: ["painting"], listed: true });
    const shown = JSON.stringify([await workers.getWorker(null, worker.id), await workers.listWorkers()]);
    for (const secret of [worker.email, "0712345678", "Person"]) expect(shown).not.toContain(secret);
  });
});

describe("admin", () => {
  it("is closed to everyone else", async () => {
    const { boss, worker, job } = await hiringSetup();
    for (const v of [boss, worker]) {
      await expect(admin.overview(v)).rejects.toThrow();
      await expect(admin.removeUser(v, boss.id)).rejects.toThrow();
      await expect(admin.removeJob(v, job.id)).rejects.toThrow();
      await expect(admin.setSuspended(v, boss.id, true)).rejects.toThrow();
    }
  });
  it("suspending signs the person out, blocks login and hides their jobs", async () => {
    const root = await makeAdmin();
    const boss = await person("employer");
    const { token } = await auth.createSession(boss.id);
    await jobsService.createJob(boss, jobInput);
    await admin.setSuspended(root, boss.id, true);
    expect(await auth.viewerFromToken(token)).toBeNull();
    await expect(auth.login({ email: boss.email, password: PASSWORD })).rejects.toThrow("suspended");
    expect((await jobsService.listJobs(null)).total).toBe(0);
    await expect(admin.removeUser(root, root.id)).rejects.toThrow();
  });
});

describe("demo accounts", () => {
  it("are isolated from each other, from the public and from real people", async () => {
    await seedSamples();
    expect(await seedSamples()).toBe(false);
    const publicJobs = (await jobsService.listJobs(null)).total;
    const [a, b, w] = await Promise.all([startDemo("employer"), startDemo("employer"), startDemo("worker")]);
    const [va, vb, vw] = [await viewer(a.id), await viewer(b.id), await viewer(w.id)];
    expect((await jobsService.listJobs(null)).total).toBe(publicJobs);
    const mine = (await jobsService.myJobs(va))[0];
    expect(await jobsService.getJob(vb, mine.id)).toBeNull();
    expect((await workers.listWorkers()).some((x) => x.id === w.id)).toBe(false);
    const real = await jobsService.createJob(await person("employer"), jobInput);
    await expect(apps.apply(vw, real.id, MESSAGE)).rejects.toThrow("sample jobs");
  });
  it("can't change public scores, and are removed after a day", async () => {
    await seedSamples();
    const v = await viewer((await startDemo("employer")).id);
    const [hired] = await db.select().from(applications).innerJoin(jobs, eq(jobs.id, applications.jobId)).where(eq(applications.status, "accepted"));
    const before = await workers.statsFor([hired.applications.workerId]);
    await apps.completeAndRate(v, hired.applications.id, { score: 1, recommended: false, feedback: "Trying to spoil the score" });
    expect(await workers.statsFor([hired.applications.workerId])).toEqual(before);
    await db.update(users).set({ createdAt: new Date(0) }).where(eq(users.id, v.id));
    await db.update(ratings).set({ createdAt: new Date(0) }).where(eq(ratings.isDemo, true));
    await auth.cleanUp();
    expect(await db.select().from(users).where(eq(users.kind, "demo"))).toHaveLength(0);
    expect(await db.select().from(ratings).where(eq(ratings.isDemo, true))).toHaveLength(0);
  });
});
