// Reads the tables in DESIGN.md. That file is the only place design values are written.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DESIGN_PATH = fileURLToPath(new URL("./DESIGN.md", import.meta.url));

/** Table rows (cells without backticks) of the `## title` section, header and rule rows dropped. */
function rows(md, title) {
  const lines = md.split("\n");
  const start = lines.indexOf(`## ${title}`);
  if (start < 0) throw new Error(`DESIGN.md: 「## ${title}」 절이 없다`);
  const out = [];
  for (let i = start + 1; i < lines.length && !lines[i].startsWith("## "); i += 1) {
    if (!lines[i].startsWith("| `--")) continue;
    out.push({ line: i + 1, cells: lines[i].split("|").slice(1, -1).map((c) => c.trim().replaceAll("`", "")) });
  }
  return out;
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
  return `:root {\n${light.join("\n")}\n}\n@media (prefers-color-scheme: dark) {\n  :root {\n${dark.join("\n")}\n  }\n}\n`;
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
