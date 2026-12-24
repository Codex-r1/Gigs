import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type Database = PostgresJsDatabase<typeof schema>;
const store = globalThis as unknown as { jijengeDb?: { db: Database; client: postgres.Sql } };

export function connectionString() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  const url = new URL(raw);
  // Neon adds this parameter, and postgres.js would forward it to the server, which rejects it.
  url.searchParams.delete("channel_binding");
  return url.toString();
}

function connect() {
  if (!store.jijengeDb) {
    // prepare: false keeps this compatible with pooled connections (Neon, Supabase).
    const client = postgres(connectionString(), { max: 5, prepare: false, idle_timeout: 20, onnotice: () => {} });
    store.jijengeDb = { client, db: drizzle(client, { schema }) };
  }
  return store.jijengeDb;
}

/** Connects on first use, so a build without a database still works. */
export const db = new Proxy({} as Database, {
  get(_, key) {
    const real = connect().db;
    const value = Reflect.get(real, key);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export async function closeDb() {
  await store.jijengeDb?.client.end();
  store.jijengeDb = undefined;
}
