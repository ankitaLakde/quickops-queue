import type { AgentWithLoad, QueueRequest, RunSummary } from "./types";

type AssignableAgent = Pick<AgentWithLoad, "id" | "skills" | "remainingPoints">;
type AssignableRequest = Pick<
  QueueRequest,
  "id" | "priority" | "createdAt" | "skill" | "effortPoints" | "assignedAgentId"
>;

/** Ascending ID order that reads digits as numbers, so R999 comes before R1000. */
export function compareIds(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true });
}

/** Priority, then createdAt, then ID, all ascending. */
export function compareRequests(a: AssignableRequest, b: AssignableRequest): number {
  return (
    a.priority - b.priority ||
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    compareIds(a.id, b.id)
  );
}

/**
 * Decides who gets what. Pure: no database, no clock, no mutation of the input,
 * so the same input always gives the same plan.
 */
export function planAssignments(
  agents: readonly AssignableAgent[],
  requests: readonly AssignableRequest[],
): RunSummary {
  const remaining = new Map(agents.map((agent) => [agent.id, agent.remainingPoints]));
  const left = (agent: AssignableAgent) => remaining.get(agent.id) ?? 0;

  const plan: RunSummary = { assignedCount: 0, assigned: [], unassignedIds: [], unassigned: [] };
  const queue = requests.filter((r) => r.assignedAgentId === null).sort(compareRequests);

  for (const request of queue) {
    const skilled = agents.filter((agent) => agent.skills.includes(request.skill));

    // Every candidate loses the same effort, so "most capacity remaining after
    // assignment" is the same agent as "most capacity remaining now".
    const [best] = skilled
      .filter((agent) => left(agent) >= request.effortPoints)
      .sort((a, b) => left(b) - left(a) || compareIds(a.id, b.id));

    if (best) {
      remaining.set(best.id, left(best) - request.effortPoints);
      plan.assigned.push({ requestId: request.id, agentId: best.id });
    } else {
      plan.unassigned.push({
        requestId: request.id,
        reason: skilled.length === 0 ? "no_matching_skill" : "no_capacity",
      });
    }
  }

  plan.assignedCount = plan.assigned.length;
  plan.unassignedIds = plan.unassigned.map((item) => item.requestId);
  return plan;
}
