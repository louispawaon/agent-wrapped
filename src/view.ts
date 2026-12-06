import { spawn } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { CliError } from "./errors.js";
import { validateSnapshot, type Snapshot } from "./snapshot.js";

const MIME: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

const VIEW_USAGE = `agent-wrapped view — open the local 2026 recap

Usage:
  agent-wrapped view [options]

Options:
  --out <path>   Snapshot path (default: ./wrapped-2026.json)
  --port <n>     Local port (default: random)
  --no-open      Print the URL without opening a browser
  --help         Show this help

The viewer runs on 127.0.0.1 and never uploads the snapshot.`;

export interface ViewServerOptions {
  snapshot: Snapshot;
  webRoot: string;
  port?: number;
  host?: string;
}

export interface ViewServer {
  url: string;
  close: () => Promise<void>;
}

export async function startViewServer(options: ViewServerOptions): Promise<ViewServer> {
  const root = resolve(options.webRoot);
  const index = await stat(join(root, "index.html")).catch(() => null);
  if (index?.isFile() !== true) {
    throw new CliError("The viewer build is missing. Run `npm run build` first.");
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");

    if (url.pathname === "/api/snapshot") {
      response.setHeader("content-type", "application/json; charset=utf-8");
      response.setHeader("cache-control", "no-store");
      response.end(JSON.stringify(options.snapshot));
      return;
    }

    let pathname: string;
    try {
      pathname = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
    } catch {
      response.statusCode = 400;
      response.end("Bad request");
      return;
    }

    const target = resolve(root, `.${pathname}`);
    if (target !== root && !target.startsWith(`${root}${sep}`)) {
      response.statusCode = 403;
      response.end("Forbidden");
      return;
    }

    try {
      const file = await readFile(target);
      response.setHeader("content-type", MIME[extname(target)] ?? "application/octet-stream");
      response.end(file);
    } catch {
      response.statusCode = 404;
      response.end("Not found");
    }
  });

  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 0;
  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolveListen();
    });
  });

  const address = server.address();
  if (address === null || typeof address === "string") {
    server.close();
    throw new CliError("Could not start the viewer.");
  }

  return {
    url: `http://${host}:${address.port}`,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((error) => {
          if (error === undefined) {
            resolveClose();
          } else {
            rejectClose(error);
          }
        });
        server.closeAllConnections();
      }),
  };
}

function portOption(value: string | undefined): number {
  if (value === undefined) {
    return 0;
  }
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new CliError("Port must be an integer between 1 and 65535.");
  }
  return port;
}

function openBrowser(url: string): void {
  const command =
    process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    child.on("error", () => {
      // The URL is printed either way.
    });
    child.unref();
  } catch {
    // The URL is printed either way.
  }
}

export async function runView(argv: string[]): Promise<number> {
  let values: { out?: string; port?: string; "no-open"?: boolean; help?: boolean };
  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: false,
      options: {
        out: { type: "string" },
        port: { type: "string" },
        "no-open": { type: "boolean" },
        help: { type: "boolean" },
      },
      strict: true,
    });
    values = parsed.values;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid arguments.";
    throw new CliError(`${message} Use --help.`);
  }

  if (values.help === true) {
    console.log(VIEW_USAGE);
    return 0;
  }

  const out = resolve(values.out ?? "./wrapped-2026.json");
  const raw = await readFile(out, "utf8").catch(() => {
    throw new CliError(`Snapshot not found: ${out}. Run agent-wrapped first.`);
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new CliError(`Snapshot is not valid JSON: ${out}`);
  }

  const snapshot = validateSnapshot(parsed);
  const webRoot = fileURLToPath(new URL("./web/", import.meta.url));
  const server = await startViewServer({
    snapshot,
    webRoot,
    port: portOption(values.port),
  });

  console.log("");
  console.log(`  Agent Wrapped · ${server.url}`);
  console.log("");
  console.log("  Press Ctrl+C to stop.");
  console.log("");

  if (values["no-open"] !== true) {
    openBrowser(server.url);
  }

  return 0;
}
