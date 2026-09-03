import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";
import { runMigrations } from "./migrate";

export type DB = ReturnType<typeof drizzle<typeof schema>>;

const databasePath = () =>
  (import.meta as any).env?.DATABASE_PATH ?? process.env.DATABASE_PATH ?? "/data/holo.db";

export function createDb(path = databasePath()) {
  const sqlite = new Database(path, { create: true });
  runMigrations(sqlite);
  return { db: drizzle(sqlite, { schema }), sqlite };
}

let singleton: DB | undefined;
let override: DB | undefined;

export function getDb(): DB {
  if (override) return override;
  singleton ??= createDb().db;
  return singleton;
}

/** Test seam: route handlers and services use this db instead of the file-backed one. */
export function setDbForTests(db: DB) {
  override = db;
}

export function createInMemoryDb() {
  const sqlite = new Database(":memory:");
  runMigrations(sqlite);
  return { db: drizzle(sqlite, { schema }), sqlite };
}
