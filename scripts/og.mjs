// Draws public/og.png from DESIGN.md values and the home page motto: npm run og
// scripts/og.sha256 records the source and the image it made, so check can tell when the image is stale.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadDesign } from "../design.mjs";
import { Frame, toPaths } from "../src/board/frame.ts";
import { nameScene } from "../src/board/scenes.ts";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const IMAGE = at("public/og.png");
const RECORD = at("scripts/og.sha256");
const FONT = "public/fonts/minjun-sans.woff2";

/** The name on the board, with the motto under it. The record leaves the font out, since it changes with every new character on the site. */
export function ogHtml({ tokens }, page, font = "") {
  const headline = page.match(/<p class="motto">(.*?)<\/p>/s)?.[1];
  if (!headline) throw new Error("src/pages/index.astro에서 class가 motto인 문장을 찾지 못했다");
  const v = (name) => tokens.get(name).light;
  const frame = new Frame();
  nameScene.draw(frame);
  const line = (color, d) => `<path stroke="${color}" d="${d}"/>`;
  const rows = Array.from({ length: frame.rows }, (_, y) => `M0 ${y}h${frame.cols - 1 + 0.01}`).join("");
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><style>
  @font-face { font-family: "Minjun Sans"; src: url("${font}"); font-weight: 45 920; }
  * { box-sizing: border-box; margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: ${v("--board")}; color: ${v("--on-board")}; font-family: ${v("--font-body").replaceAll('"', "'")}; word-break: keep-all; }
  svg { position: absolute; left: 0; top: -85px; width: 1200px; height: 800px; fill: none; stroke-width: 0.86; stroke-linecap: round; stroke-dasharray: 0 1; }
  div { position: absolute; left: 72px; bottom: 54px; }
  h1 { font-size: 50px; font-weight: 800; line-height: 1.15; letter-spacing: -0.04em; }
  h1 span { display: inline-block; }
  p { margin-top: 14px; font-size: 27px; font-weight: 500; color: ${v("--board-muted")}; }
</style><body><svg viewBox="-0.5 -0.5 ${frame.cols} ${frame.rows}">${line(v("--disc-off"), rows)}${line(v("--brand"), toPaths(frame).on)}</svg><div><h1>${headline}</h1><p>iOS·React Native 모바일 엔지니어</p></div></body></html>`;
}

const currentHtml = (font) => ogHtml(loadDesign(), readFileSync(at("src/pages/index.astro"), "utf8"), font);
const record = (html) => `${[html, readFileSync(IMAGE)].map((d) => createHash("sha256").update(d).digest("hex")).join("\n")}\n`;

export const ogIsCurrent = () => readFileSync(RECORD, "utf8") === record(currentHtml());

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(currentHtml(`data:font/woff2;base64,${readFileSync(at(FONT)).toString("base64")}`));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: IMAGE });
  await browser.close();
  writeFileSync(RECORD, record(currentHtml()));
}
