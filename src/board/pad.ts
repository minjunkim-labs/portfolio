// The field for a name: 40 x 20 discs. A visitor draws on it or types, and only this picture of the name travels between the two screens.
export const PAD_COLS = 40;
export const PAD_ROWS = 20;
export type Bits = Uint8Array;
export const blank = (): Bits => new Uint8Array(PAD_COLS * PAD_ROWS);
/** How long the picture is when it is sent. */
export const PACKED = 134;

/** Six discs a letter, in the alphabet of base64url. */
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
  if (typeof text !== "string" || !/^[\w-]{134}$/.test(text)) return null;
  const bits = blank();
  [...text].forEach((letter, i) => {
    const value = LETTERS.indexOf(letter);
    for (let b = 0; b < 6; b += 1) if (i * 6 + b < bits.length) bits[i * 6 + b] = (value >> (5 - b)) & 1;
  });
  return bits;
}

/** A stroke two discs wide from one point to another. */
export function stroke(bits: Bits, from: readonly [number, number], to: readonly [number, number]) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) * 2));
  for (let i = 0; i <= steps; i += 1) {
    const [x, y] = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps];
    for (const dy of [-0.5, 0.5]) for (const dx of [-0.5, 0.5]) {
      const [c, r] = [Math.floor(x + dx), Math.floor(y + dy)];
      if (c >= 0 && r >= 0 && c < PAD_COLS && r < PAD_ROWS) bits[r * PAD_COLS + c] = 1;
    }
  }
}

type Canvas = { width: number; height: number; getContext(kind: "2d"): CanvasRenderingContext2D | null };
/** The longest name, in letters. */
export const LONGEST = 12;
/** Written letters as discs: drawn large, then a disc for every place that is covered enough. */
export function textBits(text: string, make: (width: number, height: number) => Canvas, font: string): Bits {
  const bits = blank();
  const words = text.trim().slice(0, LONGEST);
  if (!words) return bits;
  const FINE = 8;
  // Half a disc of play in both directions: the place where most discs are clearly covered or clearly free reads best.
  const ctx = make(PAD_COLS * FINE, PAD_ROWS * FINE).getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const set = (size: number) => (ctx.font = `600 ${size * FINE}px ${font}`);
  let size = 19;
  for (; size > 5; size -= 0.5) {
    set(size);
    const m = ctx.measureText(words);
    if (m.width <= (PAD_COLS - 1) * FINE && m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= (PAD_ROWS - 2) * FINE) break;
  }
  const m = ctx.measureText(words);
  const middle = (PAD_ROWS * FINE + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  let best = -1;
  for (let shift = 0; shift < FINE; shift += 2) for (let down = 0; down < FINE; down += 2) {
    ctx.clearRect(0, 0, PAD_COLS * FINE, PAD_ROWS * FINE);
    ctx.fillText(words, (PAD_COLS * FINE) / 2 + shift - FINE / 2, middle + down - FINE / 2);
    const { data } = ctx.getImageData(0, 0, PAD_COLS * FINE, PAD_ROWS * FINE);
    const cover = new Float32Array(bits.length);
    for (let y = 0; y < PAD_ROWS * FINE; y += 1) for (let x = 0; x < PAD_COLS * FINE; x += 1) cover[Math.floor(y / FINE) * PAD_COLS + Math.floor(x / FINE)]! += data[(y * PAD_COLS * FINE + x) * 4 + 3]! / 255 / FINE / FINE;
    const clear = cover.reduce((sum, c) => sum + (c - 0.45) ** 2 * (c > 0.02 ? 1 : 0), 0);
    if (clear <= best) continue;
    best = clear;
    cover.forEach((c, i) => (bits[i] = c > 0.45 ? 1 : 0));
  }
  return bits;
}
