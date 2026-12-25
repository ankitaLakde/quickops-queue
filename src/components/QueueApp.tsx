"use client";

import { useCallback, useEffect, useState } from "react";
import { api, explainUnassigned } from "@/lib/client";
import type { AgentWithLoad, QueueRequest, RunSummary } from "@/lib/types";
import { AgentRails } from "./AgentRails";
import { RequestForm } from "./RequestForm";
import { RequestTable } from "./RequestTable";

interface Queue {
  agents: AgentWithLoad[];
  requests: QueueRequest[];
}
interface Notice {
  kind: "success" | "failure";
  text: string;
  details?: string[];
}

const plural = (n: number) => (n === 1 ? "1 request" : `${n} requests`);

export function QueueApp() {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [running, setRunning] = useState(false);
  const [priority, setPriority] = useState("all");
  const [assignment, setAssignment] = useState("all");

  const load = useCallback(async () => {
    const [{ agents }, { requests }] = await Promise.all([
      api<{ agents: AgentWithLoad[] }>("/api/agents"),
      api<{ requests: QueueRequest[] }>("/api/requests"),
    ]);
    setQueue({ agents, requests });
    return requests;
  }, []);

  const fail = useCallback((error: unknown) => {
    setNotice({
      kind: "failure",
      text: error instanceof Error ? error.message : "Something went wrong. Try again.",
    });
  }, []);

  useEffect(() => {
    load().catch(fail);
  }, [load, fail]);

  async function retry() {
    setNotice(null);
    await load().catch(fail);
  }

  async function run() {
    setRunning(true);
    setNotice(null);
    try {
      const summary = await api<RunSummary>("/api/assignments/run", { method: "POST" });
      const byId = new Map((await load()).map((request) => [request.id, request]));
      const remaining = summary.unassignedIds.length;
      setNotice({
        kind: "success",
        text:
          `${plural(summary.assignedCount)} assigned. ` +
          (remaining === 0 ? "Nothing is left unassigned." : `${plural(remaining)} still unassigned:`),
        details: summary.unassignedIds.map((id) => {
          const request = byId.get(id);
          return request ? `${id}: ${explainUnassigned(request)}` : id;
        }),
      });
    } catch (error) {
      fail(error);
    } finally {
      setRunning(false);
    }
  }

  async function onCreated(request: QueueRequest) {
    setNotice({ kind: "success", text: `${request.id} added. Run assignment to give it an agent.` });
    // Clear the filters, which could otherwise hide the new request.
    setPriority("all");
    setAssignment("all");
    await load().catch(fail);
  }

  const visible = (queue?.requests ?? []).filter(
    (request) =>
      (priority === "all" || request.priority === Number(priority)) &&
      (assignment === "all" || (assignment === "assigned") === (request.assignedAgentId !== null)),
  );

  return (
    <main>
      <header>
        <h1>QuickOps queue</h1>
        <button type="button" className="primary" onClick={run} disabled={running || !queue}>
          {running ? "Running…" : "Run assignment"}
        </button>
      </header>

      <div aria-live="polite">
        {notice && (
          <div className={`notice ${notice.kind}`}>
            <p>{notice.text}</p>
            {notice.details && notice.details.length > 0 && (
              <ul>
                {notice.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {!queue ? (
        notice?.kind === "failure" ? (
          <button type="button" className="secondary" onClick={retry}>
            Load the queue again
          </button>
        ) : (
          <p className="loading" role="status">Loading the queue…</p>
        )
      ) : (
        <>
          <AgentRails agents={queue.agents} requests={queue.requests} />
          <RequestForm onCreated={onCreated} />

          <section aria-labelledby="requests-title" className="requests">
            <div className="toolbar">
              <h2 id="requests-title">Requests</h2>
              <label>
                Priority
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="all">All</option>
                  <option value="1">1 High</option>
                  <option value="2">2 Medium</option>
                  <option value="3">3 Low</option>
                </select>
              </label>
              <label>
                Assignment
                <select value={assignment} onChange={(e) => setAssignment(e.target.value)}>
                  <option value="all">All</option>
                  <option value="assigned">Assigned</option>
                  <option value="unassigned">Unassigned</option>
                </select>
              </label>
              <p>
                Showing {visible.length} of {queue.requests.length}
              </p>
            </div>
            {visible.length > 0 ? (
              <RequestTable requests={visible} />
            ) : (
              <p className="empty">No requests match these filters. Set both to All to see the queue.</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
