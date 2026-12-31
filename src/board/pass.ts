// The visitor's own pass: a QR that a phone can scan, the field for a name, and a check that goes on, or not, when the QR changes.
import { ALERT, Frame, NAME_THIN, OFF, ON, PAPER, type Face } from "./frame.ts";
import { reach, type Label } from "./labels.ts";
import { survives, type Links } from "./link.ts";
import { blank, PAD_COLS, PAD_ROWS, type Bits } from "./pad.ts";
import type { Scene } from "./scenes.ts";

/** Where the field for the name lies on the board. */
export const FIELD = { x: 10, y: 11 } as const;
/** Seconds of a check, and when the QR changes in the middle of it. */
export const CHECK_ENDS = 3.2;
export const QR_CHANGES = 1.4;
/** How long the board waits for the news that the connection was cut. */
const CUT_AT_LAST = 4;
const TICK = ["......##", ".....###", "##..###.", "######..", ".####...", "..##...."];
const CROSS = ["##...##", ".##.##.", "..###..", ".##.##.", "##...##"];

/** `idle`: nothing is open. `qr`: waits for a phone. `write`: a name is being written. Then the check, and how it ended. */
export type Phase = "idle" | "opening" | "qr" | "write" | "check" | "done" | "cut";

/** My own name stands on the pass until the visitor writes another one, so that an empty board does not have to be explained. */
export const sample = () => {
  const name = blank();
  NAME_THIN.forEach((glyph, i) => glyph.forEach((row, r) => [...row].forEach((on, c) => on === "#" && (name[(5 + r) * PAD_COLS + 6 + i * 10 + c] = 1))));
  return name;
};
const SAMPLE = sample();

/** Where the code lies on the board, with its light margin: the four modules of the standard, or what the board has room for. */
export function codePlace(modules: number) {
  const margin = Math.min(4, Math.floor((40 - modules) / 2));
  const size = modules + margin * 2;
  return { x: 1, y: Math.floor((40 - size) / 2), size, margin };
}

export class PassScene implements Scene {
  phase: Phase = "idle";
  /** The name is written on this screen, without a phone. */
  here = false;
  links: Links = "each";
  name: Bits = blank();
  /** The name on the pass is only the example. */
  example = false;
  /** Touch is the main way to press this screen. A finger draws only once it has pressed the board, or it could not scroll past it. */
  finger = false;
  armed = false;
  /** The dark modules of the QR code. */
  code: boolean[][] | null = null;
  /** Counts the QR codes, so that the small one of the picture changes with them. */
  turn = 1;
  /** The QR changes now, in the middle of the check. */
  onChange = () => {};
  /** The check has ended well. */
  onDone = () => {};
  private clock = 0;
  private changed = false;

