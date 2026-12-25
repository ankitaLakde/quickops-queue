"use client";

import { useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/client";
import { SKILLS, type QueueRequest } from "@/lib/types";
import { validateNewRequest, type FieldErrors } from "@/lib/validation";

const EMPTY = { title: "", priority: "2", skill: "api", effortPoints: "1" };

export function RequestForm({ onCreated }: { onCreated: (request: QueueRequest) => Promise<void> }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (name: keyof typeof EMPTY) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [name]: event.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure("");
    const result = validateNewRequest({
      title: values.title,
      priority: Number(values.priority),
      skill: values.skill,
      effortPoints: Number(values.effortPoints),
    });
    if (!result.ok) return setErrors(result.errors);

    setErrors({});
    setSaving(true);
    try {
      const { request } = await api<{ request: QueueRequest }>("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      setValues(EMPTY);
      await onCreated(request);
    } catch (error) {
      if (error instanceof ApiError) setErrors(error.fields);
      setFailure(error instanceof Error ? error.message : "The request was not added.");
    } finally {
      setSaving(false);
    }
  }

  const invalid = (name: string) => ({
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const errorFor = (name: string) =>
    errors[name] && (
      <span className="field-error" id={`${name}-error`} role="alert">
        {errors[name]}
      </span>
    );

  return (
    <form className="request-form" onSubmit={submit} noValidate aria-labelledby="form-title">
      <h2 id="form-title">Add a request</h2>

      <label className="wide">
        Title
        <input value={values.title} onChange={set("title")} {...invalid("title")} />
        {errorFor("title")}
      </label>
      <label>
        Priority
        <select value={values.priority} onChange={set("priority")} {...invalid("priority")}>
          <option value="1">1 High</option>
          <option value="2">2 Medium</option>
          <option value="3">3 Low</option>
        </select>
        {errorFor("priority")}
      </label>
      <label>
        Skill
        <select value={values.skill} onChange={set("skill")} {...invalid("skill")}>
          {SKILLS.map((skill) => (
            <option key={skill}>{skill}</option>
          ))}
        </select>
        {errorFor("skill")}
      </label>
      <label>
        Effort (1 to 5)
        <input
          type="number"
          min={1}
          max={5}
          value={values.effortPoints}
          onChange={set("effortPoints")}
          {...invalid("effortPoints")}
        />
        {errorFor("effortPoints")}
      </label>

      <button type="submit" className="secondary" disabled={saving}>
        {saving ? "Adding…" : "Add request"}
      </button>
      {failure && (
        <p className="field-error wide" role="alert">
          {failure}
        </p>
      )}
    </form>
  );
}
