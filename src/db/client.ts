/**
 * One database handle for the whole app.
 *
 * In production we talk to Neon over its WebSocket driver (which supports the
 * interactive transactions the award engine relies on). In local development
 * without a DATABASE_URL we fall back to PGlite — real Postgres compiled to
 * WebAssembly — persisted under .data/, so the app runs with zero setup.
 * Production without DATABASE_URL is a configuration mistake, so it fails loudly.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
/** A transaction handle; services accept either so they can be composed inside one transaction. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

/**
 * One connection per process. It lives on globalThis because Next bundles
 * pages and route handlers separately: a plain module variable would give
 * each bundle its own connection — and two PGlite instances on one data
 * folder see stale data and can corrupt it.
 */
const holder = globalThis as typeof globalThis & { __badgeworldDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  // A failed connection is not cached, so the next request can try again.
  holder.__badgeworldDb ??= connect().catch((error: unknown) => {
    holder.__badgeworldDb = undefined;
    throw error;
  });
  return holder.__badgeworldDb;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    return drizzleNeon({ client: createNeonPool(url), schema }) as unknown as Db;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL is required in production");
  }
  return connectLocalPglite();
}

/**
 * Neon suspends idle databases and Vercel freezes idle functions, so pooled
 * connections do die while nobody is using them. The pool reports that as an
 * "error" event, and an event nobody listens for crashes the process — so we
 * listen, log, and let the next query open a fresh connection.
 */
export function createNeonPool(connectionString: string): Pool {
  const pool = new Pool({ connectionString, idleTimeoutMillis: 30_000 });
  pool.on("error", (error: Error) => console.error("[db] idle connection failed", error));
  return pool;
}

async function connectLocalPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  // PGLITE_DB names a folder under .data, so the end-to-end tests get their own
  // throwaway database. Kept to a plain name, and statically under .data so the
  // build doesn't trace the whole project.
  const requested = process.env.PGLITE_DB ?? "";
  const dataDir = path.join(process.cwd(), ".data", /^[\w-]+$/.test(requested) ? requested : "pglite");
  mkdirSync(path.dirname(dataDir), { recursive: true }); // PGlite only creates the last folder
  const client = new PGlite(dataDir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db as unknown as Db;
}

/** The settings table holds exactly one row (id = 1). Create it if it's missing. */
export async function ensureSettings(db: DbOrTx): Promise<schema.Settings> {
  await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing();
  const [row] = await db.select().from(schema.settings);
  return row;
}
