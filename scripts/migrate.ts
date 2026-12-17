/**
 * Apply database migrations to the database named by DATABASE_URL (Neon).
 * Run with `npm run db:migrate` after deploying a schema change.
 * Local PGlite databases migrate themselves on first use, so this is only for Neon.
 */
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import { MIGRATIONS_FOLDER } from "../src/db/client";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Point it at your Neon database and try again.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_FOLDER });
    console.log("Migrations applied.");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
