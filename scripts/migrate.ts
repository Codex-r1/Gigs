import "./env";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { connectionString } from "../src/lib/db";

async function main() {
  // Migrations need a direct connection. Neon provides one alongside the pooled URL.
  if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
  const client = postgres(connectionString(), { max: 1, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Database is up to date.");
}
main().catch((e) => { console.error(e); process.exit(1); });
