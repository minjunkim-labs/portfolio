// Short words on the board, at the spots that the picture alone does not explain.
export type Label = {
  /** The middle of the label, in discs. */
  x: number;
  y: number;
  text: string;
  /** A disc that a thin line leads to. */
  to?: readonly [number, number];
};

/** How wide a text is, in its own font size, and how much room its plate adds around it. */
export const wide = (text: string) => [...text].reduce((sum, c) => sum + (c === " " ? 0.27 : /[ -~]/.test(c) ? 0.6 : 0.9), 0);
export const PAD = { x: 0.45, y: 0.72 };
/** The largest size, in discs. The labels of a picture keep clear of each other at this size. */
export const LARGEST = 2;
/** Brings the small text of the page (--fs-small, 15 pixels) to that size in a still picture. */
export const STILL = LARGEST / 15;
/** The size in pixels, for discs of this many pixels. */
export const size = (cell: number) => Math.min(17, Math.max(10.5, cell * LARGEST));
