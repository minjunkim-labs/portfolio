// Short words on the board, at the spots that the picture alone does not explain.
export type Label = {
  /** The middle of the label, in discs. */
  x: number;
  y: number;
  text: string;
  /** A disc that a thin line leads to. */
  to?: readonly [number, number];
};

/** Whether a hand can reach the board, set by desk.ts. A still picture asks nobody to drag something on it. */
export const reach = { hands: false };

/** How wide a text is, in its own font size, and how much room its plate adds around it. */
export const wide = (text: string) => [...text].reduce((sum, c) => sum + (c === " " ? 0.27 : /[ -~]/.test(c) ? 0.6 : 0.9), 0);
export const PAD = { x: 0.45, y: 0.72 };
/** Half the width and half the height of a label at its largest, in discs. */
const half = ({ text }: Label) => [(wide(text) / 2 + PAD.x) * LARGEST, PAD.y * LARGEST] as const;
/** Whether two labels would touch. */
export const touch = (a: Label, b: Label) => Math.abs(a.x - b.x) < half(a)[0] + half(b)[0] && Math.abs(a.y - b.y) < half(a)[1] + half(b)[1];
/** The largest size, in discs. The labels of a picture keep clear of each other at this size. */
export const LARGEST = 2;
/** Brings the small text of the page (--fs-small, 15 pixels) to that size in a still picture. */
export const STILL = LARGEST / 15;
/** The size in pixels, for discs of this many pixels. 0 on a board so small that nobody could read them, such as that of a phone on its side. */
export const size = (cell: number) => (cell * LARGEST < 9 ? 0 : Math.min(17, cell * LARGEST));
