import { PRIORITIES, SKILLS, type NewRequest } from "./types";

export type FieldErrors = Record<string, string>;
export type ValidationResult =
  | { ok: true; value: NewRequest }
  | { ok: false; errors: FieldErrors };

const ALLOWED = ["title", "priority", "skill", "effortPoints"];

/** Used by the API and by the form, so both apply the same rules. */
export function validateNewRequest(input: unknown): ValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: { body: "Send a JSON object." } };
  }

  const body = input as Record<string, unknown>;
  const errors: FieldErrors = {};

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 3 || title.length > 120) {
    errors.title = "Enter a title of 3 to 120 characters.";
  }
  if (!(PRIORITIES as readonly unknown[]).includes(body.priority)) {
    errors.priority = "Choose priority 1, 2, or 3.";
  }
  if (!(SKILLS as readonly unknown[]).includes(body.skill)) {
    errors.skill = `Choose one of: ${SKILLS.join(", ")}.`;
  }
  const effort = body.effortPoints;
  if (typeof effort !== "number" || !Number.isInteger(effort) || effort < 1 || effort > 5) {
    errors.effortPoints = "Enter a whole number from 1 to 5.";
  }
  // Includes id and createdAt: the server sets those, so say so instead of ignoring them.
  for (const key of Object.keys(body)) {
    if (!ALLOWED.includes(key)) errors[key] = "This field is not accepted.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      priority: body.priority as NewRequest["priority"],
      skill: body.skill as NewRequest["skill"],
      effortPoints: effort as number,
    },
  };
}
