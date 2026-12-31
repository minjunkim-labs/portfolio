// The app that stopped on its start screen, and the hours from the urgent review to the release. The visitor moves the time, and after the last hour the app opens.
import { ALERT, Frame, OFF, ON, PAPER } from "./frame.ts";
import { reach, type Label } from "./labels.ts";
import type { Scene } from "./scenes.ts";

/** Hours from handing in the repaired version to its release. */
export const HOURS = 8;
/** The time runs by itself up to this hour. The rest is for the visitor. */
export const WAITS = 3;

/** Seconds for one hour that runs by itself, and that the app takes to open. */
const HOUR = 0.45;
const OPENS = 1;
const LINE = 34;
const column = (hour: number) => 5 + hour * 6;
const RING = [[0, -5], [3, -4], [5, -1], [4, 2], [1, 4], [-2, 4], [-5, 2], [-5, -1], [-3, -4]] as const;
const KNOB = [".###.", "#####", "#####", "#####", ".###."];

export class ReviveScene implements Scene {
  /** Hours since the repaired version was handed in. */
  hour = WAITS;
  /** A hand has moved the time. */
  moved = false;
  /** Seconds until the time stops running by itself. */
  private left = 0;
  /** Seconds since the app opened. */
  private since = 0;

  restart() {
    [this.hour, this.left, this.since, this.moved] = [0, WAITS * HOUR, 0, false];
  }
  put(at: number) {
    const before = this.open;
    this.hour = Math.min(HOURS, Math.max(0, Math.round(at)));
    [this.moved, this.left] = [true, 0];
    if (!before) this.since = 0;
  }
  grabs(x: number, y: number) {
    return Math.abs(x - column(this.hour) - 0.5) < 6 && y > LINE - 5;
  }
  drag(x: number) {
    this.put((x - column(0) - 0.5) / 6);
  }
  get open() {
    return this.hour >= HOURS;
  }
  /** The time has moved by itself. */
  onHour = () => {};
  step(seconds: number) {
    if (this.left > 0) {
      this.left = Math.max(0, this.left - seconds);
      this.hour = Math.floor(WAITS - this.left / HOUR + 1e-6);
      this.onHour();
    }
    if (this.open) this.since = Math.min(OPENS, this.since + seconds);
    return this.left > 0 || (this.open && this.since < OPENS);
  }
  draw(f: Frame) {
    const { open, since } = this;
    const [x, y, w, h] = [5, 0, 20, 28];
    f.box(x, y, w, h, open ? ON : ALERT);
    f.rect(x + 8, y + 2, 4, 1, PAPER);
    if (open) {
      f.rect(x + 3, y + 5, 8, 2, ON);
      f.rect(x + 3, y + 9, 14, 5, ON);
      for (const r of [16, 21]) for (const c of [3, 11]) f.rect(x + c, y + r, 6, 4, ON);
      // It opens like a door from the middle, and the news runs over the board.
      const half = Math.round(since * 14);
      for (let r = y + 4; r < y + h - 1; r += 1) for (let c = x + 1; c < x + w - 1; c += 1) if (Math.abs(r - (y + 14)) > half) f.set(c, r, OFF);
      if (since < OPENS) for (let r = 0; r < LINE - 4; r += 1) for (let c = 0; c < f.cols; c += 1) if (Math.abs(Math.hypot(c - 14.5, r - 14) - since * 60) < 1.5 && (c < x || c >= x + w)) f.set(c, r, PAPER);
    } else for (const [dx, dy] of RING) f.rect(x + 9 + dx, y + 13 + dy, 2, 2, ALERT);
    f.text(35, 5, String(this.hour), open ? ON : PAPER, 3);
    // The line of time: one part for each hour.
    for (let i = 0; i < HOURS; i += 1) f.rect(column(i) + 1, LINE, 5, 1, i < this.hour ? ON : PAPER);
    for (let i = 0; i <= HOURS; i += 1) f.rect(column(i), LINE - 1, 1, 3, i <= this.hour ? ON : PAPER);
    const knob = column(this.hour);
    f.rect(knob - 3, LINE - 2, 7, 5, OFF);
    f.art(knob - 2, LINE - 2, KNOB, open ? ON : PAPER);
  }
  labels(): Label[] {
    const asks = !this.moved && this.left <= 0 && !this.open && reach.hands;
    return [
      { x: 14.5, y: 28.4, text: this.open ? "열린 앱" : "멈춘 앱" },
      { x: 42, y: 28.4, text: "시간 지남" },
      { x: 8.5, y: 38.8, text: "긴급 심사 제출" },
      ...(asks ? [{ x: 31, y: 38.8, text: "시간을 끌어 보세요" }] : []),
      { x: 54, y: 38.8, text: "배포" },
    ];
  }
}
