import { getDb } from "@/lib/db";
import { handle } from "@/lib/http";
import { listAgents } from "@/lib/queue";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => Response.json({ agents: listAgents(getDb()) }));
}
