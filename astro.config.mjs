// @ts-check
import { defineConfig } from "astro/config";
import { designTokens } from "./design.mjs";

// Static output only. Add @astrojs/cloudflare when a server feature (form, API) is needed.
export default defineConfig({ site: "https://portfolio.minjunkim-dev.workers.dev", vite: { plugins: [designTokens()] } });
