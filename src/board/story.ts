// What the board shows before the cases, and the years on the page of the career.
import { END, MONTHS, monthsFrom, products } from "../data/career.ts";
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

/** A column per month, a line per product, up to the last month. */
export const yearsScene: Scene = still((f) => {
  f.text(FIRST, 7, String(END[0]), ON, 2);
  spans.forEach(([from, to], lane) => {
    for (let i = from; i <= to; i += 1) f.rect(FIRST + i, 23 + lane * 3, 1, 2, i === MONTHS - 1 ? PAPER : ON);
  });
});
