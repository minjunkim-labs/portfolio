// The last board: the name of the visitor beside mine. It comes back from the scene of the mobile ID, or is written here.
import { NAME_THIN, ON, PAPER, type Frame } from "./frame.ts";
import type { Layout } from "./renderer.ts";
import type { Label } from "./labels.ts";
import { PAD_COLS, PAD_ROWS, type Bits } from "./pad.ts";
import type { Scene } from "./scenes.ts";

/** Rows of both names together. */
export const ENDING_ROWS = PAD_ROWS + 1 + 9;
const TIMES = ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"];

/** Where the names lie: `x`, `y` is the corner of the field for the visitor. */
export type Place = { x: number; y: number };
export const heart = ({ x, y }: Place) => ({ x: x + PAD_COLS / 2, y: y + PAD_ROWS });
export const inField = ({ x, y }: Place, at: { x: number; y: number }) => at.x >= x && at.y >= y && at.x < x + PAD_COLS && at.y < y + PAD_ROWS;

export function drawEnding(f: Frame, { x, y }: Place, name: Bits | null) {
  if (name) name.forEach((on, i) => on && f.set(x + (i % PAD_COLS), y + Math.floor(i / PAD_COLS), PAPER));
  // An empty line to write on.
  else for (let c = 2; c < PAD_COLS - 2; c += 2) f.set(x + c, y + PAD_ROWS - 3, PAPER);
  const top = y + PAD_ROWS + 1;
  f.art(x + 1, top + 2, TIMES, PAPER);
  NAME_THIN.forEach((glyph, i) => f.art(x + 10 + i * 10, top, glyph, ON));
}
export const endingLabel = ({ x, y }: Place, text: string): Label => ({ x: x + PAD_COLS / 2, y: y + PAD_ROWS / 2 - 1, text });

/** The place that the page keeps free for both names (#names in index.astro), from the upper left corner of the section. It is 4:3, like the names. */
export type Slot = { left: number; top: number; width: number; height: number };
/**
 * The board of the last section: as wide as the window and as high as the section. Its discs are as large as the names need to fill their place,
 * so the page alone decides where the names are, and they stay together with the field to write in.
 */
export function endingView(width: number, height: number, slot: Slot, most: number) {
  // There are not enough discs for a large window with a small place. The names are then a little larger than that and grow upwards.
  const cell = Math.max(slot.width / PAD_COLS, Math.sqrt((width * height) / most) * 1.03);
  const cols = Math.ceil(width / cell - 1e-6);
  const layout: Layout = { cols, rows: Math.min(Math.floor(most / cols), Math.ceil(height / cell - 1e-6)) };
  // The board lies in the middle of the window, so its first column may begin outside.
  const x = Math.round((slot.left + slot.width / 2 + (cols * cell - width) / 2) / cell - PAD_COLS / 2);
  const y = Math.floor((slot.top + slot.height) / cell + 1e-6) - ENDING_ROWS;
  return { cell, layout, place: { x: Math.max(0, Math.min(cols - PAD_COLS, x)), y: Math.max(0, y) } };
}

/** The same picture for a board that stands still. */
export class EndingScene implements Scene {
  name: Bits | null = null;
  step() {
    return false;
  }
  draw(f: Frame) {
    drawEnding(f, { x: 10, y: 4 }, this.name);
  }
}
