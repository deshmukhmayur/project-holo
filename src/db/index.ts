import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema";
import { runMigrations } from "./migrate";

export type DB = ReturnType<typeof drizzle<typeof schema>>;

const databasePath = () => process.env.DATABASE_PATH ?? "/data/holo.db";

export function createDb(path = databasePath()) {
  const sqlite = new Database(path, { create: true });
  runMigrations(sqlite);
  return { db: drizzle(sqlite, { schema }), sqlite };
}

let singleton: DB | undefined;

export function getDb(): DB {
  singleton ??= createDb().db;
  return singleton;
}

export function createInMemoryDb() {
  const sqlite = new Database(":memory:");
  runMigrations(sqlite);
  return { db: drizzle(sqlite, { schema }), sqlite };
}
