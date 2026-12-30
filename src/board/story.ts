// What the board shows between the cases: the first screen, the offer, the years, and the letter at the end.
import { END, MONTHS, monthsFrom, products, START } from "../data/career.ts";
import { COLS, ROWS, Frame, NAME_THIN, OFF, ON, PAPER } from "./frame.ts";
import { MAP_SMALL } from "./korea.ts";
import type { Scene } from "./scenes.ts";

const still = (draw: Scene["draw"]): Scene => ({ step: () => false, draw });

// ---------------------------------------------------------------- one picture per main case

const FINDER = ["#####", "#...#", "#.#.#", "#...#", "#####"];
/** At most 26 x 21 discs each, in the order of the cases on the page. */
const pictures: ((f: Frame, x: number, y: number) => void)[] = [
  // The country and a radio wave.
  (f, x, y) => {
    f.art(x, y, MAP_SMALL, ON);
    for (const [r, h] of [[4, 2], [7, 4], [10, 6]] as const) {
      for (let dy = -h; dy <= h; dy += 1) f.set(x + 14 + Math.round(Math.sqrt(r * r - (dy * r * 0.75) ** 2 / h ** 2)), y + 9 + dy, PAPER);
    }
  },
  // A card with a face and a code.
  (f, x, y) => {
    f.box(x, y + 2, 26, 17, PAPER);
    f.rect(x + 5, y + 5, 4, 4, ON);
    f.rect(x + 3, y + 10, 8, 4, ON);
    f.rect(x + 3, y + 16, 8, 1, PAPER);
    for (const [dx, dy] of [[0, 0], [6, 0], [0, 6]] as const) f.art(x + 13 + dx, y + 5 + dy, FINDER, ON);
    f.art(x + 19, y + 11, ["#.#.#", ".##..", "#..##", "##.#.", ".#..#"], ON);
  },
  // A question, and an answer that was checked against its source.
  (f, x, y) => {
    f.box(x, y, 17, 9, PAPER);
    f.art(x + 3, y + 9, ["##", "#."], PAPER);
    f.rect(x + 3, y + 3, 11, 1, PAPER);
    f.rect(x + 3, y + 5, 7, 1, PAPER);
    f.rect(x + 9, y + 11, 17, 9, ON);
    f.art(x + 21, y + 20, ["##", ".#"], ON);
    f.art(x + 13, y + 12, ["........#", ".......##", "#.....##.", "##...##..", ".##.##...", "..###....", "...#....."], OFF);
    for (const [cx, cy] of [[8, 11], [8, 19], [26, 11], [26, 19]] as const) f.set(x + cx, y + cy, OFF);
  },
  // An app full of parts.
  (f, x, y) => {
    f.box(x + 5, y, 16, 21, PAPER);
    f.rect(x + 11, y + 2, 4, 1, PAPER);
    f.rect(x + 7, y + 4, 12, 4, ON);
    for (let i = 0; i < 6; i += 1) f.rect(x + 7 + (i % 3) * 4, y + 9 + Math.floor(i / 3) * 4, 4 - (i % 3 < 2 ? 1 : 0), 3, i === 2 || i === 3 ? PAPER : ON);
    f.rect(x + 7, y + 17, 12, 2, ON);
  },
];

/** How many columns right of its middle the wide board needs for the pictures beside the words. */
export const RIGHT = 28;
/**
 * The wide board on the first screen: how large a disc is, where the middle of the board is, and how many blank rows go below it.
 * The board is always as wide as the window, so that nothing beside the words is cut. Where its place is higher than the board, blank rows fill the rest, and one more covers the corner of a board that leans.
 */
export const heroView = (width: number, height: number) => {
  const cell = (width / COLS) * 1.02;
  return { cell, y: Math.min(height, ROWS * cell) / 2, rows: Math.max(0, Math.ceil(height / cell) + 1 - ROWS) };
};
/** The first screen: beside the words on a wide board, above them on a tall one. */
const hero = (draw: (f: Frame, x: number, y: number) => void, wide: [number, number], tall: [number, number]) => still((f) => draw(f, ...(f.cols < COLS ? tall : wide)));
const thinName = (f: Frame, x: number, y: number) => NAME_THIN.forEach((glyph, i) => f.art(x + i * 9, y, glyph, ON));
/** Before anyone scrolls the board shows what is below: the name, a picture of each main case, the name again. */
export const heroScenes: Scene[] = [hero(thinName, [31, 15], [7, 13]), ...pictures.map((p) => hero(p, [32, 8], [7, 8]))];

/** The phone that the name turns into. The pictures of the offer are on its screen. */
export function drawPhone(f: Frame) {
  const [x, y, w, h] = [15, 0, 30, 40];
  f.box(x, y, w, h, ON);
  // Round corners.
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]] as const) for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) f.set(sx ? x + w - 1 - dx : x + dx, sy ? y + h - 1 - dy : y + dy, OFF);
  for (const [px, py] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]] as const) f.set(x + px, y + py, ON);
  f.rect(26, 3, 8, 1, ON);
  f.rect(24, 36, 12, 1, ON);
}
/** The picture of the offer that the visitor is reading or pointing at. A new one wipes over the old one. */
export class OfferScene implements Scene {
  private now = 0;
  private before = 0;
  private wipe = 1;

