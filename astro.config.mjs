// @ts-check
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import { designTokens } from "./design.mjs";

/**
 * Writes the SHA-256 of every built file to /build-hashes.json. The home page downloads its own files again and
 * compares them with this list, which is the deploy check it describes.
 * @returns {import("astro").AstroIntegration}
 */
function buildHashes() {
  return {
    name: "build-hashes",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const root = fileURLToPath(dir);
        const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith("_"));
        const hashes = files.map((f) => {
          const path = `${f.parentPath}/${f.name}`;
          const url = `/${path.slice(root.length)}`.replace(/\/{2,}/g, "/").replace(/\/index\.html$/, "/");
          return [url, createHash("sha256").update(readFileSync(path)).digest("hex")];
        });
        writeFileSync(`${root}/build-hashes.json`, JSON.stringify(Object.fromEntries(hashes.sort()), null, 1));
      },
    },
  };
}

// Static output only. Add @astrojs/cloudflare when a server feature (form, API) is needed.
export default defineConfig({
  site: "https://portfolio.minjunkim-dev.workers.dev",
  integrations: [buildHashes()],
  vite: { plugins: [designTokens()] },
});
