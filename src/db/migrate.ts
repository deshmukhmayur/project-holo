import { DDL } from "./ddl";

export function runMigrations(sqlite: { run: (sql: string) => unknown }) {
  sqlite.run("PRAGMA foreign_keys = ON");
  sqlite.run("PRAGMA journal_mode = WAL");
  sqlite.run(DDL);
}
