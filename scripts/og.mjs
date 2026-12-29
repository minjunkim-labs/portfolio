// Draws public/og.png from DESIGN.md values and the home page headline: npm run og
// scripts/og.sha256 records the source and the image it made, so check can tell when the image is stale.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadDesign } from "../design.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const IMAGE = at("public/og.png");
const RECORD = at("scripts/og.sha256");

export function ogHtml({ tokens }, page) {
  const headline = page.match(/<h1>(.*?)<\/h1>/s)?.[1];
  if (!headline) throw new Error("src/pages/index.astro에서 h1을 찾지 못했다");
  const v = (name) => tokens.get(name).light;
  return `<!doctype html><html lang="ko"><style>
  * { box-sizing: border-box; margin: 0; }
  body { height: 630px; padding: 88px 72px 0; border-top: 24px solid ${v("--brand")}; background: ${v("--bg")}; color: ${v("--text")}; font-family: ${v("--font-body")}; word-break: keep-all; }
  p { color: ${v("--muted")}; font-size: 28px; }
  h1 { margin: 36px 0 44px; font-size: 60px; line-height: 1.32; letter-spacing: -0.02em; text-wrap: balance; }
  .nb { white-space: nowrap; }
</style><body><p>김민준 · 엔지니어</p><h1>${headline}</h1><p>portfolio.minjunkim-dev.workers.dev</p></body></html>`;
}

const currentHtml = () => ogHtml(loadDesign(), readFileSync(at("src/pages/index.astro"), "utf8"));
const record = (html) => `${[html, readFileSync(IMAGE)].map((d) => createHash("sha256").update(d).digest("hex")).join("\n")}\n`;

export const ogIsCurrent = () => readFileSync(RECORD, "utf8") === record(currentHtml());

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import("@playwright/test");
  const html = currentHtml();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.screenshot({ path: IMAGE });
  await browser.close();
  writeFileSync(RECORD, record(html));
}
