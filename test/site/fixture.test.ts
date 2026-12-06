import { describe, expect, it } from "vitest";

import { SnapshotSchema } from "../../src/snapshot.js";
import fixture from "../../site/src/data/public-demo.json";

const FORBIDDEN_KEYS = new Set([
  "prompt",
  "response",
  "messages",
  "projectPath",
  "projectName",
  "sessionId",
  "sessionIds",
  "filePath",
  "filePaths",
  "stderr",
  "raw",
]);

function forbiddenEntries(value: unknown, path = "root"): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => forbiddenEntries(entry, `${path}[${index}]`));
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) => [
    ...(FORBIDDEN_KEYS.has(key) ? [`${path}.${key}`] : []),
    ...forbiddenEntries(child, `${path}.${key}`),
  ]);
}

describe("public demo fixture", () => {
  it("validates against the published snapshot schema", () => {
    const result = SnapshotSchema.safeParse(fixture);
    expect(result.success, result.success ? "" : JSON.stringify(result.error.issues)).toBe(true);
  });

  it("keeps identity null", () => {
    expect(fixture.identity).toEqual({ name: null, handle: null });
  });

  it("contains no prompts, raw rows, file paths, or session ids", () => {
    expect(forbiddenEntries(fixture)).toEqual([]);
  });
});
