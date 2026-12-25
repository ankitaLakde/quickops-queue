export const SKILLS = ["api", "ui", "data", "security"] as const;
export const PRIORITIES = [1, 2, 3] as const;

export type Skill = (typeof SKILLS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface AgentWithLoad extends Agent {
  usedPoints: number;
  remainingPoints: number;
}

export interface NewRequest {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface QueueRequest extends NewRequest {
  id: string;
  createdAt: string;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  /** null while assigned, or while no run has looked at the request yet. */
  unassignedReason: UnassignedReason | null;
}

export interface RunSummary {
  /** Requests assigned by this run only. */
  assignedCount: number;
  assigned: { requestId: string; agentId: string }[];
  /** Every request still without an agent after this run. */
  unassignedIds: string[];
  unassigned: { requestId: string; reason: UnassignedReason }[];
}
