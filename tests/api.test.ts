import { beforeEach, expect, it, vi } from "vitest";
import { GET as getAgents } from "@/app/api/agents/route";
import { POST as run } from "@/app/api/assignments/run/route";
import { GET as getRequests, POST as create } from "@/app/api/requests/route";

const post = (body: string) => create(new Request("http://test/api/requests", { method: "POST", body }));
const count = async () => (await (await getRequests()).json()).requests.length;

beforeEach(() => {
  vi.stubEnv("QUICKOPS_DB_PATH", ":memory:");
  delete (globalThis as { quickopsDb?: unknown }).quickopsDb;
});

it("creates a request and returns 201", async () => {
  const response = await post(JSON.stringify({ title: "New one", priority: 2, skill: "ui", effortPoints: 1 }));
  expect(response.status).toBe(201);
  expect((await response.json()).request).toMatchObject({ id: "R110", title: "New one", assignedAgentId: null });
  expect(await count()).toBe(10);
});

it("returns 400 for malformed JSON and saves nothing", async () => {
  const response = await post("{ title:");
  expect(response.status).toBe(400);
  expect((await response.json()).error.code).toBe("malformed_json");
  expect(await count()).toBe(9);
});

it("returns 422 with field messages for invalid values and saves nothing", async () => {
  const response = await post(JSON.stringify({ title: "x", priority: 9, skill: "ui", effortPoints: 1 }));
  expect(response.status).toBe(422);
  expect(Object.keys((await response.json()).error.fields)).toEqual(["title", "priority"]);
  expect(await count()).toBe(9);
});

it("runs the assignment and lists the outcome", async () => {
  expect(await (await run()).json()).toMatchObject({ assignedCount: 6, unassignedIds: ["R105", "R106", "R108"] });
  const { requests } = await (await getRequests()).json();
  const byId = Object.fromEntries(requests.map((r: { id: string }) => [r.id, r]));
  expect(byId.R101).toMatchObject({ assignedAgentName: "Dev", unassignedReason: null });
  expect(byId.R105).toMatchObject({ assignedAgentId: null, unassignedReason: "no_matching_skill" });
  expect((await (await getAgents()).json()).agents[2].remainingPoints).toBe(1);
});
