import type { QueueRequest } from "./types";
import type { FieldErrors } from "./validation";

export class ApiError extends Error {
  constructor(message: string, readonly fields: FieldErrors = {}) {
    super(message);
  }
}

/** Fetches JSON, turning network failures and error responses into an ApiError. */
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("Could not reach the server. Check that it is running, then try again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      body?.error?.message ?? `The server returned an error (${response.status}).`,
      body?.error?.fields,
    );
  }
  return body as T;
}

export function explainUnassigned(request: QueueRequest): string {
  const points = request.effortPoints === 1 ? "1 point" : `${request.effortPoints} points`;
  switch (request.unassignedReason) {
    case "no_matching_skill":
      return `No agent has the ${request.skill} skill`;
    case "no_capacity":
      return `No agent with the ${request.skill} skill has ${points} left`;
    default:
      return "Waiting for the next run";
  }
}
