// The app that stopped on its start screen: it looked for the network before the first signal of the network had come.
// The visitor moves the look to after the signal, and the app opens.
import { ALERT, Frame, OFF, ON, PAPER } from "./frame.ts";
import { reach, type Label } from "./labels.ts";
import type { Scene } from "./scenes.ts";

/** When the first signal comes, on a line from 0 to 10. */
export const SIGNAL_AT = 7;
/** The app opens only when it looks once the signal is there. */
export const opens = (looksAt: number) => looksAt >= SIGNAL_AT;

const RUNS = 1.6;
const OPENS = 1;
const LINE = 34;
const column = (t: number) => 4 + Math.round(t * 5.2);
const RING = [[0, -5], [3, -4], [5, -1], [4, 2], [1, 4], [-2, 4], [-5, 2], [-5, -1], [-3, -4]] as const;
const KNOB = [".###.", "#####", "#####", "#####", ".###."];

export class ReviveScene implements Scene {
  /** When the app looks for the network. */
  looks = 3;
  /** A hand has moved it. */
  moved = false;
  private clock = 0;
  /** Seconds since the app opened. */
  private since = 0;

  restart() {
    [this.clock, this.since] = [0, 0];
  }
  put(at: number) {
    const before = this.open;
    this.looks = Math.min(9.5, Math.max(0.5, Math.round(at * 2) / 2));
    this.moved = true;
    this.clock = RUNS;
    if (!before) this.since = 0;
  }
  grabs(x: number, y: number) {
    return Math.abs(x - column(this.looks) - 0.5) < 6 && y > LINE - 5;
  }
  drag(x: number) {
    this.put((x - 4.5) / 5.2);
  }
  /** Where the time is on the line, 0..10. */
  private get now() {
    return Math.min(10, (this.clock / RUNS) * 10);
  }
  get open() {
    return opens(this.looks) && this.now >= this.looks;
  }
  get stuck() {
    return !opens(this.looks) && this.now >= this.looks;
  }
  get over() {
    return this.clock >= RUNS;
  }
  step(seconds: number) {
    this.clock = Math.min(RUNS, this.clock + seconds);
    if (this.open) this.since = Math.min(OPENS, this.since + seconds);
    return !this.over || (this.open && this.since < OPENS);
  }
  draw(f: Frame) {
    const { open, stuck, now, since } = this;
    const [x, y, w, h] = [20, 1, 20, 27];
    f.box(x, y, w, h, stuck ? ALERT : open ? ON : PAPER);
    f.rect(x + 8, y + 2, 4, 1, PAPER);
    if (open) {
      f.rect(x + 3, y + 5, 8, 2, ON);
      f.rect(x + 3, y + 9, 14, 5, ON);
      for (const r of [16, 21]) for (const c of [3, 11]) f.rect(x + c, y + r, 6, 4, ON);
      // It opens like a door from the middle, and the news runs over the board.
      const half = Math.round(since * 14);
      for (let r = y + 4; r < y + h - 1; r += 1) for (let c = x + 1; c < x + w - 1; c += 1) if (Math.abs(r - (y + 14)) > half) f.set(c, r, OFF);
      if (since < OPENS) for (let r = 0; r < LINE - 4; r += 1) for (let c = 0; c < f.cols; c += 1) if (Math.abs(Math.hypot(c - 29.5, r - 14) - since * 46) < 1.5 && (c < x || c >= x + w)) f.set(c, r, PAPER);
    } else {
      const turn = Math.floor((stuck ? 0 : this.clock) * 14);
      RING.forEach(([dx, dy], i) => {
        if (stuck || (i + 90 - turn) % 9 > 2) f.rect(x + 9 + dx, y + 13 + dy, 2, 2, stuck ? ALERT : ON);
      });
    }
    // The line of time. The signal stands on it, and the look of the app is the knob that can be moved.
    f.rect(4, LINE, 53, 1, PAPER);
    for (let c = 4; c <= column(now); c += 1) f.set(c, LINE, stuck && c > column(this.looks) ? ALERT : ON);
    const signal = column(SIGNAL_AT);
    const came = now >= SIGNAL_AT;
    f.rect(signal, LINE - 4, 1, 4, came ? ON : PAPER);
    f.rect(signal - 1, LINE - 5, 3, 2, came ? ON : PAPER);
    const knob = column(this.looks);
    f.rect(knob - 3, LINE - 1, 7, 3, OFF);
    f.art(knob - 2, LINE - 2, KNOB, stuck ? ALERT : open ? ON : PAPER);
  }
  labels(): Label[] {
    const knob = column(this.looks);
    const text = this.moved || !this.over || !reach.hands ? "앱이 확인하는 때" : "확인하는 때를 끌어 보세요";
    const half = this.moved || !this.over || !reach.hands ? 9 : 13;
    return [
      { x: 48.5, y: LINE - 7.2, text: "네트워크 신호" },
      { x: Math.min(59 - half, Math.max(half, knob)), y: 38.8, text },
      ...(this.over ? [{ x: 10, y: 14, text: this.open ? "열린 앱" : "멈춘 앱", to: [19, 14] as [number, number] }] : []),
    ];
  }
}
