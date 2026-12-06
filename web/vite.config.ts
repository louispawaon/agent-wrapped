import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = dirname(fileURLToPath(import.meta.url));
const repo = resolve(root, "..");

export default defineConfig({
  root,
  plugins: [
    react(),
    {
      name: "wrapped-snapshot",
      configureServer(server) {
        server.middlewares.use("/api/snapshot", async (_request, response) => {
          try {
            const body = await readFile(resolve(repo, "wrapped-2026.json"), "utf8");
            response.setHeader("content-type", "application/json; charset=utf-8");
            response.end(body);
          } catch {
            response.statusCode = 404;
            response.end("{}");
          }
        });
      },
    },
  ],
  resolve: {
    alias: [{ find: /^@core\//, replacement: `${resolve(repo, "dist")}/` }],
  },
  build: {
    outDir: resolve(repo, "dist/web"),
    emptyOutDir: true,
  },
});
