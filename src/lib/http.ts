import type { FieldErrors } from "./validation";

export function errorResponse(status: number, code: string, message: string, fields?: FieldErrors) {
  return Response.json({ error: { code, message, ...(fields && { fields }) } }, { status });
}

/** Turns an unexpected failure into a JSON 500 without leaking its details. */
export async function handle(work: () => Response | Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    console.error(error);
    return errorResponse(500, "internal_error", "The server could not finish this. Try again.");
  }
}
