import { getDb } from "@/lib/db";
import { handle } from "@/lib/http";
import { runAssignment } from "@/lib/queue";

export const dynamic = "force-dynamic";

export function POST() {
  return handle(() => Response.json(runAssignment(getDb())));
}
