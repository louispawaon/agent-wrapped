import { describe, expect, it } from "vitest";

import { isInteractive } from "../src/cli.js";

const tty = { isTTY: true };

describe("isInteractive", () => {
  it("requires both streams to be terminals", () => {
    expect(isInteractive(tty, tty, {})).toBe(true);
    expect(isInteractive({ isTTY: false }, tty, {})).toBe(false);
    expect(isInteractive(tty, { isTTY: false }, {})).toBe(false);
  });

  it("treats CI as non-interactive unless explicitly false", () => {
    for (const value of ["1", "true", "TRUE"]) {
      expect(isInteractive(tty, tty, { CI: value })).toBe(false);
    }
    for (const value of ["", "0", "false", "FALSE"]) {
      expect(isInteractive(tty, tty, { CI: value })).toBe(true);
    }
  });
});
