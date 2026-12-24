import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
// Tests empty the database, so they only ever run against TEST_DATABASE_URL.
if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL to run the tests.");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
