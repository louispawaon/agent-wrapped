import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vite";

const root = dirname(fileURLToPath(import.meta.url));
const repo = resolve(root, "..");

export default defineConfig({
  root,
  resolve: {
    alias: [{ find: /^@core\//, replacement: `${resolve(repo, "dist")}/` }],
  },
  build: {
    outDir: resolve(repo, "dist-site"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        privacy: resolve(root, "privacy/index.html"),
        terms: resolve(root, "terms/index.html"),
        notFound: resolve(root, "404.html"),
      },
    },
  },
});
