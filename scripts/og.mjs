// Draws public/og.png from DESIGN.md colors and the home page headline. Run after either changes: npm run og
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { loadDesign, toCss } from "../design.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const headline = readFileSync(at("src/pages/index.astro"), "utf8").match(/<h1>(.*?)<\/h1>/s)?.[1];
if (!headline) throw new Error("src/pages/index.astro에서 h1을 찾지 못했다");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
await page.setContent(`<!doctype html><html lang="ko"><style>${toCss(loadDesign())}
  * { box-sizing: border-box; margin: 0; }
  body { height: 630px; padding: 88px 72px 0; border-top: 24px solid var(--brand); background: var(--bg); color: var(--text); font-family: var(--font-body); word-break: keep-all; }
  p { color: var(--muted); font-size: 28px; }
  h1 { margin: 36px 0 44px; font-size: 60px; line-height: 1.32; letter-spacing: -0.02em; text-wrap: balance; }
  .nb { white-space: nowrap; }
</style><body><p>김민준 · 엔지니어</p><h1>${headline}</h1><p>portfolio.minjunkim-dev.workers.dev</p></body></html>`);
await page.screenshot({ path: at("public/og.png") });
await browser.close();
