// The site's font is a subset. This prints the characters it needs, and checks what public/fonts/minjun-sans.woff2 really holds.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { brotliDecompressSync } from "node:zlib";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** Every character in the sources that a browser can draw. Comments count too; a few spare glyphs cost little. */
export function usedChars() {
  const files = readdirSync(at("src"), { recursive: true }).filter((f) => /\.(astro|ts)$/.test(f));
  const text = files.map((f) => readFileSync(at(`src/${f}`), "utf8")).join("");
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
  return [...new Set([...ascii, ...text, ..."–—‘’“”…·"])].filter((c) => c >= " ").sort().join("");
}

/** The cmap, name, fvar and STAT tables of a WOFF2 file (https://www.w3.org/TR/WOFF2/#table_dir_format). */
function tables(file) {
  let p = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = file[p++];
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
  };
  const [CMAP, NAME, GLYF, LOCA, FVAR, CUSTOM] = [0, 5, 10, 11, 47, 63];
  const found = {};
  let offset = 0;
  for (let i = file.readUInt16BE(12); i > 0; i -= 1) {
    const flags = file[p++];
    const tag = flags & 63;
    const custom = tag === CUSTOM ? file.toString("latin1", p, (p += 4)) : "";
    let size = base128();
    const isGlyphs = tag === GLYF || tag === LOCA;
    if (isGlyphs ? flags >> 6 !== 3 : flags >> 6 !== 0) size = base128();
    if (tag === CMAP) found.cmap = [offset, offset + size];
    if (tag === NAME) found.name = [offset, offset + size];
    if (tag === FVAR) found.fvar = [offset, offset + size];
    if (custom === "STAT") found.STAT = [offset, offset + size];
    offset += size;
  }
  const data = brotliDecompressSync(file.subarray(p, p + file.readUInt32BE(20)));
  return Object.fromEntries(Object.entries(found).map(([tag, range]) => [tag, data.subarray(...range)]));
}

export function readFont(file = readFileSync(at("public/fonts/minjun-sans.woff2"))) {
  const { cmap, name, fvar, STAT } = tables(file);
  const chars = new Set();
  for (let i = 0; i < cmap.readUInt16BE(2); i += 1) {
    const t = cmap.subarray(cmap.readUInt32BE(8 + 8 * i));
    if (t.readUInt16BE(0) !== 4) continue;
    const segments = t.readUInt16BE(6) / 2;
    for (let s = 0; s < segments; s += 1) {
      const [end, start] = [t.readUInt16BE(14 + 2 * s), t.readUInt16BE(16 + 2 * (segments + s))];
      for (let c = start; c <= end && c < 0xffff; c += 1) chars.add(String.fromCharCode(c));
    }
  }
  const names = Array.from({ length: name.readUInt16BE(2) }, (_, i) => {
    const [id, length, offset] = [6, 8, 10].map((o) => name.readUInt16BE(6 + 12 * i + o));
    const start = name.readUInt16BE(4) + offset;
    return { id, text: name.toString("latin1", start, start + length).replaceAll("\0", "") };
  });
  const axisName = fvar?.readUInt16BE(fvar.readUInt16BE(4) + 18);
  return { chars, names, styled: Boolean(STAT) && names.some(({ id, text }) => id === axisName && text === "Weight") };
}

/** What is wrong with the font file, if anything. Names 1, 4, 6 and 16 are the ones the OFL reserves. */
export function fontErrors({ chars, names, styled } = readFont(), used = usedChars()) {
  const missing = [...used].filter((c) => !chars.has(c));
  const errors = [];
  if (missing.length) errors.push(`글꼴에 없는 글자가 있다(${missing.join("")})`);
  if (names.some(({ id, text }) => [1, 4, 6, 16].includes(id) && /pretendard/i.test(text))) errors.push("글꼴 이름에 Pretendard가 남아 있다. OFL은 고친 글꼴에 원래 이름을 쓰지 못하게 한다");
  if (!styled) errors.push("굵기 축의 이름이나 STAT 표가 없다. 없으면 Safari에서 글자 굵기가 바뀌지 않을 수 있다");
  return errors.map((e) => `public/fonts/minjun-sans.woff2: ${e}. DESIGN.md 「글자」의 방법으로 다시 뽑는다`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(usedChars());
