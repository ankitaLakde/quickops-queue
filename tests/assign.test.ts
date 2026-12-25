import { describe, expect, it } from "vitest";
import { planAssignments } from "@/lib/assign";
import type { Priority, Skill } from "@/lib/types";

const agent = (id: string, skills: Skill[], remainingPoints: number) => ({ id, skills, remainingPoints });
const request = (
  id: string,
  over: Partial<{ priority: Priority; createdAt: string; skill: Skill; effortPoints: number; assignedAgentId: string | null }> = {},
) => ({
  id,
  priority: 2 as Priority,
  createdAt: "2026-11-10T09:00:00Z",
  skill: "api" as Skill,
  effortPoints: 1,
  assignedAgentId: null,
  ...over,
});

describe("reasons", () => {
  it("records no_matching_skill when nobody has the skill", () => {
    const plan = planAssignments([agent("A1", ["api"], 5)], [request("R1", { skill: "security" })]);
    expect(plan.unassigned).toEqual([{ requestId: "R1", reason: "no_matching_skill" }]);
  });

  it("records no_capacity when the skill exists but nobody has enough points", () => {
    const plan = planAssignments(
      [agent("A1", ["api"], 2), agent("A2", ["ui"], 5)],
      [request("R1", { effortPoints: 3 })],
    );
    expect(plan.unassigned).toEqual([{ requestId: "R1", reason: "no_capacity" }]);
  });

  it("accepts a request that uses exactly the remaining capacity", () => {
    const plan = planAssignments([agent("A1", ["api"], 3)], [request("R1", { effortPoints: 3 })]);
    expect(plan.assigned).toEqual([{ requestId: "R1", agentId: "A1" }]);
  });

  it("still assigns smaller requests after a bigger one does not fit", () => {
    const plan = planAssignments(
      [agent("A1", ["api"], 2)],
      [request("R1", { effortPoints: 3 }), request("R2", { effortPoints: 2 })],
    );
    expect(plan.assigned).toEqual([{ requestId: "R2", agentId: "A1" }]);
    expect(plan.unassignedIds).toEqual(["R1"]);
  });
});

describe("choosing an agent", () => {
  it("picks the agent with the most capacity left", () => {
    const plan = planAssignments([agent("A1", ["api"], 3), agent("A2", ["api"], 4)], [request("R1")]);
    expect(plan.assigned[0].agentId).toBe("A2");
  });

  it("breaks a tie by the lowest agent ID, whatever the input order", () => {
    const agents = [agent("A10", ["api"], 4), agent("A2", ["api"], 4)];
    expect(planAssignments(agents, [request("R1")]).assigned[0].agentId).toBe("A2");
    expect(planAssignments(agents.reverse(), [request("R1")]).assigned[0].agentId).toBe("A2");
  });
});

describe("processing order", () => {
  const order = (requests: ReturnType<typeof request>[]) =>
    planAssignments([agent("A1", ["api"], 99)], requests).assigned.map((a) => a.requestId);

  it("sorts by priority, then createdAt, then ID", () => {
    expect(
      order([
        request("R5", { priority: 3, createdAt: "2026-11-10T08:00:00Z" }),
        request("R4", { createdAt: "2026-11-10T09:10:00Z" }),
        request("R3"),
        request("R2"),
        request("R1", { priority: 1, createdAt: "2026-11-10T10:00:00Z" }),
      ]),
    ).toEqual(["R1", "R2", "R3", "R4", "R5"]);
  });

  it("compares times and IDs by value, not as text", () => {
    expect(
      order([
        request("R1000"),
        request("R999"),
        request("R1", { createdAt: "2026-11-10T09:00:00.500Z" }),
      ]),
    ).toEqual(["R999", "R1000", "R1"]);
  });
});

it("ignores requests that are already assigned", () => {
  const plan = planAssignments([agent("A1", ["api"], 5)], [request("R1", { assignedAgentId: "A2" })]);
  expect(plan).toEqual({ assignedCount: 0, assigned: [], unassignedIds: [], unassigned: [] });
});
