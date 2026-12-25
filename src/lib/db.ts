import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import seed from "../../data/seed.json";

export type Db = Database.Database;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agents (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    skills          TEXT NOT NULL,              -- JSON array
    capacity_points INTEGER NOT NULL CHECK (capacity_points >= 0)
  );

  CREATE TABLE IF NOT EXISTS requests (
    id                TEXT PRIMARY KEY,
    title             TEXT NOT NULL,
    priority          INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
    skill             TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
    effort_points     INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
    created_at        TEXT NOT NULL,
    assigned_agent_id TEXT REFERENCES agents(id),
    unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity')),
    CHECK (assigned_agent_id IS NULL OR unassigned_reason IS NULL)
  );
`;

/** Opens the database, creates the tables, and loads seed.json if it is empty. */
export function openDb(file: string): Db {
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("busy_timeout = 5000");
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // IMMEDIATE takes the write lock first, so two processes cannot both seed.
  db.transaction(() => {
    db.exec(SCHEMA);
    const { count } = db.prepare("SELECT COUNT(*) AS count FROM agents").get() as { count: number };
    if (count > 0) return;

    const addAgent = db.prepare("INSERT INTO agents VALUES (?, ?, ?, ?)");
    for (const a of seed.agents) addAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacityPoints);

    const addRequest = db.prepare(
      `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (const r of seed.requests) {
      addRequest.run(r.id, r.title, r.priority, r.skill, r.effortPoints, r.createdAt);
    }
  }).immediate();

  return db;
}

// Kept on globalThis so hot reload in development reuses one connection.
const store = globalThis as typeof globalThis & { quickopsDb?: Db };

export function getDb(): Db {
  store.quickopsDb ??= openDb(
    process.env.QUICKOPS_DB_PATH ?? path.join(process.cwd(), "data", "quickops.db"),
  );
  return store.quickopsDb;
}