  pick(n: number) {
    if (n === this.now) return false;
    [this.before, this.now, this.wipe] = [this.now, n, 0];
    return true;
  }
  step(seconds: number) {
    this.wipe = Math.min(1, this.wipe + seconds * 2.6);
    return this.wipe < 1;
  }
  draw(f: Frame) {
    const [x, y] = [17, 9];
    pictures[this.now]!(f, x, y);
    if (this.wipe < 1) {
      const old = new Frame();
      pictures[this.before]!(old, x, y);
      for (let i = 0; i < f.data.length; i += 1) if (i % COLS > this.wipe * COLS) f.data[i] = old.data[i]!;
    }
    drawPhone(f);
  }
}

// ---------------------------------------------------------------- the years

/** The first month stands in this column; every column is one month. */
export const FIRST = 3;
const spans = products.map((p) => [monthsFrom(p.from), monthsFrom(p.to)] as const);

/** The rows that the years need on a wide board. The words lie in the empty corner under the short lines. */
export const YEARS_ROWS = 28.5;
/**
 * How large a disc of the years is and which column stands in the middle of the window, `at` months in.
 * A window without room for all the months sees a part of the board, which moves along with them.
 */
export function yearsView(width: number, height: number, narrow: boolean, at: number) {
  if (!narrow) return { cell: Math.min(Math.max(width / COLS, height / ROWS) * 1.02, height / YEARS_ROWS), middle: COLS / 2 };
  const cell = Math.max(Math.min((height * 0.5) / 23, width / 25), width / COLS);
  const half = width / cell / 2;
  return { cell, middle: Math.min(COLS - half, Math.max(half, FIRST + at + 1 - half * 0.4)) };
}
/** A column per month, a line per product. `month` 0.. is how far the visitor has come. */
export function drawYears(f: Frame, month: number, view: { left: number; small: boolean; down?: number }) {
  const { left, small, down = 0 } = view;
  const m = Math.min(MONTHS - 1, Math.max(0, Math.floor(month)));
  // On a phone the board passes under the window. The year and the lines keep the same distance from its edge.
  const edge = small ? Math.ceil(left - 1e-6) + 1 : 0;
  const year = START[0] + Math.floor((START[1] - 1 + m) / 12);
  if (small) f.text(edge, 2, String(year), ON);
  else f.text(FIRST, 1 + down, String(year), ON, 2);
  const top = small ? 12 : 17 + down;
  spans.forEach(([from, to], lane) => {
    for (let i = Math.max(from, edge - FIRST); i <= Math.min(to, m); i += 1) f.rect(FIRST + i, top + lane * 3, 1, 2, i === m ? PAPER : ON);
  });
  // The months to come, so that the end is in sight.
  for (let i = m + 1; i < MONTHS; i += 1) if (i % 3 === 0) f.set(FIRST + i, top, PAPER);
}
export const yearsScene: Scene = still((f) => drawYears(f, monthsFrom(END), { left: 0, small: false, down: 6 }));

// ---------------------------------------------------------------- the letter

const envelope = (f: Frame, x: number, y: number, w: number, h: number, flap: -1 | 1) => {
  f.box(x, y, w, h, ON);
  for (let i = 1; i < w / 2; i += 1) {
    const at = y + flap * Math.round(i * 0.72);
    f.set(x + i, at, ON);
    f.set(x + w - 1 - i, at, ON);
  }
};
const TICK = ["..........##", ".........###", "........###.", "##.....###..", "###...###...", ".###.###....", "..#####.....", "...###......", "....#......."];
/** The letter, closed or with its flap up and a checked page looking out. */
function drawLetter(f: Frame, x: number, y: number, open: boolean) {
  if (!open) return envelope(f, x, y, LETTER_COLS, 17, 1);
  // Both end on the same row, so that the open one does not come nearer to the words below.
  y -= 2;
  envelope(f, x, y + 4, LETTER_COLS, 15, -1);
  f.rect(x + 3, y + 4, 20, 1, OFF);
  f.rect(x + 3, y, 1, 15, PAPER);
  f.rect(x + 22, y, 1, 15, PAPER);
  f.rect(x + 3, y, 20, 1, PAPER);
  f.art(x + 7, y + 4, TICK, ON);
}
function drawSmallLetter(f: Frame, x: number, y: number, open: boolean) {
  if (!open) return envelope(f, x, y, 16, 11, 1);
  envelope(f, x, y + 2, 16, 9, -1);
  f.rect(x + 2, y + 2, 12, 1, OFF);
  f.rect(x + 2, y - 2, 1, 11, PAPER);
  f.rect(x + 13, y - 2, 1, 11, PAPER);
  f.rect(x + 2, y - 2, 12, 1, PAPER);
  f.art(x + 5, y + 1, ["......#", ".....#.", "#...#..", ".#.#...", "..#...."], ON);
}
export const LETTER_COLS = 26;
/** The row below the letter on a tall board. */
export const LETTER_ENDS = 27;
/** Beside the words on a wide board, above them on a tall one. The small ones are for windows that do not show the whole board: nearly square ones, and phones. */
export const letters = {
  wide: (f: Frame, open: boolean) => drawLetter(f, 32, 4, open),
  aside: (f: Frame, open: boolean) => drawSmallLetter(f, 30, 7, open),
  tall: (f: Frame, open: boolean) => drawLetter(f, 7, 10, open),
  small: (f: Frame, open: boolean) => drawSmallLetter(f, 12, 5, open),
};
export const mailCentre = { wide: { x: 45, y: 12 }, aside: { x: 38, y: 10 }, tall: { x: 20, y: 13 }, small: { x: 20, y: 8 } };
export const mailScene: Scene = still((f) => letters.wide(f, false));
