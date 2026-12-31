// Draws the board on a 2D canvas: a panel and 2,400 discs, each placed in space, turned, lit and projected here.
// Not WebGL on purpose: a flat disc under perspective is one affine image, so the plain canvas draws the same picture,
// also on machines whose browser has the GPU switched off.
import { ALERT, COUNT, OFF, ON, PAPER, type Fine } from "./frame.ts";
import { PAD, size, wide, type Label } from "./labels.ts";

export type Layout = { cols: number; rows: number };
export type Pose = {
  /** Board centre and cell size in CSS pixels of the canvas. */
  x: number;
  y: number;
  cell: number;
  from: Layout;
  to: Layout;
  /** 0 = `from` layout, 1 = `to` layout. */
  morph: number;
  tiltX: number;
  tiltY: number;
  /** Light position over the board, -1..1 on both axes. */
  lightX: number;
  lightY: number;
  /** How clearly the edge and the shadow of the board show, 0..1. */
  rim?: number;
  /** Blank rows below the board, for a window that is higher than it, and how clearly they show, 0..1. `panel` is how many rows the panel reaches down with them. */
  more?: { rows: number; alpha: number; panel?: number };
  /** A part of the board, in discs, with a light behind its paper discs. It closes the gaps between them, which a camera would take for a pattern. */
  lit?: { x: number; y: number; cols: number; rows: number; alpha: number } | undefined;
  /** Discs that have left their places: where each is, how high, and how far it has turned (radians). */
  swarm?: { x: number; y: number; lift: number; angle: number; face: number }[] | undefined;
  /** The parts of the board with discs of half the size. */
  fine?: Small | undefined;
  /** The words on the board, and how clearly they show, 0..1. */
  words?: { labels: Label[]; alpha: number };
};
export type Colors = { panel: string; off: string; on: string; alert: string; paper: string; edge: string; ink: string; font: string };

