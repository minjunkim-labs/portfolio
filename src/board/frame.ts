// The board: 60 x 40 = 2,400 discs, the same count as the SDK test sessions in the last scene.
// A frame says which face every disc shows. Pure data, so the build, the tests and the browser share it.
export const COLS = 60;
export const ROWS = 40;
export const COUNT = COLS * ROWS;

export const OFF = 0;
export const ON = 1;
export const ALERT = 2;
export const PAPER = 3;
export type Face = 0 | 1 | 2 | 3;

/** 5 x 7 characters, one string per row. Only the ones the scenes use. */
const FONT: Record<string, string> = {
  "0": "01110 10001 10011 10101 11001 10001 01110",
  "2": "01110 10001 00001 00110 01000 10000 11111",
  H: "10001 10001 10001 11111 10001 10001 10001",
  T: "11111 00100 00100 00100 00100 00100 00100",
  P: "11110 10001 10001 11110 10000 10000 10000",
  "=": "00000 00000 11111 00000 11111 00000 00000",
  "≠": "00001 00010 11111 00100 11111 01000 10000",
};

export class Frame {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint8Array;

  constructor(cols = COLS, rows = ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.data = new Uint8Array(cols * rows);
  }

  clear(face: Face = OFF) {
    this.data.fill(face);
    return this;
  }

  set(x: number, y: number, face: Face) {
    const [c, r] = [Math.round(x), Math.round(y)];
    if (c >= 0 && c < this.cols && r >= 0 && r < this.rows) this.data[r * this.cols + c] = face;
  }

  get(x: number, y: number): Face {
    return x >= 0 && x < this.cols && y >= 0 && y < this.rows ? (this.data[y * this.cols + x] as Face) : OFF;
  }

  rect(x: number, y: number, w: number, h: number, face: Face) {
    for (let r = 0; r < h; r += 1) for (let c = 0; c < w; c += 1) this.set(x + c, y + r, face);
  }

  /** Outline with open corners, which reads as rounded at this size. */
  box(x: number, y: number, w: number, h: number, face: Face) {
    this.rect(x + 1, y, w - 2, 1, face);
    this.rect(x + 1, y + h - 1, w - 2, 1, face);
    this.rect(x, y + 1, 1, h - 2, face);
    this.rect(x + w - 1, y + 1, 1, h - 2, face);
  }

  art(x: number, y: number, rows: string[], face: Face) {
    rows.forEach((row, r) => [...row].forEach((ch, c) => ch !== "." && ch !== "0" && ch !== " " && this.set(x + c, y + r, face)));
  }

  text(x: number, y: number, value: string, face: Face) {
    [...value].forEach((ch, i) => FONT[ch] && this.art(x + i * 6, y, FONT[ch].split(" "), face));
  }
}

/** 김, 민, 준 drawn on a 16 x 16 grid with strokes two discs wide. */
export const NAME: string[][] = [
  [
    ".########....##.",
    ".########....##.",
    "......##.....##.",
    "......##.....##.",
    ".....##......##.",
    "....##.......##.",
    "...##........##.",
    ".###.........##.",
    ".#...........##.",
    "................",
    "...############.",
    "...############.",
    "...##........##.",
    "...##........##.",
    "...############.",
    "...############.",
  ],
  [
    ".########....##.",
    ".########....##.",
    ".##....##....##.",
    ".##....##....##.",
    ".##....##....##.",
    ".##....##....##.",
    ".########....##.",
    ".########....##.",
    ".............##.",
    ".............##.",
    "...##........##.",
    "...##...........",
    "...##...........",
    "...##...........",
    "...############.",
    "...############.",
  ],
  [
    "..############..",
    "..############..",
    "......####......",
    ".....##..##.....",
    "...###....###...",
    "..##........##..",
    "................",
    "################",
    "################",
    ".......##.......",
    "..##...##.......",
    "..##...##.......",
    "..##............",
    "..##............",
    "..############..",
    "..############..",
  ],
];

/** The same name 12 discs wide a letter, for the 40-column board of a phone. */
export const NAME_SMALL: string[][] = [
  [".######..##.", ".######..##.", ".....#...##.", "....##...##.", "..###....##.", ".##......##.", "............", "..#########.", "..#########.", "..##.....##.", "..##.....##.", "..#########.", "..#########."],
  [".######..##.", ".######..##.", ".##..##..##.", ".##..##..##.", ".######..##.", ".######..##.", ".........##.", "..##.....##.", "..##........", "..##........", "..##........", "..#########.", "..#########."],
  [".##########.", ".##########.", "....####....", "..###..###..", ".##......##.", "............", "############", "############", ".....##.....", "..##.##.....", "..##........", "..#########.", "..#########."],
];

/** The name with thin strokes, 8 x 9 discs a letter, so that it signs the first screen instead of filling it. */
export const NAME_THIN: string[][] = [
  ["######.#", ".....#.#", "....#..#", "..##...#", "##.....#", "........", ".#######", ".#.....#", ".#######"],
  ["######.#", "#....#.#", "#....#.#", "######.#", ".......#", ".#.....#", ".#......", ".#......", ".#######"],
  [".######.", "...##...", "..#..#..", "##....##", "........", "########", ".#..#...", ".#......", ".#######"],
];

const CLASS = ["", "on", "alert", "paper"] as const;

/** Runs of equal discs as path data. A round, zero-length dash per unit draws one disc each. */
export function toPaths(frame: Frame) {
  const paths = { on: "", alert: "", paper: "" };
  for (let y = 0; y < frame.rows; y += 1) {
    for (let x = 0; x < frame.cols; ) {
      const face = frame.get(x, y);
      let end = x + 1;
      while (end < frame.cols && frame.get(end, y) === face) end += 1;
      if (face !== OFF) paths[CLASS[face] as "on"] += `M${x} ${y}h${end - x - 1 + 0.01}`;
      x = end;
    }
  }
  return paths;
}
