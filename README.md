# QuickOps queue

A small queue where a coordinator adds operational requests, sees their state, and runs a deterministic assignment to three agents with limited capacity.

Built with Next.js, TypeScript, and SQLite (`better-sqlite3`). It needs no login, deployment, or external service.

![The queue after one assignment run on the seed data](docs/queue.png)

The narrow-screen layout is in [docs/queue-mobile.png](docs/queue-mobile.png).

## Setup and run

You need Node.js 22.12 or later (an even-numbered release: 22, 24, or 26).

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first request creates `data/quickops.db` and loads `data/seed.json`.

The `.npmrc` file turns off package install scripts. SQLite ships with ready-made binaries, so no C++ build tools are needed.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the automated tests |
| `npm run typecheck` | Checks the types |
| `npm run build`, then `npm start` | Runs the production build |
| `npm run db:reset` | Deletes the database so the next start loads the seed again. Stop the server first. |

Set `QUICKOPS_DB_PATH` to keep the database somewhere else.

## API

| Route | Success | Purpose |
| --- | --- | --- |
| `GET /api/agents` | 200 | Agents with used and remaining points |
| `GET /api/requests` | 200 | Requests with their assignment or unassigned reason |
| `POST /api/requests` | 201 | Creates a request |
| `POST /api/assignments/run` | 200 | Runs the assignment (no body needed) |

Create a request:

```bash
curl -X POST http://localhost:3000/api/requests \
  -H "Content-Type: application/json" \
  -d '{"title":"Fix login page","priority":1,"skill":"ui","effortPoints":1}'
```

The run returns what this run assigned, and everything still unassigned:

```json
{
  "assignedCount": 6,
  "assigned": [{ "requestId": "R101", "agentId": "A2" }],
  "unassignedIds": ["R105", "R106", "R108"],
  "unassigned": [{ "requestId": "R105", "reason": "no_matching_skill" }]
}
```

(Both lists are shortened here.)

Errors look like `{ "error": { "code", "message", "fields" } }`, where `fields` appears only for validation errors:

- `400 malformed_json`: the body is not valid JSON.
- `422 validation_failed`: a value is missing, invalid, or not accepted. `fields` has one message per field.
- `500 internal_error`: an unexpected failure. Details go to the server log only.

## Expected result for the seed data

| Agent | Assigned | Points left |
| --- | --- | --- |
| A1 Anika | R102, R107 | 0 of 4 |
| A2 Dev | R101, R104, R109 | 0 of 5 |
| A3 Mira | R103 | 1 of 3 |

R105 stays unassigned with `no_matching_skill`. R106 and R108 stay unassigned with `no_capacity`. R109 is a real tie: Dev and Mira both have 1 point left, so the lower ID, A2, gets it.

## Tests

- `tests/assign.test.ts`: skill mismatch, insufficient capacity, agent choice, tie-breaking, processing order.
- `tests/validation.test.ts`: limits and wrong types for every field.
- `tests/queue.test.ts`: the full seed result, idempotent reruns, and persistence after reopening the database.
- `tests/api.test.ts`: status codes, malformed input, and response shapes.

## Design Notes

### Data model

There are two tables. `agents` holds skills (as a JSON array) and total capacity. `requests` holds the request, a nullable `assigned_agent_id`, and a nullable `unassigned_reason`. Database constraints repeat the main rules, and a request cannot have both an agent and a reason.

Remaining capacity is not stored. It is calculated from the assigned requests, so the two cannot disagree.

### Algorithm

`planAssignments` in `src/lib/assign.ts` is a pure function:

1. Take the unassigned requests and sort them by priority, `createdAt`, then ID.
2. For each one, find the agents with the skill, then those with enough points left.
3. Choose the agent with the most points left, then the lowest ID, and reduce that agent's points.
4. If there is no such agent, record `no_matching_skill` or `no_capacity`.

`runAssignment` reads, plans, and saves in one SQLite write transaction, so two runs at once cannot overbook an agent. Updates apply only to rows with no agent, so an existing assignment is never changed.

This is greedy, as the brief requires. It does not search for the plan that assigns the most requests.

### Assumptions

- Capacity is a fixed total. There is no "done" state, so points are never given back.
- When a request does not fit, the run continues, and a smaller, less urgent request can still be assigned.
- A new request has no reason until a run looks at it. The UI shows "Waiting for the next run".
- `assignedCount` covers the current run only, so a repeated run returns 0. `unassignedIds` covers everything still unassigned.
- IDs sort by their number, so R999 comes before R1000.
- Titles are trimmed before their length is checked. Unknown fields, including `id` and `createdAt`, are rejected.

### One improvement with more time

I would add a completed state that returns an agent's points, with a history of assignment runs, so the queue could be used from day to day.

## Status

- Incomplete items: none known against the brief. There is no live deployment, which was optional.
- Time spent: **TODO: add your actual time**
