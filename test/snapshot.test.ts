import { describe, expect, it } from "vitest";

import { validateSnapshot } from "../src/snapshot.js";
import { validSnapshot } from "./helpers.js";

describe("validateSnapshot", () => {
  it("accepts a valid snapshot", () => {
    expect(validateSnapshot(validSnapshot()).persona.id).toBe("mixer");
  });

  it("accepts a legacy handle without a name", () => {
    const snapshot = structuredClone(validSnapshot());
    snapshot.identity = { name: null, handle: "ada" };
    expect(validateSnapshot(snapshot).identity.handle).toBe("ada");
  });

  it("rejects impossible calendar dates", () => {
    for (const value of ["2026-00-01", "2026-02-30"]) {
      const snapshot = structuredClone(validSnapshot());
      snapshot.period.start = value;
      expect(() => validateSnapshot(snapshot)).toThrow(/period\.start/u);
    }
  });
});
