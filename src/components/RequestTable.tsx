import { explainUnassigned } from "@/lib/client";
import type { QueueRequest } from "@/lib/types";

const PRIORITY_LABEL = { 1: "High", 2: "Medium", 3: "Low" } as const;

const created = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

function Assignment({ request }: { request: QueueRequest }) {
  if (request.assignedAgentId) {
    return <span className="state assigned">Assigned to {request.assignedAgentName}</span>;
  }
  return (
    <span className={`state ${request.unassignedReason ?? "waiting"}`}>
      Unassigned
      <small>{explainUnassigned(request)}</small>
    </span>
  );
}

/** A table on wide screens. CSS turns each row into a card on narrow ones. */
export function RequestTable({ requests }: { requests: QueueRequest[] }) {
  return (
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          {["Request", "Priority", "Skill", "Effort", "Created (UTC)", "Assignment"].map((name) => (
            <th key={name} scope="col" role="columnheader">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {requests.map((request) => (
          <tr key={request.id} role="row">
            <td role="cell" className="request">
              <span className="id">{request.id}</span> {request.title}
            </td>
            <td role="cell" data-label="Priority">
              <span className={`priority p${request.priority}`}>
                {request.priority} {PRIORITY_LABEL[request.priority]}
              </span>
            </td>
            <td role="cell" data-label="Skill">{request.skill}</td>
            <td role="cell" data-label="Effort">{request.effortPoints}</td>
            <td role="cell" data-label="Created (UTC)" className="created">
              {created.format(new Date(request.createdAt))}
            </td>
            <td role="cell" className="assignment">
              <Assignment request={request} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
