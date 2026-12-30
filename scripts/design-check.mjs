// Fails when a color pair is hard to read, or when src/ writes a design value that belongs in DESIGN.md.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadDesign } from "../design.mjs";
import { fontErrors } from "./font.mjs";
import { ogIsCurrent } from "./og.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const HEX = /^#[0-9a-f]{6}$/;
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Every CSS named color.
const COLOR_NAMES =
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen";
const RAW_COLOR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\\(|(?<![\\w-])(?:${COLOR_NAMES.replaceAll(" ", "|")})(?![\\w(-])`, "i");
const NOT_COLOR = /^(?:font|content$|grid|animation|transition|view-transition|will-change)/;

const blank = (text) => text.replace(/[^\n]/g, " ");

/** The CSS parts of a file (style blocks, style="" and SVG paint attributes), at their original offsets. */
function cssParts(path, text) {
  if (path.endsWith(".css")) return [{ start: 0, css: text }];
  if (!path.endsWith(".astro")) return [];
  const parts = [...text.matchAll(/(<style\b[^>]*>)([\s\S]*?)<\/style>/g)].map((m) => ({ start: m.index + m[1].length, css: m[2] }));
  for (const m of text.matchAll(/(\sstyle=(["']))([\s\S]*?)\2/g)) parts.push({ start: m.index + m[1].length, css: m[3] });
  for (const m of text.matchAll(/\s(fill|stroke|stop-color|font-size|font-family)=(["'])([^"']*)\2/g)) parts.push({ start: m.index + 1, css: `${m[1]}: ${m[3]}` });
  return parts;
}

/** What to do instead when one declaration writes a value by hand, or undefined when it is fine. */
function rawValue(prop, value) {
  if (prop.startsWith("--")) return "변수는 여기서 정하지 않고 DESIGN.md 표에 적는다";
  const only = (token) => value.split(/[\s/]+/).every((v) => v === "inherit" || v === "0" || token.test(v));
  if (prop === "font" && value !== "inherit") return "font 축약형 대신 --fs-*와 --font-*를 쓴다";
  if (prop === "font-size" && !/^(?:inherit|var\(--fs-[\w-]+\))$/.test(value)) return "글자 크기는 DESIGN.md 「글자」 표의 --fs-* 로 쓴다";
  if (prop === "font-family" && !/^(?:inherit|var\(--font-[\w-]+\))$/.test(value)) return "글꼴은 --font-body나 --font-mono로 쓴다";
  if (/^border(?:-[a-z]+)*-radius$/.test(prop) && !only(/^var\(--radius[\w-]*\)$/)) return "모서리는 DESIGN.md 「모양」 표의 --radius* 로 쓴다";
  if (!NOT_COLOR.test(prop) && RAW_COLOR.test(value.replace(/url\([^)]*\)|--[\w-]+|"[^"]*"|'[^']*'/g, ""))) return "색은 DESIGN.md 「색」 표의 이름으로 쓴다";
  return undefined;
}

export function designErrors({ tokens, contrast }, files) {
  const errors = [];
  for (const { line, front, back, min } of contrast) {
    const [f, b] = [tokens.get(front), tokens.get(back)];
    if (!f || !b || !(min >= 3) || ![f, b].every((t) => HEX.test(t.light) && HEX.test(t.dark))) {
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
    if (path.endsWith(".astro")) {
      for (const m of text.matchAll(/\s(?:style|fill|stroke|stop-color|font-size|font-family)=[{`]/g)) errors.push(`${at(m.index + 1)}: "${m[0].trim()}" 식으로 만든 스타일은 점검할 수 없다. <style>에 클래스로 쓴다`);
    }
    for (const { start, css } of cssParts(path, text)) {
      const clean = css.replace(/\/\*[\s\S]*?\*\//g, blank);
      // A declaration ends at ; or }. Text that runs into { is a selector.
      for (const m of clean.matchAll(/(?<=^|[;{}])(\s*)(-{0,2}[a-z][\w-]*)\s*:([^;{}]*)(?=[;}]|$)/gi)) {
        const value = m[3].replace(/!important\s*$/i, "").trim();
        const help = rawValue(m[2].toLowerCase().startsWith("--") ? m[2] : m[2].toLowerCase(), value);
        if (help) errors.push(`${at(start + m.index + m[1].length)}: "${m[2]}: ${value}" ${help}`);
      }
    }
    for (const m of text.matchAll(/var\((--[\w-]+)/g)) {
      used.add(m[1]);
      if (!tokens.has(m[1])) errors.push(`${at(m.index)}: ${m[1]}은 DESIGN.md에 없다`);
    }
  }
  for (const [path, text] of files) {
    for (const m of text.matchAll(/\btone: "([\w-]+)"/g)) {
      if (!tokens.has(`--tone-${m[1]}`)) errors.push(`${path}: --tone-${m[1]}은 DESIGN.md에 없다`);
      for (const end of ["", "-hover"]) used.add(`--tone-${m[1]}${end}`);
    }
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
    errors.push(...fontErrors());
    if (!ogIsCurrent()) errors.push("public/og.png: 공유 이미지가 지금 제목이나 색과 다르다. npm run og로 다시 만든다");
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
