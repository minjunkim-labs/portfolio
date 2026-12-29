// Fails when a color pair is hard to read, or when src/ writes a design value that belongs in DESIGN.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadDesign } from "../design.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const COLOR_WORDS = "white|black|gray|grey|red|orange|yellow|green|teal|cyan|aqua|blue|navy|purple|pink|brown";
// [pattern whose match is the offending value, what to do instead]
const RAW = [
  [/#[0-9a-fA-F]{3,8}\b(?=\s*[;,)"'\s])(?<!href="#[\w-]*)/g, "색은 DESIGN.md 「색」 표의 이름으로 쓴다"],
  [/\b(?:rgb|hsl|oklch|oklab|lab|lch|color-mix)a?\(/g, "색은 DESIGN.md 「색」 표의 이름으로 쓴다"],
  [new RegExp(`(?:color|background|border[\\w-]*|outline|fill|stroke):[^;{}]*\\b(?:${COLOR_WORDS})\\b`, "g"), "색은 DESIGN.md 「색」 표의 이름으로 쓴다"],
  [/font-size:(?!\s*var\(--fs-)[^;}]+/g, "글자 크기는 DESIGN.md 「글자」 표의 --fs-* 로 쓴다"],
  [/font-family:(?!\s*(?:var\(--font-|inherit))[^;}]+/g, "글꼴은 --font-body나 --font-mono로 쓴다"],
  [/\bfont:(?!\s*inherit\b)[^;}]+/g, "font 축약형 대신 --fs-*와 --font-*를 쓴다"],
  [/border-radius:(?!\s*var\(--radius)[^;}]+/g, "모서리는 DESIGN.md 「모양」 표의 --radius* 로 쓴다"],
];

export function designErrors({ tokens, contrast }, files) {
  const errors = [];
  for (const { line, front, back, min } of contrast) {
    const [f, b] = [tokens.get(front), tokens.get(back)];
    if (!f || !b || !(min >= 3)) {
      errors.push(`DESIGN.md:${line}: 대비 줄의 이름이나 최소값이 잘못됐다(${front}, ${back})`);
      continue;
    }
    for (const [theme, label] of [["light", "밝은"], ["dark", "어두운"]]) {
      const value = ratio(f[theme], b[theme]);
      if (value < min) errors.push(`DESIGN.md:${f.line}: ${label} 화면에서 ${front}와 ${back}의 대비가 ${value.toFixed(2)}:1이다. ${min}:1 이상이어야 한다`);
    }
  }
  const used = new Set();
  for (const [path, text] of files) {
    const at = (index) => `${path}:${text.slice(0, index).split("\n").length}`;
    for (const [pattern, help] of RAW) for (const m of text.matchAll(pattern)) errors.push(`${at(m.index)}: "${m[0].trim()}" ${help}`);
    for (const m of text.matchAll(/var\((--[\w-]+)/g)) {
      used.add(m[1]);
      if (!tokens.has(m[1])) errors.push(`${at(m.index)}: ${m[1]}은 DESIGN.md에 없다`);
    }
    for (const m of text.matchAll(/^\s*(--[\w-]+)\s*:/gm)) errors.push(`${at(m.index)}: ${m[1]}은 여기서 정하지 않고 DESIGN.md 표에 적는다`);
  }
  for (const [name, { line }] of tokens) if (!used.has(name)) errors.push(`DESIGN.md:${line}: ${name}을 쓰는 곳이 없다. 지우거나 쓴다`);
  return errors;
}

export function sourceFiles(dir = join(ROOT, "src")) {
  return readdirSync(dir, { recursive: true })
    .filter((f) => /\.(astro|css|ts)$/.test(f))
    .sort()
    .map((f) => [`src/${f}`, readFileSync(join(dir, f), "utf8")]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let errors;
  try {
    errors = designErrors(loadDesign(), sourceFiles());
    if (!readFileSync(join(ROOT, "AGENTS.md"), "utf8").includes("](DESIGN.md)")) errors.push("AGENTS.md: DESIGN.md를 먼저 읽으라는 줄이 없다");
  } catch (error) {
    errors = [error.message];
  }
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log("DESIGN.md 점검 통과");
}
