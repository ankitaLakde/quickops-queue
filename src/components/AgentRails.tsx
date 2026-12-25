import type { CSSProperties } from "react";
import type { AgentWithLoad, QueueRequest } from "@/lib/types";

/** One slot per capacity point. Each assigned request covers as many slots as its effort. */
export function AgentRails({ agents, requests }: { agents: AgentWithLoad[]; requests: QueueRequest[] }) {
  return (
    <section aria-labelledby="agents-title" className="agents">
      <h2 id="agents-title">Agent capacity</h2>
      <ul>
        {agents.map((agent) => (
          <li key={agent.id}>
            <p>
              <strong>{agent.name}</strong> <span>{agent.skills.join(", ")}</span>
            </p>
            <div className="rail" style={{ "--slots": agent.capacityPoints } as CSSProperties}>
              {requests
                .filter((request) => request.assignedAgentId === agent.id)
                .map((request) => (
                  <span
                    key={request.id}
                    className="block"
                    style={{ gridColumn: `span ${request.effortPoints}` }}
                    title={`${request.title} (${request.effortPoints})`}
                  >
                    {request.id}
                  </span>
                ))}
              {Array.from({ length: agent.remainingPoints }, (_, i) => (
                <span key={i} className="slot" aria-hidden="true" />
              ))}
            </div>
            <p className="left">
              {agent.remainingPoints} of {agent.capacityPoints} points left
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
