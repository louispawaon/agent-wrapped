import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

// Only login names are read from the local gh config. Token values are ignored
// and never leave this module; no gh subprocess or network call is made.
const LOGIN = /^([A-Za-z0-9-]+):\s*$/u;
const ACTIVE = /^user:\s*([A-Za-z0-9-]+)\s*$/u;

export interface GithubAccounts {
  logins: string[];
  active: string | null;
}

export function githubConfigDirectory(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
): string {
  if (env.GH_CONFIG_DIR !== undefined && env.GH_CONFIG_DIR !== "") {
    return env.GH_CONFIG_DIR;
  }
  if (env.XDG_CONFIG_HOME !== undefined && env.XDG_CONFIG_HOME !== "") {
    return join(env.XDG_CONFIG_HOME, "gh");
  }
  if (platform === "win32" && env.APPDATA !== undefined && env.APPDATA !== "") {
    return join(env.APPDATA, "GitHub CLI");
  }
  return join(home, ".config", "gh");
}

export function parseGithubHosts(text: string): GithubAccounts {
  const logins: string[] = [];
  let active: string | null = null;
  let inGithub = false;
  let usersIndent: number | null = null;
  let loginIndent: number | null = null;

  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) {
      continue;
    }
    const indent = raw.length - raw.trimStart().length;
    if (indent === 0) {
      inGithub = line === "github.com:";
      usersIndent = null;
      loginIndent = null;
      continue;
    }
    if (!inGithub) {
      continue;
    }
    if (line === "users:") {
      usersIndent = indent;
      loginIndent = null;
      continue;
    }
    if (usersIndent !== null) {
      if (indent > usersIndent) {
        loginIndent ??= indent;
        if (indent === loginIndent && !line.startsWith("oauth_token:")) {
          const match = LOGIN.exec(line);
          if (match !== null) {
            const login = match[1] ?? "";
            if (login !== "" && !logins.includes(login)) {
              logins.push(login);
            }
          }
        }
        continue;
      }
      usersIndent = null;
      loginIndent = null;
    }
    const match = ACTIVE.exec(line);
    if (match !== null) {
      active = match[1] ?? null;
    }
  }

  if (logins.length === 0 && active !== null) {
    logins.push(active);
  }
  return { logins, active: logins.includes(active ?? "") ? active : null };
}

export async function detectGithubAccounts(
  directory: string = githubConfigDirectory(),
): Promise<GithubAccounts> {
  const text = await readFile(join(directory, "hosts.yml"), "utf8").catch(() => null);
  return text === null ? { logins: [], active: null } : parseGithubHosts(text);
}
