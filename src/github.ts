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

function configDirectory(): string {
  const override = process.env.GH_CONFIG_DIR;
  if (override !== undefined && override !== "") {
    return override;
  }
  if (process.platform === "win32") {
    return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "GitHub CLI");
  }
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "gh");
}

export function parseGithubHosts(text: string): GithubAccounts {
  const logins: string[] = [];
  let active: string | null = null;
  let inGithub = false;
  let usersIndent: number | null = null;

  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) {
      continue;
    }
    const indent = raw.length - raw.trimStart().length;
    if (indent === 0) {
      inGithub = line === "github.com:";
      usersIndent = null;
      continue;
    }
    if (!inGithub) {
      continue;
    }
    if (line === "users:") {
      usersIndent = indent;
      continue;
    }
    if (usersIndent !== null) {
      if (indent > usersIndent) {
        if (line.startsWith("oauth_token:")) {
          continue;
        }
        const match = LOGIN.exec(line);
        if (match !== null) {
          const login = match[1] ?? "";
          if (login !== "" && !logins.includes(login)) {
            logins.push(login);
          }
        }
        continue;
      }
      usersIndent = null;
    }
    const match = ACTIVE.exec(line);
    if (match !== null) {
      active = match[1] ?? null;
    }
  }

  return { logins, active: logins.includes(active ?? "") ? active : null };
}

export async function detectGithubAccounts(
  directory: string = configDirectory(),
): Promise<GithubAccounts> {
  const text = await readFile(join(directory, "hosts.yml"), "utf8").catch(() => null);
  return text === null ? { logins: [], active: null } : parseGithubHosts(text);
}
