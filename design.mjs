// Reads the tables in DESIGN.md. That file is the only place design values are written.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DESIGN_PATH = fileURLToPath(new URL("./DESIGN.md", import.meta.url));

/** Rows of the table in the `## title` section. A row that is not `| \`--name\` | ...` is an error, never skipped. */
function rows(md, title) {
  const lines = md.split("\n");
  const start = lines.indexOf(`## ${title}`);
  if (start < 0) throw new Error(`DESIGN.md: 「## ${title}」 절이 없다`);
  const table = [];
  for (let i = start + 1, open = true; i < lines.length && !lines[i].startsWith("## "); i += 1) {
    const text = lines[i].trim();
    if (table.length && !text) open = false; // a blank line ends the table
    if (!text.startsWith("|") && !(table.length && open)) continue;
    if (!open || !/^\|.*\|$/.test(text)) throw new Error(`DESIGN.md:${i + 1}: 표의 줄은 끊기지 않고 |로 시작해 |로 끝나야 한다`);
    table.push({ line: i + 1, text });
  }
  if (table.length && !/^\|(?: *:?-+:? *\|)+$/.test(table[1]?.text)) throw new Error(`DESIGN.md:${table[0].line}: 표의 둘째 줄은 | --- | 꼴이어야 한다`);
  const body = table.slice(2); // header and rule
  if (!body.length) throw new Error(`DESIGN.md:${start + 1}: 「${title}」 표가 비어 있다`);
  return body.map(({ line, text }) => {
    const cells = text.split("|").slice(1, -1).map((c) => c.trim());
    if (!/^`--[a-z][a-z0-9-]*`$/.test(cells[0])) throw new Error(`DESIGN.md:${line}: 첫 칸은 \`--이름\` 꼴이어야 한다`);
    return { line, cells: cells.map((c) => c.replaceAll("`", "")) };
  });
}

export function parseDesign(md) {
  const tokens = new Map();
  const add = (line, name, light, dark) => {
    if (tokens.has(name)) throw new Error(`DESIGN.md:${line}: ${name}이 두 번 나온다`);
    if (!light || !dark) throw new Error(`DESIGN.md:${line}: ${name}의 값이 비어 있다`);
    if (/[;{}<]/.test(light + dark)) throw new Error(`DESIGN.md:${line}: ${name}의 값에 쓸 수 없는 글자가 있다`);
    tokens.set(name, { light, dark, line });
  };
  for (const { line, cells } of rows(md, "색")) {
    for (const value of [cells[1], cells[2]]) {
      if (!/^#[0-9a-f]{6}$/.test(value ?? "")) throw new Error(`DESIGN.md:${line}: ${cells[0]}의 색 "${value ?? ""}"은 #rrggbb 소문자가 아니다`);
    }
    add(line, cells[0], cells[1], cells[2]);
  }
  for (const title of ["글자", "모양"]) {
    for (const { line, cells } of rows(md, title)) add(line, cells[0], cells[1], cells[1]);
  }
  const contrast = rows(md, "대비").map(({ line, cells }) => ({ line, front: cells[0], back: cells[1], min: Number(cells[2]) }));
  return { tokens, contrast };
}

export const loadDesign = () => parseDesign(readFileSync(DESIGN_PATH, "utf8"));

export function toCss({ tokens }) {
  const list = [...tokens];
  const light = list.map(([name, t]) => `  ${name}: ${t.light};`);
  const dark = list.filter(([, t]) => t.dark !== t.light).map(([name, t]) => `    ${name}: ${t.dark};`);
  const tones = list.map(([name]) => /^--tone-(.+?)(?<!-hover)$/.exec(name)?.[1]).filter(Boolean).map((tone) => {
    if (!tokens.has(`--tone-${tone}-hover`)) throw new Error(`DESIGN.md: --tone-${tone}-hover가 없다`);
    return `[data-tone="${tone}"] { --bg: var(--tone-${tone}); --bg-hover: var(--tone-${tone}-hover); }\n`;
  });
  // The font face lives here so that src/ never names a font or a file.
  return `@font-face { font-family: "Minjun Sans"; src: url("/fonts/minjun-sans.woff2") format("woff2"); font-weight: 45 920; font-display: swap; }
:root {\n${light.join("\n")}\n}\n@media (prefers-color-scheme: dark) {\n  :root {\n${dark.join("\n")}\n  }\n}\n${tones.join("")}`;
}

/** Vite plugin: `import "virtual:design.css"` gives the tokens, and saving DESIGN.md reloads the dev page. */
export function designTokens() {
  const id = "virtual:design.css";
  return {
    name: "design-tokens",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return undefined;
      this.addWatchFile(DESIGN_PATH);
      return toCss(loadDesign());
    },
  };
}
