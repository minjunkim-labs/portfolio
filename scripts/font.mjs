// Which characters the site shows, for the font subset in public/fonts. `node scripts/font.mjs` rewrites scripts/font-chars.txt.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const LIST = at("scripts/font-chars.txt");

/** Every character in the sources that a browser can draw. Comments count too; a few spare glyphs cost little. */
export function usedChars() {
  const files = readdirSync(at("src"), { recursive: true }).filter((f) => /\.(astro|ts)$/.test(f));
  const text = files.map((f) => readFileSync(at(`src/${f}`), "utf8")).join("");
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
  return [...new Set([...ascii, ...text, ..."–—‘’“”…·"])].filter((c) => c >= " ").sort().join("");
}

export const missingChars = () => {
  const have = new Set(readFileSync(LIST, "utf8"));
  return [...usedChars()].filter((c) => !have.has(c));
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(LIST, `${usedChars()}\n`);
