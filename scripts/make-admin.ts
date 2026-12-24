import "./env";
import { and, eq } from "drizzle-orm";
import { closeDb, db } from "../src/lib/db";
import { sessions, users } from "../src/lib/db/schema";

/** The only way to create an admin: run by someone who already has the database password. */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Usage: npm run make-admin -- you@example.com");
  const [user] = await db.update(users).set({ role: "admin" }).where(and(eq(users.email, email), eq(users.kind, "real"))).returning({ id: users.id });
  if (!user) throw new Error("No account with that email. Register first.");
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await closeDb();
  console.log("Done. Log in again to see the admin page.");
}
main().catch((e) => { console.error(e.message); process.exit(1); });
