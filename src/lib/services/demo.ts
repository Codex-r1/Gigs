import { eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { applications, bookmarks, employerProfiles, jobs, ratings, users, workerProfiles } from "../db/schema";
import { AppError } from "../errors";
import { cleanUp, demoEmail } from "./auth";
import { sampleEmployers, sampleJobs, sampleWorkers } from "./sample-data";

const sampleEmail = (key: string) => `${key}@sample.invalid`;
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

/** Adds the sample people and jobs once. Safe to run on every deploy. */
export async function seedSamples() {
  if ((await db.select({ id: users.id }).from(users).where(eq(users.kind, "sample")).limit(1)).length) return false;
  await db.transaction(async (tx) => {
    const ids = new Map<string, string>();
    for (const e of sampleEmployers) {
      const [u] = await tx.insert(users).values({ firstName: e.firstName, lastName: e.lastName, email: sampleEmail(e.key), role: "employer", kind: "sample" }).returning();
      ids.set(e.key, u.id);
      await tx.insert(employerProfiles).values({ userId: u.id, businessName: e.businessName, area: e.area, about: e.about, phone: "0700 000 000" });
    }
    for (const w of sampleWorkers) {
      const [u] = await tx.insert(users).values({ firstName: w.firstName, lastName: w.lastName, email: sampleEmail(w.key), role: "worker", kind: "sample" }).returning();
      ids.set(w.key, u.id);
      await tx.insert(workerProfiles).values({ userId: u.id, headline: w.headline, bio: w.bio, area: w.area, skills: [...w.skills], portrait: w.portrait, phone: "0700 000 000", listed: true });
      await tx.insert(ratings).values(w.reviews.map(([by, jobTitle, score, recommended, feedback], i) => {
        const e = sampleEmployers.find((x) => x.key === by)!;
        return { workerId: u.id, employerId: ids.get(by)!, employerName: e.businessName || e.firstName, jobTitle, score, recommended, feedback, createdAt: daysAgo(12 + i * 23) };
      }));
    }
    await tx.insert(jobs).values(sampleJobs.map(({ by, ...j }, i) => ({ ...j, skills: [...j.skills], employerId: ids.get(by)!, createdAt: daysAgo(0.2 + i * 0.9) })));
  });
  return true;
}

/** Each visitor gets their own throwaway account, so demos can't collide or be vandalised. */
export async function startDemo(role: "worker" | "employer") {
  await cleanUp();
  const samples = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.kind, "sample"));
  if (!samples.length) throw new AppError("The demo isn't set up on this site yet.");
  const id = (key: string) => samples.find((s) => s.email === sampleEmail(key))!.id;

  return db.transaction(async (tx) => {
    if (role === "worker") {
      const [me] = await tx.insert(users).values({ firstName: "Amani", lastName: "Demo", email: demoEmail(), role, kind: "demo" }).returning({ id: users.id });
      await tx.insert(workerProfiles).values({ userId: me.id, headline: "Cleaner and weekend cook", area: "South B, Nairobi", skills: ["deep cleaning", "laundry", "cooking", "reliability"], bio: "I clean homes during the week and cook for small events on weekends.", portrait: "scarf" });
      const list = await tx.select().from(jobs).where(inArray(jobs.employerId, samples.map((s) => s.id)));
      const job = (title: string) => list.find((j) => j.title.startsWith(title));
      const add = async (title: string, status: "pending" | "accepted" | "rejected", message: string, days: number, reviewNote = "") => {
        const j = job(title);
        if (j) await tx.insert(applications).values({ jobId: j.id, workerId: me.id, status, message, reviewNote, createdAt: daysAgo(days) });
      };
      await add("House cleaner", "accepted", "I clean two homes in South B already and I am free on both mornings.", 2);
      await add("Weekend babysitter", "pending", "I helped raise three younger siblings and I live ten minutes away.", 1);
      await add("Clear and replant", "rejected", "I have not done a full compound before but I work hard and learn fast.", 4, "We went with someone who has done planting before.");
      const saved = job("Cook for");
      if (saved) await tx.insert(bookmarks).values({ userId: me.id, jobId: saved.id });
      await tx.insert(ratings).values([
        { workerId: me.id, employerId: id("fresh"), employerName: "Fresh Living", jobTitle: "Office deep clean", score: 5, recommended: true, feedback: "Finished on time and left the kitchen spotless.", createdAt: daysAgo(20) },
        { workerId: me.id, employerId: id("achieng"), employerName: "Achieng", jobTitle: "Birthday lunch for twelve", score: 4, recommended: true, feedback: "The food was lovely. Next time we will agree on the start time earlier.", createdAt: daysAgo(48) },
      ]);
      return me;
    }
    const [me] = await tx.insert(users).values({ firstName: "Zuri", lastName: "Demo", email: demoEmail(), role, kind: "demo" }).returning({ id: users.id });
    await tx.insert(employerProfiles).values({ userId: me.id, businessName: "Zuri Homes", area: "Kileleshwa, Nairobi", about: "We look after a handful of rental houses.", phone: "0700 000 000" });
    const [clean, tile] = await tx.insert(jobs).values([
      { employerId: me.id, title: "Deep clean before new tenants", category: "Cleaning", area: "Kileleshwa, Nairobi", pay: 3000, payUnit: "job", skills: ["deep cleaning", "laundry", "reliability"], description: "Empty two-bedroom flat. Kitchen, bathroom, windows and floors, ready for Saturday morning.", createdAt: daysAgo(3) },
      { employerId: me.id, title: "Retile a small bathroom", category: "Construction", area: "Kileleshwa, Nairobi", pay: 1500, payUnit: "day", skills: ["tiling", "plumbing"], description: "Remove old floor tiles and lay new ones, about six square metres. Tiles and adhesive are on site.", createdAt: daysAgo(6) },
      { employerId: me.id, title: "Trim the hedge every month", category: "Gardening", area: "Lavington, Nairobi", pay: 1200, payUnit: "visit", skills: ["hedge trimming", "gardening"], description: "One long hedge along the road, once a month. Take the cuttings away when you finish.", createdAt: daysAgo(1) },
    ]).returning({ id: jobs.id });
    await tx.insert(applications).values([
      { jobId: clean.id, workerId: id("wanjiru"), message: "I do move-out cleans most weeks and I can start on Thursday. I will bring my own supplies.", createdAt: daysAgo(2) },
      { jobId: clean.id, workerId: id("hassan"), message: "I can clean the flat and also check the taps and drains while I am there.", createdAt: daysAgo(2) },
      { jobId: tile.id, workerId: id("brian"), message: "Six square metres is two days for me, including removing the old tiles.", status: "accepted", createdAt: daysAgo(5) },
      { jobId: tile.id, workerId: id("peter"), message: "I mostly do gardens but I have laid paving stones before.", status: "rejected", reviewNote: "We need someone with bathroom tiling experience.", createdAt: daysAgo(5) },
    ]);
    return me;
  });
}

