// Makes a QR code, small enough for the board: an address in capitals (alphanumeric mode), version 3 or 4, one block.
// Written out here because the site has no runtime dependency. Standard: ISO/IEC 18004.

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
/** Version, level bits, data and check codewords. The strongest that has room is taken. */
const KINDS = [
  { version: 3, level: 0b00, data: 44, check: 26 },
  { version: 3, level: 0b01, data: 55, check: 15 },
  { version: 4, level: 0b01, data: 80, check: 20 },
] as const;

// Arithmetic of the check codewords: GF(256) with 0x11d.
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, v = 1; i < 255; i += 1) {
  EXP[i] = EXP[i + 255] = v;
  LOG[v] = i;
  v = v & 128 ? (v << 1) ^ 0x11d : v << 1;
}
export const times = (a: number, b: number) => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0);

function checkWords(data: number[], count: number) {
  let generator = [1];
  for (let i = 0; i < count; i += 1) {
    const next = [...generator, 0];
    generator.forEach((g, j) => (next[j + 1]! ^= times(g, EXP[i]!)));
    generator = next;
  }
  const rest = [...data, ...Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i += 1) {
    const lead = rest[i]!;
    if (lead) generator.forEach((g, j) => (rest[i + j]! ^= times(g, lead)));
  }
  return rest.slice(data.length);
}

function words(text: string, room: number) {
  const bits: number[] = [];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
  };
  put(0b0010, 4);
  put(text.length, 9);
  for (let i = 0; i < text.length; i += 2) {
    const [a, b] = [CHARS.indexOf(text[i]!), i + 1 < text.length ? CHARS.indexOf(text[i + 1]!) : -1];
    if (b < 0) put(a, 6);
    else put(a * 45 + b, 11);
  }
  if (bits.length > room * 8) return null;
  put(0, Math.min(4, room * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) out.push(Number.parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; out.length < room; pad ^= 0xec ^ 0x11) out.push(pad);
  return out;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** How hard a picture is to read, by the four rules of the standard. */
function penalty(dark: boolean[][]) {
  const n = dark.length;
  let sum = 0;
  let count = 0;
  const lines = [...dark, ...dark.map((_, x) => dark.map((row) => row[x]!))];
  for (const line of lines) {
    for (let i = 0, run = 1; i < n; i += 1, run += 1) {
      if (line[i + 1] === line[i]) continue;
      if (run >= 5) sum += run - 2;
      run = 0;
    }
    const text = line.map(Number).join("");
    for (const finder of ["10111010000", "00001011101"]) for (let i = text.indexOf(finder); i >= 0; i = text.indexOf(finder, i + 1)) sum += 40;
  }
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    if (dark[y]![x]) count += 1;
    if (x && y && dark[y]![x] === dark[y - 1]![x] && dark[y]![x] === dark[y]![x - 1] && dark[y]![x] === dark[y - 1]![x - 1]) sum += 3;
  }
  return sum + Math.floor(Math.abs((count / (n * n)) * 20 - 10)) * 10;
}

/** The dark modules, row by row, without the quiet zone. Null when the text has other characters or is too long. */
export function qrCode(text: string): boolean[][] | null {
  if (![...text].every((c) => CHARS.includes(c))) return null;
  for (const kind of KINDS) {
    const data = words(text, kind.data);
    if (data) return place([...data, ...checkWords(data, kind.check)], kind.version, kind.level);
  }
  return null;
}

function place(all: number[], version: number, level: number) {
  const n = 17 + version * 4;
  const dark = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const fixed = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const set = (x: number, y: number, on: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    dark[y]![x] = on;
    fixed[y]![x] = true;
  };
  for (let i = 0; i < n; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]] as const) for (let y = -4; y <= 4; y += 1) for (let x = -4; x <= 4; x += 1) {
    const ring = Math.max(Math.abs(x), Math.abs(y));
    set(cx + x, cy + y, ring !== 2 && ring !== 4);
  }
  for (let y = -2; y <= 2; y += 1) for (let x = -2; x <= 2; x += 1) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  /** The level and the mask, twice, with ten check bits. */
  const format = (mask: number) => {
    const value = (level << 3) | mask;
    let rest = value << 10;
    for (let i = 14; i >= 10; i -= 1) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
    const bits = ((value << 10) | rest) ^ 0x5412;
    for (let i = 0; i < 15; i += 1) {
      const on = ((bits >> i) & 1) === 1;
      set(8, i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, on);
      set(i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i, 8, on);
    }
    set(8, n - 8, true);
  };
  format(0);
  let at = 0;
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i += 1) for (const x of [right, right - 1]) {
      const y = up ? n - 1 - i : i;
      if (fixed[y]![x]) continue;
      dark[y]![x] = ((all[at >> 3] ?? 0) >> (7 - (at & 7)) & 1) === 1;
      at += 1;
    }
  }
  const flip = (mask: number) => {
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (!fixed[y]![x] && MASKS[mask]!(x, y)) dark[y]![x] = !dark[y]![x];
  };
  let [best, least] = [0, Infinity];
  for (let mask = 0; mask < 8; mask += 1) {
    flip(mask);
    format(mask);
    const cost = penalty(dark);
    if (cost < least) [best, least] = [mask, cost];
    flip(mask);
  }
  flip(best);
  format(best);
  return dark;
}
