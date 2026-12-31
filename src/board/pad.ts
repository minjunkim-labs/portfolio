// The field for a name: 80 x 40 small discs in the place of 40 x 20 discs of the board, because longer names need more of them to be read.
// A visitor draws on it or types, and only this picture of the name travels between the two screens.
import type { Face, Fine } from "./frame.ts";

/** How much of the board the field takes. */
export const PAD_COLS = 40;
export const PAD_ROWS = 20;
/** The small discs on it, two by two in the place of one. */
export const FINE_COLS = PAD_COLS * 2;
export const FINE_ROWS = PAD_ROWS * 2;
export type Bits = Uint8Array;
export const blank = (): Bits => new Uint8Array(FINE_COLS * FINE_ROWS);
/** The name as a part of a board, with the corner of the field at this disc. Nothing for an empty one: the board then keeps its own discs. */
export const onBoard = (bits: Bits, x: number, y: number, face: Face): Fine[] => (bits.includes(1) ? [{ x, y, cols: FINE_COLS, rows: FINE_ROWS, data: bits.map((on) => on * face) }] : []);

/** How long the picture is when it is sent: six discs a letter. */
export const PACKED = Math.ceil((FINE_COLS * FINE_ROWS) / 6);
/** The alphabet of base64url. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export function pack(bits: Bits) {
  let text = "";
  for (let i = 0; i < PACKED; i += 1) {
    let value = 0;
    for (let b = 0; b < 6; b += 1) value = value * 2 + (bits[i * 6 + b] ?? 0);
    text += LETTERS[value];
  }
  return text;
}
/** Null for anything that `pack` could not have made. */
export function unpack(text: unknown): Bits | null {
  if (typeof text !== "string" || text.length !== PACKED || !/^[\w-]+$/.test(text)) return null;
  const bits = blank();
  [...text].forEach((letter, i) => {
    const value = LETTERS.indexOf(letter);
    for (let b = 0; b < 6; b += 1) if (i * 6 + b < bits.length) bits[i * 6 + b] = (value >> (5 - b)) & 1;
  });
  return bits;
}

/** A stroke three small discs wide from one point to another, in discs of the board from the corner of the field. */
export function stroke(bits: Bits, from: readonly [number, number], to: readonly [number, number]) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 4));
  for (let i = 0; i <= steps; i += 1) {
    const [x, y] = [(from[0] + ((to[0] - from[0]) * i) / steps) * 2, (from[1] + ((to[1] - from[1]) * i) / steps) * 2];
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      const [c, r] = [Math.floor(x) + dx, Math.floor(y) + dy];
      if (c >= 0 && r >= 0 && c < FINE_COLS && r < FINE_ROWS) bits[r * FINE_COLS + c] = 1;
    }
  }
}

/** The most that the input fields take. What is longer than the board can show is told, not squeezed (`fit`). */
export const LONGEST = 40;
/** The smallest letters that can still be read, in small discs from line to line: a Hangul syllable with a final consonant needs about this many. */
export const SMALLEST = 13;
const LEADING = 1.12;
/** Letters only: a pictograph becomes a blot in one color. */
const PICTOGRAPHS = /\p{Extended_Pictographic}|[\u200d\ufe0f\u20e3\u{1f3fb}-\u{1f3ff}\u{1f1e6}-\u{1f1ff}]/gu;
export const letters = (text: string) => text.normalize("NFC").replace(PICTOGRAPHS, " ").replace(/\s+/g, " ").trim();

