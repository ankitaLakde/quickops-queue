import { getDb } from "@/lib/db";
import { errorResponse, handle } from "@/lib/http";
import { createRequest, listRequests } from "@/lib/queue";
import { validateNewRequest } from "@/lib/validation";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => Response.json({ requests: listRequests(getDb()) }));
}

export function POST(req: Request) {
  return handle(async () => {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, "malformed_json", "The request body is not valid JSON.");
    }

    const result = validateNewRequest(body);
    if (!result.ok) {
      return errorResponse(422, "validation_failed", "Some fields need fixing.", result.errors);
    }
    return Response.json({ request: createRequest(getDb(), result.value) }, { status: 201 });
  });
}