  show(phase: Phase) {
    this.phase = phase;
    this.clock = 0;
    this.changed = false;
  }
  /** Without a phone the pass begins with the example, with a phone it is empty until the phone sends something. */
  begin() {
    this.example = this.here;
    this.name = this.here ? sample() : blank();
  }
  /** The visitor writes: the example goes. */
  own(name = blank()) {
    this.example = false;
    this.name = name;
  }
  get empty() {
    return !this.name.includes(1);
  }
  get quick() {
    return this.phase === "write";
  }
  /** The QR has changed since this check began. */
  get renewed() {
    return this.changed;
  }
  step(seconds: number) {
    this.clock += seconds;
    switch (this.phase) {
      case "qr":
        return this.clock < 2.6;
      case "done":
        return this.clock < 1.1;
      case "check": {
        if (!this.changed && this.clock >= QR_CHANGES) {
          this.changed = true;
          this.turn += 1;
          this.onChange();
          // On this screen the rule has already spoken.
          if (this.phase !== "check") return true;
        }
        if (!survives(this.links)) {
          if (this.clock > CUT_AT_LAST) this.show("cut");
        } else if (this.clock >= CHECK_ENDS) {
          this.show("done");
          this.onDone();
        }
        return true;
      }
      default:
        return false;
    }
  }
  /** The light behind the QR code. Without it a camera sees the gaps between the discs. */
  lit() {
    if (this.phase !== "qr" || !this.code) return null;
    const { x, y, size } = codePlace(this.code.length);
    return { x, y, cols: size, rows: size };
  }
  labels(): Label[] {
    switch (this.phase) {
      case "idle":
        return [{ x: 30, y: 5.5, text: !reach.hands ? "신분증" : this.here ? "눌러서 이름 쓰기" : "QR 띄우기" }];
      case "opening":
        return [];
      case "qr":
        return [{ x: 49.5, y: 4, text: "휴대폰으로 찍기" }];
      case "write":
        return [{ x: 30, y: 5.5, text: !this.here ? "휴대폰과 연결됨" : !reach.hands ? "신분증" : this.finger && !this.armed ? "눌러서 이름 쓰기" : "여기에 이름을 쓰세요" }];
      case "check":
        return [{ x: 30, y: 5.5, text: this.changed ? "QR이 바뀜" : "확인하는 중" }];
      case "done":
        return [{ x: 30, y: 5.5, text: "연결이 이어짐" }];
      case "cut":
        return [{ x: 30, y: 5.5, text: "연결이 끊김" }];
    }
  }
  draw(f: Frame) {
    if (this.phase === "qr" || (this.phase === "opening" && !this.here)) return this.drawCode(f);
    this.drawCard(f);
  }
  private drawCode(f: Frame) {
    const { code } = this;
    const { x, y, size, margin } = codePlace(code?.length ?? 29);
    if (code) {
      f.rect(x, y, size, size, PAPER);
      code.forEach((row, r) => row.forEach((dark, c) => dark && f.set(x + margin + c, y + margin + r, OFF)));
    } else for (const [c, r] of [[0, 0], [22, 0], [0, 22]] as const) {
      f.box(x + 4 + c, y + 4 + r, 7, 7, PAPER);
      f.rect(x + 6 + c, y + 6 + r, 3, 3, PAPER);
    }
    // A phone that looks at it.
    f.box(43, 9, 14, 25, ON);
    f.rect(48, 11, 4, 1, ON);
    for (const [cx, cy, dx, dy] of [[45, 15, 1, 1], [54, 15, -1, 1], [45, 26, 1, -1], [54, 26, -1, -1]] as const) for (let i = 0; i < 3; i += 1) {
      f.set(cx + dx * i, cy, PAPER);
      f.set(cx, cy + dy * i, PAPER);
    }
    const line = this.phase === "qr" && this.clock < 2.6 ? 16 + Math.round(4.5 + Math.sin(this.clock * 4.8 - 1.5) * 4.5) : 0;
    if (line) f.rect(46, line, 8, 1, ON);
    f.rect(48, 30, 4, 2, PAPER);
  }
  private drawCard(f: Frame) {
    const { phase, clock } = this;
    const [done, cut] = [phase === "done", phase === "cut"];
    const edge: Face = cut ? ALERT : done ? ON : PAPER;
    f.box(1, 1, 58, 38, edge);
    if (done) f.box(2, 2, 56, 36, ON);
    // Someone, and the QR of the moment.
    f.rect(6, 4, 3, 3, ON);
    f.rect(5, 8, 5, 3, ON);
    let n = this.turn * 7919 + 17;
    for (let r = 0; r < 8; r += 1) for (let c = 0; c < 8; c += 1) {
      n = (n * 16807) % 2147483647;
      const corner = (c < 3 && r < 3) || (c > 4 && r < 3) || (c < 3 && r > 4);
      if (corner ? !(c % 5 === 1 && r % 5 === 1) : (c === 3 || r === 3 || c === 4 || r === 4 || c > 4) && n % 100 < 45) f.set(48 + c, 3 + r, PAPER);
    }
    const [name, face] = phase === "idle" && this.empty ? [SAMPLE, ON] : [this.name, cut ? ALERT : done || this.example ? ON : PAPER];
    name.forEach((on, i) => on && f.set(FIELD.x + (i % PAD_COLS), FIELD.y + Math.floor(i / PAD_COLS), face as Face));
    if (phase === "write") for (let c = 0; c < PAD_COLS; c += 2) f.set(FIELD.x + c, FIELD.y + PAD_ROWS, PAPER);
    // The connection: from the pass to the one who checks it.
    f.box(4, 32, 4, 6, edge);
    f.box(52, 32, 4, 6, edge);
    if (phase === "idle") return;
    const reach = phase === "check" ? Math.min(survives(this.links) ? 1 : 0.5, clock / CHECK_ENDS) * 42 : done ? 42 : cut ? 18 : 0;
    for (let i = 0; i < 42; i += 1) {
      if (cut && Math.abs(i - 21) < 5) continue;
      if (i < reach) f.rect(9 + i, 34, 1, 2, cut ? ALERT : ON);
      else if (i % 2 === 0) f.set(9 + i, 34, edge);
    }
    if (cut) f.art(27, 32, CROSS, ALERT);
    if (done) {
      f.rect(25, 32, 10, 6, OFF);
      f.art(26, 32, TICK, ON);
      // The news runs once over the board.
      const wave = clock * 62;
      for (let y = 0; y < f.rows; y += 1) for (let x = 0; x < f.cols; x += 1) if (Math.abs(Math.hypot(x - 29.5, y - 21) - wave) < 1.6 && f.get(x, y) === OFF) f.set(x, y, PAPER);
    }
  }
}
