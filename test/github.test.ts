import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  detectGithubAccounts,
  githubConfigDirectory,
  parseGithubHosts,
} from "../src/github.js";

const directories: string[] = [];

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })),
  );
});

describe("parseGithubHosts", () => {
  it("reads every login and the active account", () => {
    const accounts = parseGithubHosts(`github.com:
    git_protocol: ssh
    users:
        louispawaon:
            oauth_token: secret-one
        project1of1:
            oauth_token:
    user: project1of1
`);
    expect(accounts).toEqual({
      logins: ["louispawaon", "project1of1"],
      active: "project1of1",
    });
    expect(JSON.stringify(accounts)).not.toContain("secret");
  });

  it("ignores other hosts and missing active accounts", () => {
    expect(
      parseGithubHosts(`github.enterprise.test:
    users:
        work:
    user: work
`),
    ).toEqual({ logins: [], active: null });

    expect(
      parseGithubHosts(`github.com:
    users:
        alice:
    user: gone
`),
    ).toEqual({ logins: ["alice"], active: null });
  });

  it("handles CRLF and comments", () => {
    expect(
      parseGithubHosts(
        "github.com:\r\n    users:\r\n        # disabled: someone\r\n        alice:\r\n    user: alice\r\n",
      ),
    ).toEqual({ logins: ["alice"], active: "alice" });
  });

  it("uses the host-level user when there is no users block", () => {
    expect(parseGithubHosts("github.com:\n    user: alice\n    oauth_token: secret\n")).toEqual({
      logins: ["alice"],
      active: "alice",
    });
  });

  it("ignores nested keys under a login", () => {
    expect(
      parseGithubHosts(`github.com:
    users:
        alice:
            metadata:
            oauth_token:
    user: alice
`),
    ).toEqual({ logins: ["alice"], active: "alice" });
  });
});

describe("githubConfigDirectory", () => {
  it("uses gh's precedence order", () => {
    expect(githubConfigDirectory("win32", { GH_CONFIG_DIR: "/gh" }, "/home")).toBe("/gh");
    expect(
      githubConfigDirectory(
        "win32",
        { XDG_CONFIG_HOME: "/xdg", APPDATA: "C:\\Users\\Ada\\AppData\\Roaming" },
        "/home",
      ),
    ).toBe(join("/xdg", "gh"));
    expect(
      githubConfigDirectory("win32", { APPDATA: "C:\\Users\\Ada\\AppData\\Roaming" }, "/home"),
    ).toBe(join("C:\\Users\\Ada\\AppData\\Roaming", "GitHub CLI"));
    expect(githubConfigDirectory("linux", {}, "/home")).toBe(join("/home", ".config", "gh"));
  });
});

describe("detectGithubAccounts", () => {
  it("returns empty accounts when the config is absent", async () => {
    const directory = await mkdtemp(join(tmpdir(), "agent-wrapped-gh-"));
    directories.push(directory);
    await expect(detectGithubAccounts(directory)).resolves.toEqual({
      logins: [],
      active: null,
    });
  });

  it("reads logins from hosts.yml", async () => {
    const directory = await mkdtemp(join(tmpdir(), "agent-wrapped-gh-"));
    directories.push(directory);
    await writeFile(
      join(directory, "hosts.yml"),
      "github.com:\n    users:\n        alice:\n    user: alice\n",
    );
    await expect(detectGithubAccounts(directory)).resolves.toEqual({
      logins: ["alice"],
      active: "alice",
    });
  });
});