export type Fit = { lines: string[]; /** Small discs. */ size: number };
/** One line or two, whichever makes the letters larger. A break inside a word has to be worth it. */
function set(text: string, width: (text: string) => number): Fit {
  const all = [...text];
  let best = { lines: [text], size: 0, worth: 0 };
  for (let cut = 0; cut < all.length; cut += 1) {
    const lines = cut ? [all.slice(0, cut).join("").trim(), all.slice(cut).join("").trim()] : [text];
    if (lines.includes("")) continue;
    const size = Math.min((FINE_COLS - 1) / Math.max(...lines.map(width)), (FINE_ROWS - 1) / (0.95 + LEADING * (lines.length - 1)));
    const worth = size * (cut && all[cut] !== " " && all[cut - 1] !== " " ? 0.75 : 1);
    if (worth > best.worth * 1.02) best = { lines, size, worth };
  }
  return best;
}
/** How a name stands on the field, and which part of it. What would become too small to read stays away: whole words from the end, or letters of a single word. `width`: of a text, in heights of its letters. */
export function fit(name: string, width: (text: string) => number): Fit & { shown: string } {
  let shown = name;
  for (;;) {
    const best = set(shown, width);
    if (best.size >= SMALLEST || shown.length < 2) return { ...best, shown };
    const space = shown.lastIndexOf(" ");
    shown = space > 0 ? shown.slice(0, space) : [...shown].slice(0, -1).join("");
  }
}

type Canvas = { width: number; height: number; getContext(kind: "2d", options?: { willReadFrequently: boolean }): CanvasRenderingContext2D | null };
/** What is on the field, and which part of the text that is. */
export type Written = { name: Bits; shown: string; /** The text without its pictographs. */ text: string };
/** Written letters as discs: drawn large, then a disc for every place that is covered enough. */
export function textBits(input: string, make: (width: number, height: number) => Canvas, font: string): Written {
  const name = blank();
  const text = letters(input);
  if (!text) return { name, shown: "", text };
  const FINE = 8;
  const [wide, high] = [FINE_COLS * FINE, FINE_ROWS * FINE];
  const ctx = make(wide, high).getContext("2d", { willReadFrequently: true })!;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const draw = (size: number) => (ctx.font = `600 ${size}px ${font}`);
  draw(100);
  const { lines, size, shown } = fit(text, (part) => ctx.measureText(part).width / 100);
  /** The height of all lines, and how far the first one reaches up. A font may need more room than expected. */
  const box = (px: number) => {
    draw(px);
    const [first, last] = [ctx.measureText(lines[0]!), ctx.measureText(lines.at(-1)!)];
    return { up: first.actualBoundingBoxAscent, all: first.actualBoundingBoxAscent + last.actualBoundingBoxDescent + px * LEADING * (lines.length - 1) };
  };
  let px = size * FINE;
  px *= Math.min(1, ((FINE_ROWS - 1) * FINE) / box(px).all);
  const { up, all } = box(px);
  // A small disc of play in both directions: the place where most discs are clearly covered or clearly free reads best.
  let best = -1;
  for (let shift = 0; shift < FINE; shift += 2) for (let down = 0; down < FINE; down += 2) {
    ctx.clearRect(0, 0, wide, high);
    lines.forEach((line, i) => ctx.fillText(line, wide / 2 + shift - FINE / 2, (high - all) / 2 + up + i * px * LEADING + down - FINE / 2));
    const { data } = ctx.getImageData(0, 0, wide, high);
    const cover = new Float32Array(name.length);
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) cover[Math.floor(y / FINE) * FINE_COLS + Math.floor(x / FINE)]! += data[(y * wide + x) * 4 + 3]! / 255 / FINE / FINE;
    const clear = cover.reduce((sum, c) => sum + (c - 0.45) ** 2 * (c > 0.02 ? 1 : 0), 0);
    if (clear <= best) continue;
    best = clear;
    cover.forEach((c, i) => (name[i] = c > 0.45 ? 1 : 0));
  }
  return { name, shown, text };
}
/** What a visitor has to know about the picture of their name, or "". */
export const remark = (input: string, { shown, text }: Written) =>
  !input.trim() || (shown === text && text === input.normalize("NFC").replace(/\s+/g, " ").trim())
    ? ""
    : !text
      ? "그림 문자는 보드에 나오지 않습니다. 글자로 써 주세요."
      : shown === text
        ? "그림 문자는 빼고 보드에 나옵니다."
        : `이름이 길어서 보드에는 「${shown}」까지만 나옵니다.`;
