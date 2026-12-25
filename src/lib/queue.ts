import { compareIds, compareRequests, planAssignments } from "./assign";
import type { Db } from "./db";
import type { Agent, AgentWithLoad, NewRequest, QueueRequest, RunSummary } from "./types";

export function listAgents(db: Db): AgentWithLoad[] {
  // Load is summed from the assignments, so it can never drift from them.
  const rows = db
    .prepare(
      `SELECT a.id, a.name, a.skills, a.capacity_points AS capacityPoints,
              COALESCE(SUM(r.effort_points), 0) AS usedPoints
       FROM agents a LEFT JOIN requests r ON r.assigned_agent_id = a.id
       GROUP BY a.id`,
    )
    .all() as (Omit<Agent, "skills"> & { skills: string; usedPoints: number })[];

  return rows
    .map((row) => ({
      ...row,
      skills: JSON.parse(row.skills) as Agent["skills"],
      remainingPoints: row.capacityPoints - row.usedPoints,
    }))
    .sort((a, b) => compareIds(a.id, b.id));
}

const SELECT_REQUESTS = `
  SELECT r.id, r.title, r.priority, r.skill, r.effort_points AS effortPoints,
         r.created_at AS createdAt, r.assigned_agent_id AS assignedAgentId,
         a.name AS assignedAgentName, r.unassigned_reason AS unassignedReason
  FROM requests r LEFT JOIN agents a ON a.id = r.assigned_agent_id`;

/** Listed in the same order the assignment run processes them. */
export function listRequests(db: Db): QueueRequest[] {
  const rows = db.prepare(SELECT_REQUESTS).all() as QueueRequest[];
  return rows.sort(compareRequests);
}

export function createRequest(db: Db, input: NewRequest, now = new Date()): QueueRequest {
  return db
    .transaction(() => {
      const { last } = db
        .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 2) AS INTEGER)), 100) AS last FROM requests")
        .get() as { last: number };
      const id = `R${last + 1}`;
      db.prepare(
        `INSERT INTO requests (id, title, priority, skill, effort_points, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(id, input.title, input.priority, input.skill, input.effortPoints, now.toISOString());
      return db.prepare(`${SELECT_REQUESTS} WHERE r.id = ?`).get(id) as QueueRequest;
    })
    .immediate();
}

/** Reads, plans, and saves in one write transaction, so overlapping runs cannot overbook. */
export function runAssignment(db: Db): RunSummary {
  return db
    .transaction(() => {
      const plan = planAssignments(listAgents(db), listRequests(db));

      // The IS NULL guard means an existing assignment can never be overwritten.
      const assign = db.prepare(
        `UPDATE requests SET assigned_agent_id = ?, unassigned_reason = NULL
         WHERE id = ? AND assigned_agent_id IS NULL`,
      );
      const explain = db.prepare(
        "UPDATE requests SET unassigned_reason = ? WHERE id = ? AND assigned_agent_id IS NULL",
      );
      for (const item of plan.assigned) assign.run(item.agentId, item.requestId);
      for (const item of plan.unassigned) explain.run(item.reason, item.requestId);

      return plan;
    })
    .immediate();
}
