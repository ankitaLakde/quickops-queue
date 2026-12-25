import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { openDb, type Db } from "@/lib/db";
import { createRequest, listAgents, listRequests, runAssignment } from "@/lib/queue";

let dir: string;
let db: Db;
const file = () => path.join(dir, "test.db");
const snapshot = () => ({ agents: listAgents(db), requests: listRequests(db) });

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "quickops-"));
  db = openDb(file());
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

it("loads the seed on first run with everything unassigned", () => {
  expect(listAgents(db)).toHaveLength(3);
  expect(listRequests(db)).toHaveLength(9);
  expect(listRequests(db).every((r) => r.assignedAgentId === null && r.unassignedReason === null)).toBe(true);
});

it("produces the expected result for the seed data", () => {
  // Worked out by hand from the brief. R109 is a tie between A2 and A3 with 1 point each.
  expect(runAssignment(db)).toEqual({
    assignedCount: 6,
    assigned: [
      { requestId: "R101", agentId: "A2" },
      { requestId: "R103", agentId: "A3" },
      { requestId: "R102", agentId: "A1" },
      { requestId: "R107", agentId: "A1" },
      { requestId: "R104", agentId: "A2" },
      { requestId: "R109", agentId: "A2" },
    ],
    unassignedIds: ["R105", "R106", "R108"],
    unassigned: [
      { requestId: "R105", reason: "no_matching_skill" },
      { requestId: "R106", reason: "no_capacity" },
      { requestId: "R108", reason: "no_capacity" },
    ],
  });
  expect(listAgents(db).map((a) => a.remainingPoints)).toEqual([0, 0, 1]);
});

it("changes nothing on a second run", () => {
  const first = runAssignment(db);
  const before = snapshot();
  const second = runAssignment(db);
  expect(second.assignedCount).toBe(0);
  expect(second.unassigned).toEqual(first.unassigned);
  expect(snapshot()).toEqual(before);
});

it("keeps existing assignments when a more urgent request arrives", () => {
  runAssignment(db);
  const before = listRequests(db).filter((r) => r.assignedAgentId);
  const urgent = createRequest(db, { title: "Urgent API", priority: 1, skill: "api", effortPoints: 1 });
  const small = createRequest(db, { title: "Small data fix", priority: 3, skill: "data", effortPoints: 1 });

  const run = runAssignment(db);
  expect(run.assigned).toEqual([{ requestId: small.id, agentId: "A3" }]);
  expect(run.unassignedIds).toContain(urgent.id);
  expect(listRequests(db)).toEqual(expect.arrayContaining(before));
});

it("keeps new requests and assignments after a restart, without seeding again", () => {
  createRequest(db, { title: "Survives restart", priority: 3, skill: "ui", effortPoints: 5 });
  runAssignment(db);
  const before = snapshot();
  db.close();
  db = openDb(file());
  expect(snapshot()).toEqual(before);
});

it("gives each new request a unique ID and the server time", () => {
  const input = { title: "Same title", priority: 1, skill: "api", effortPoints: 1 } as const;
  const now = new Date("2026-12-01T10:00:00Z");
  expect(createRequest(db, input, now)).toMatchObject({ id: "R110", createdAt: now.toISOString() });
  expect(createRequest(db, input, now).id).toBe("R111");
});
