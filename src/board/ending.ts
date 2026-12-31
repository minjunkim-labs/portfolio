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

/**
 * The board of the last section: as wide as the window and as high as the section, with discs so small that both names have room.
 * Beside the words they lie in the right half, above the words in the middle. `lost` is how much of its top has left the window at the end of the page.
 */
export function endingView(width: number, height: number, window: number, stacked: boolean, most: number, lost = 0) {
  // At the end of the page the top of the board is out of the window, so the names begin lower. A window too short for that keeps them readable instead, right above the words. The discs also have to fill the section.
  const widest = width / PAD_COLS;
  const full = Math.sqrt((width * height) / most) * 1.04;
  const aside = Math.min(widest / 2, (window * 0.6) / ENDING_ROWS);
  const cell = stacked
    ? Math.min(widest, (window * 0.44) / (ENDING_ROWS + 1), Math.max(widest * 0.66, full, (window * 0.45 - lost) / (ENDING_ROWS + 1)))
    : Math.min(aside, Math.max(aside * 0.75, full, (window * 0.68 - lost) / (ENDING_ROWS + 1)));
  const gone = Math.ceil(lost / cell - 1e-6);
  const cols = Math.ceil(width / cell - 1e-6);
  const rows = Math.min(Math.floor(most / cols), Math.ceil(height / cell) + 1);
  const layout: Layout = { cols, rows };
  const beside = Math.max(1, Math.min(Math.max(gone, Math.round((window * 0.36) / cell - ENDING_ROWS / 2)), Math.floor((window * 0.68) / cell) - ENDING_ROWS));
  return { cell, layout, place: { x: Math.round(cols * (stacked ? 0.5 : 0.75) - PAD_COLS / 2), y: stacked ? Math.min(gone, Math.floor((window * 0.45) / cell) - ENDING_ROWS) : beside } };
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
