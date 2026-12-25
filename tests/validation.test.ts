import { describe, expect, it } from "vitest";
import { validateNewRequest } from "@/lib/validation";

const valid = { title: "Fix login", priority: 1, skill: "api", effortPoints: 2 };
const failing = (input: unknown) => {
  const result = validateNewRequest(input);
  return result.ok ? [] : Object.keys(result.errors);
};

describe("validateNewRequest", () => {
  it("accepts valid input and trims the title", () => {
    expect(validateNewRequest({ ...valid, title: "  Fix login  " })).toEqual({ ok: true, value: valid });
  });

  it("accepts titles of 3 and 120 characters, and rejects 2 and 121", () => {
    expect(failing({ ...valid, title: "abc" })).toEqual([]);
    expect(failing({ ...valid, title: "a".repeat(120) })).toEqual([]);
    expect(failing({ ...valid, title: "ab" })).toEqual(["title"]);
    expect(failing({ ...valid, title: "a".repeat(121) })).toEqual(["title"]);
    expect(failing({ ...valid, title: "      " })).toEqual(["title"]);
  });

  it.each([0, 4, 1.5, "1", null])("rejects priority %j", (priority) => {
    expect(failing({ ...valid, priority })).toEqual(["priority"]);
  });

  it.each([0, 6, 2.5, "2", null])("rejects effortPoints %j", (effortPoints) => {
    expect(failing({ ...valid, effortPoints })).toEqual(["effortPoints"]);
  });

  it("rejects an unknown skill and server-owned fields", () => {
    expect(failing({ ...valid, skill: "design" })).toEqual(["skill"]);
    expect(failing({ ...valid, id: "R1", createdAt: "now" })).toEqual(["id", "createdAt"]);
  });

  it("reports every missing field at once", () => {
    expect(failing({})).toEqual(["title", "priority", "skill", "effortPoints"]);
  });

  it.each([null, [], "text", 5])("rejects the non-object body %j", (body) => {
    expect(failing(body)).toEqual(["body"]);
  });
});