/** The most blank discs below the board. */
const SPARE = 6600;
/** The most discs that a board can have. The last one has more, smaller discs. */
export const MOST = COUNT + SPARE;
const SHADES = 12;
const SPRITE = 96;
const RADIUS = 0.43;
/** Discs turn about the diagonal, like the real ones. */
const SKEW = Math.SQRT1_2;

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => {
  const v = Number.parseInt(hex.trim().slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
const css = (c: Rgb, k: number, plus = 0) => `rgb(${c.map((v) => Math.round(Math.min(255, v * k + plus))).join(" ")})`;

function sprite(color: Rgb, light: number, hole?: Rgb) {
  const image = document.createElement("canvas");
  image.width = image.height = SPRITE;
  const ctx = image.getContext("2d")!;
  const half = SPRITE / 2;
  const face = ctx.createRadialGradient(half, half, half * 0.6, half, half, half);
  face.addColorStop(0, css(color, light, Math.max(0, light - 1) * 60));
  face.addColorStop(0.72, css(color, light, Math.max(0, light - 1) * 60));
  face.addColorStop(1, css(color, light * 0.78));
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(half, half, half - 1, 0, Math.PI * 2);
  ctx.fill();
  if (hole) {
    ctx.fillStyle = css(hole, 1);
    ctx.beginPath();
    ctx.arc(half, half, half * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  return image;
}

const smooth = (v: number) => v * v * (3 - 2 * v);
type Part = { place: Fine; from: Uint8Array; to: Uint8Array; turn: Float32Array; lean: Float32Array };
/** The small discs of a board: which parts of it have them, and how far each is through its turn. */
export class Small {
  private parts: Part[] = [];

  /** Turns every disc on towards the picture. `on`: whether a place of the board has come up yet. `wave`: how high a wave is there. Returns whether a disc still turns. */
  step(places: Fine[], seconds: number, { on, wave }: { on?(x: number, y: number): boolean; wave?: ((x: number, y: number) => number) | undefined } = {}) {
    let busy = false;
    this.parts = places.map((place, n): Part => {
      const old = this.parts[n];
      const count = place.cols * place.rows;
      const same = old && old.place.x === place.x && old.place.y === place.y && old.turn.length === count;
      const part = same ? { ...old, place } : { place, from: new Uint8Array(count), to: new Uint8Array(count), turn: new Float32Array(count).fill(1), lean: new Float32Array(count) };
      const { from, to, turn, lean } = part;
      for (let i = 0; i < count; i += 1) {
        const [x, y] = [place.x + (i % place.cols) / 2, place.y + Math.floor(i / place.cols) / 2];
        const face = !on || on(x, y) ? place.data[i]! : OFF;
        if (turn[i]! >= 1 && to[i] !== face) [from[i], to[i], turn[i]] = [to[i]!, face, 0];
        if (turn[i]! < 1) {
          turn[i] = Math.min(1, turn[i]! + seconds * (7 + (i % 7) * 0.5));
          busy = true;
        }
        // Where a wave passes, a disc leans over and shows its other side.
        lean[i] = wave ? Math.min(1, Math.abs(wave(Math.floor(x), Math.floor(y))) * 1.5) : 0;
      }
      return part;
    });
    return busy;
  }
  covers(x: number, y: number) {
    return this.parts.some(({ place }) => x >= place.x && y >= place.y && x < place.x + place.cols / 2 && y < place.y + place.rows / 2);
  }
  /** Every disc: its place on the board, how far it is through its turn, and which face shows. */
  each(draw: (x: number, y: number, turned: number, face: number) => void) {
    for (const { place, turn, from, to, lean } of this.parts) for (let i = 0; i < turn.length; i += 1) {
      const done = turn[i]! >= 1;
      const t = done ? lean[i]! : smooth(turn[i]!);
      const [a, b] = done ? [to[i]!, to[i] === OFF ? ON : OFF] : [from[i]!, to[i]!];
      draw(place.x - 0.25 + (i % place.cols) / 2, place.y - 0.25 + Math.floor(i / place.cols) / 2, t, t < 0.5 ? a : b);
    }
  }
}

export class Renderer {
  /** Per disc: turn 0..1, face before, face after, lift in cells. The spare ones stay 0: blank and at rest. */
  readonly state = new Float32Array((COUNT + SPARE) * 4);
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ratio = 1;
  private faces: HTMLCanvasElement[][] = [];
  private flat: string[] = [];
  private hole: HTMLCanvasElement | null = null;
  private panel: Rgb = [0, 0, 0];
  private edge: Rgb = [0, 0, 0];
  private paper: Rgb = [0, 0, 0];
  private ink = "";
  private font = "";

  static create(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    return ctx ? new Renderer(canvas, ctx) : null;
  }

  private constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
    this.canvas = canvas;
    this.ctx = ctx;
  }

  setColors(colors: Colors) {
    this.panel = rgb(colors.panel);
    this.edge = rgb(colors.edge);
    this.paper = rgb(colors.paper);
    [this.ink, this.font] = [colors.ink, colors.font];
    this.hole = sprite(this.panel, 0.55);
    this.flat = [colors.off, colors.on, colors.alert, colors.paper].map((c) => css(rgb(c), 1));
    // A failure is also a different shape, a ring, for eyes that do not tell the two colors apart.
    this.faces = [colors.off, colors.on, colors.alert, colors.paper].map((c, face) =>
      Array.from({ length: SHADES }, (_, i) => sprite(rgb(c), 0.62 + (i / (SHADES - 1)) * 0.52, face === ALERT ? this.panel : undefined)),
    );
  }

  resize(width: number, height: number, ratio: number) {
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (this.canvas.width !== w || this.canvas.height !== h) [this.canvas.width, this.canvas.height] = [w, h];
    this.ratio = ratio;
  }

  clear() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(pose: Pose, width: number, height: number) {
    const { ctx, ratio, state } = this;
    this.clear();
    const { cell, from, to, morph, rim = 1 } = pose;
    const far = Math.max(width, height) * 1.6;
    const [ca, sa, cb, sb] = [Math.cos(pose.tiltX), Math.sin(pose.tiltX), Math.cos(pose.tiltY), Math.sin(pose.tiltY)];
    const cols = from.cols + (to.cols - from.cols) * morph;
    const rows = from.rows + (to.rows - from.rows) * morph;

    /** Turns a point of the board (cells, z up) with the board and projects it to canvas pixels. */
    const project = (px: number, py: number, pz: number) => {
      const y = py * ca - pz * sa;
      const z0 = py * sa + pz * ca;
      const x = px * cb + z0 * sb;
      const k = far / (far - (z0 * cb - px * sb) * cell);
      return [(pose.x + x * cell * k) * ratio, (pose.y + y * cell * k) * ratio] as const;
    };

    const below = pose.more?.panel ?? 0;
    const slab = (grow: number, dx: number, dy: number, z: number) => {
      const [hw, hh, r] = [cols / 2 + 0.7 + grow, rows / 2 + 0.7 + grow, 1.1 + grow];
      ctx.beginPath();
      for (let i = 0; i < 32; i += 1) {
        const corner = i >> 3;
        const a = ((corner + (i % 8) / 7) * Math.PI) / 2;
        const [sx, sy] = [corner === 0 || corner === 3 ? 1 : -1, corner < 2 ? 1 : -1];
        const [x, y] = project(sx * (hw - r) + Math.cos(a) * r + dx, sy * (hh - r) + Math.sin(a) * r + dy + (sy > 0 ? below : 0), z);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
    };
    // Stacked faint slabs make a soft shadow without a costly blur.
    ctx.fillStyle = css(this.panel, 0.4);
    ctx.globalAlpha = 0.05 * rim;
    for (let i = 0; i < 6; i += 1) {
      slab(1.5 - i * 0.55, 0, 1.3, -1.5);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    slab(0, 0, 0, 0);
    ctx.fillStyle = css(this.panel, 1);
    ctx.fill();
    ctx.lineWidth = Math.max(1, cell * 0.12 * ratio);
    ctx.strokeStyle = css(this.edge, 1);
    ctx.globalAlpha = rim;
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (pose.lit) {
      const { x: left, y: top, cols: wide, rows: high, alpha } = pose.lit;
      const face = (x: number, y: number) => state[(y * to.cols + x) * 4 + (state[(y * to.cols + x) * 4]! < 0.5 ? 1 : 2)]!;
      ctx.fillStyle = css(this.paper, 0.94);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let y = top; y < top + high; y += 1) {
        for (let x = left; x < left + wide; ) {
          let end = x;
          while (end < left + wide && face(end, y) === PAPER) end += 1;
          // A little over its place, so that no line shows between two rows.
          if (end > x) [[x, y], [end, y], [end, y + 1.04], [x, y + 1.04]].forEach(([px, py], i) => {
            const at = project(px! - cols / 2, py! - rows / 2, 0);
            if (i) ctx.lineTo(...at);
            else ctx.moveTo(...at);
          });
          x = end + 1;
        }
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const scale = (RADIUS * cell * ratio) / (SPRITE / 2);
    const fly = Math.sin(morph * Math.PI);
    const [lx, ly] = [pose.lightX * 0.8, pose.lightY * 0.8];
    const margin = cell * 2 * ratio;
    /** One disc at a place of the board, `angle` radians through its turn. A hole has no face. */
    const chip = (gx: number, gy: number, lift: number, angle: number, face: number | null, part = 1) => {
      const [x, y] = project(gx, gy, lift);
      if (x < -margin || y < -margin || x > this.canvas.width + margin || y > this.canvas.height + margin) return;

      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      // Board-space edges of the disc: along the hinge, and across it.
      const [ax, ay, bx, by, bz] = [SKEW, SKEW, -SKEW * c, SKEW * c, s];
      const az0 = ay * sa;
      const bz0 = by * sa + bz * ca;
      const k = far / (far - lift * cell);
      const m = scale * k * part;
      const [a1, a2] = [(ax * cb + az0 * sb) * m, ay * ca * m];
      const [b1, b2] = [(bx * cb + bz0 * sb) * m, (by * ca - bz * sa) * m];
      if (Math.abs(a1 * b2 - a2 * b1) < m * m * 0.02) return;

      let image = this.hole!;
      if (face !== null) {
        // The normal leans as the disc turns; the light sits above the pointer.
        const side = c < 0 ? -1 : 1;
        const [nx, ny, nz] = [(SKEW * s + pose.tiltY * c) * side, (-SKEW * s - pose.tiltX * c) * side, Math.abs(c)];
        const [dx, dy] = [lx - gx / 34, ly - gy / 34];
        const facing = Math.max(0, (nx * dx + ny * dy + nz * 1.1) / Math.hypot(dx, dy, 1.1));
        image = this.faces[face]![Math.min(SHADES - 1, Math.floor(facing * SHADES))]!;
      }
      ctx.setTransform(a1, a2, b1, b2, x, y);
      ctx.drawImage(image, -SPRITE / 2, -SPRITE / 2);
    };
    const one = (i: number, hole: boolean) => {
      const j = i * 4;
      const [fx, fy] = [(i % from.cols) + 0.5 - from.cols / 2, Math.floor(i / from.cols) + 0.5 - from.rows / 2];
      const [tx, ty] = [(i % to.cols) + 0.5 - to.cols / 2, Math.floor(i / to.cols) + 0.5 - to.rows / 2];
      const [gx, gy] = [fx + (tx - fx) * morph, fy + (ty - fy) * morph];
      if (hole) chip(gx, gy, 0, 0, null);
      else chip(gx, gy, state[j + 3]! + fly * (2 + ((i * 7.13) % 9)), state[j]! * Math.PI, state[state[j]! < 0.5 ? j + 1 : j + 2]!);
    };

    if (pose.more) {
      ctx.globalAlpha = pose.more.alpha;
      for (let i = COUNT; i < COUNT + Math.min(SPARE, pose.more.rows * to.cols); i += 1) one(i, false);
      ctx.globalAlpha = 1;
    }
    const loose: number[] = [];
    const count = Math.min(MOST, to.cols * to.rows);
    const { fine } = pose;
    for (let i = 0; i < count; i += 1) {
      if (fine?.covers(i % to.cols, Math.floor(i / to.cols))) continue;
      if (fly > 0.02 || state[i * 4 + 3]! > 0.05 || state[i * 4]! < 1) {
        if (fly < 0.02) one(i, true);
        loose.push(i);
      } else one(i, false);
    }
    // Below three pixels a round disc turns to noise. Whole pixels without a gap still show the letters and the map.
    if (fine && cell * ratio < 6) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      fine.each((x, y, _, face) => {
        if (face === OFF) return;
        const [left, top] = project(x + 0.25 - to.cols / 2, y + 0.25 - to.rows / 2, 0).map(Math.round) as [number, number];
        const [right, bottom] = project(x + 0.75 - to.cols / 2, y + 0.75 - to.rows / 2, 0).map(Math.round) as [number, number];
        ctx.fillStyle = this.flat[face]!;
        ctx.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top));
      });
    } else fine?.each((x, y, turned, face) => chip(x + 0.5 - to.cols / 2, y + 0.5 - to.rows / 2, 0, turned * Math.PI, face, 0.5));
    // Discs off the board go on top, the highest last.
    if (fly < 0.02) loose.sort((a, b) => state[a * 4 + 3]! - state[b * 4 + 3]!);
    for (const i of loose) one(i, false);
    for (const { x, y, lift, angle, face } of pose.swarm ?? []) chip(x + 0.5 - to.cols / 2, y + 0.5 - to.rows / 2, lift, angle, face);

    const px = size(cell) * ratio;
    if (!pose.words?.alpha || !px) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = pose.words.alpha;
    ctx.font = `640 ${px}px ${this.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(1, 1.5 * ratio);
    ctx.strokeStyle = this.ink;
    const spot = (x: number, y: number) => project(x + 0.5 - cols / 2, y + 0.5 - rows / 2, 0.6);
    for (const { x, y, to } of pose.words.labels) {
      if (!to) continue;
      ctx.beginPath();
      ctx.moveTo(...spot(x, y));
      ctx.lineTo(...spot(...to));
      ctx.stroke();
    }
    for (const { x, y, text } of pose.words.labels) {
      const [cx, cy] = spot(x, y);
      const [hw, hh] = [(wide(text) / 2 + PAD.x) * px, PAD.y * px];
      ctx.fillStyle = css(this.panel, 1);
      ctx.beginPath();
      ctx.roundRect(cx - hw, cy - hh, hw * 2, hh * 2, px * 0.3);
      ctx.fill();
      ctx.fillStyle = this.ink;
      ctx.fillText(text, cx, cy + px * 0.04);
    }
    ctx.globalAlpha = 1;
  }
}
