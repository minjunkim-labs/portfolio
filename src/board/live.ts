// The scenes of the main cases. As in scenes.ts, each rule (`stationFor`, `Checks`, `answers`) stands apart from its drawing.
import { ALERT, Frame, OFF, ON, PAPER, type Face } from "./frame.ts";
import { MAP, REGIONS, type Region } from "./korea.ts";
import type { Label } from "./labels.ts";
import { SplashScene, type Scene } from "./scenes.ts";

const CHECK = ["........##", ".......###", "##....###.", "###..###..", ".######...", "..####....", "...##....."];
const CROSS = ["##...##", "###.###", ".#####.", "..###..", ".#####.", "###.###", "##...##"];

// ---------------------------------------------------------------- tbn: which station is mine

export type Rule = "near" | "border";
const JEJU = ["..####", "######", ".####."];
/** The region a disc of the map lies in, or null for the sea. */
export function regionAt(x: number, y: number): Region | null {
  const letter = y >= 35 ? (JEJU[y - 35]?.[x - 2] === "#" ? "E" : ".") : MAP[y]?.[x];
  return letter && letter in REGIONS ? (letter as Region) : null;
}
/** `near` takes the station that is nearest in a straight line; `border` takes the region the place really lies in. */
export function stationFor(x: number, y: number, rule: Rule): Region | null {
  const real = regionAt(x, y);
  if (!real || rule === "border") return real;
  let best = real;
  let least = Infinity;
  for (const key of Object.keys(REGIONS) as Region[]) {
    const [sx, sy] = REGIONS[key].at;
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (d < least) [best, least] = [key, d];
  }
  return best;
}

const MAP_X = 4;
const MAP_Y = 1;
const MAP_W = 23;
const MAP_H = 38;
/** The opening of the radio: every region lights up once, one after another. */
const SWEEP = 1.3;
const PLAYS = 3.1;
export const regions = Object.keys(REGIONS) as Region[];

/** The hole that the label of the stations points at: the lowest one of the mainland. */
const LOWEST = regions.filter((key) => key !== "E").map((key) => REGIONS[key].at).reduce((a, b) => (b[1] > a[1] ? b : a));

/** `pick`: the visitor chooses a region. `here`: the app finds the region of the place where the listener is. */
export type Tuning = "pick" | "here";
export class MapScene implements Scene {
  tuning: Tuning = "pick";
  picked: Region = regions[0]!;
  rule: Rule = "near";
  me: readonly [number, number] = [6, 14];
  private clock = 0;

  /** From the beginning. A choice of the visitor skips the opening. */
  restart(opening = true) {
    this.clock = this.tuning === "pick" && !opening ? SWEEP : 0;
  }
  /** Seconds since the chosen station was looked for. */
  private get tuned() {
    return this.tuning === "pick" ? this.clock - SWEEP : this.clock;
  }
  get home() {
    return this.tuning === "pick" ? this.picked : regionAt(...this.me)!;
  }
  get station() {
    return this.tuning === "pick" ? this.picked : stationFor(...this.me, this.rule)!;
  }
  get opening() {
    return this.tuned < 0;
  }
  get arrived() {
    return this.tuned > 0.9;
  }
  /** Moves the listener, or the choice, to the disc of the board that was pressed. Returns false for the sea. */
  go(x: number, y: number) {
    const at = [x - MAP_X, y - MAP_Y] as const;
    const region = regionAt(...at);
    if (!region) return false;
    if (this.tuning === "pick") this.picked = region;
    else this.me = at;
    this.restart(false);
    return true;
  }
  step(seconds: number) {
    const end = this.tuning === "pick" ? SWEEP + PLAYS : PLAYS;
    this.clock = Math.min(end, this.clock + seconds);
    return this.clock < end;
  }
  draw(f: Frame) {
    const picking = this.tuning === "pick";
    const [mx, my] = picking ? REGIONS[this.picked].at : this.me;
    const wave = this.tuned * 34;
    const turn = Math.floor((this.clock / SWEEP) * regions.length);
    for (let y = 0; y < MAP_H; y += 1) {
      for (let x = 0; x < MAP_W; x += 1) {
        const real = regionAt(x, y);
        if (!real) continue;
        const heard = this.opening ? regions.indexOf(real) === turn : (picking ? real : stationFor(x, y, this.rule)) === this.station && Math.hypot(x - mx, y - my) < wave;
        f.set(MAP_X + x, MAP_Y + y, heard ? (real === this.station || this.opening ? ON : ALERT) : PAPER);
      }
    }
    // A small hole for each of the 13 stations. The listener is a clear ring around one disc.
    if (picking) for (const key of regions) f.set(MAP_X + REGIONS[key].at[0], MAP_Y + REGIONS[key].at[1], OFF);
    else {
      f.rect(MAP_X + mx - 1, MAP_Y + my - 1, 3, 3, OFF);
      f.set(MAP_X + mx, MAP_Y + my, PAPER);
    }
    // The phone plays what was chosen or found. The bars stop after a while.
    const wrong = this.home !== this.station;
    const [px, py] = [36, 5];
    f.box(px, py, 19, 30, PAPER);
    f.rect(px + 7, py + 2, 5, 1, PAPER);
    const face = !this.arrived ? PAPER : wrong ? ALERT : ON;
    for (let i = 0; i < 5; i += 1) {
      const still = [4, 8, 11, 7, 5][i]!;
      const height = !this.arrived ? 1 : this.tuned >= PLAYS ? still : 3 + Math.round(Math.abs(Math.sin(this.tuned * (4 + i * 0.7) + i)) * 9);
      f.rect(px + 3 + i * 3, py + 18 - height, 2, height, face);
    }
    f.rect(px + 3, py + 21, 14, 1, PAPER);
    f.rect(px + 3, py + 21, Math.round((Math.max(0, this.tuned) / PLAYS) * 14), 1, face);
    f.rect(px + 7, py + 24, 2, 4, face);
    f.rect(px + 11, py + 24, 2, 4, face);
  }
  labels(): Label[] {
    const phone = { x: 45.5, y: 2, text: this.arrived ? `${REGIONS[this.station].name} 방송` : "앱" };
    if (this.tuning === "pick") return [{ x: 28, y: 36, text: `방송국 ${regions.length}곳`, to: [MAP_X + LOWEST[0], MAP_Y + LOWEST[1]] }, phone];
    return [{ x: 7.5, y: 1.6, text: "지금 있는 곳", to: [MAP_X + this.me[0], MAP_Y + this.me[1]] }, phone];
  }
}

// ---------------------------------------------------------------- 장병e음: issued in six steps, checked offline, and a QR that changes while someone checks it

export type Links = "one" | "each";
type Check = { id: number; lane: number; progress: number; state: "running" | "done" | "cut"; renewed: boolean };
const CHECK_TAKES = 2.6;
export const LANES = 4;

/** Identity checks over the connections. With one connection a new QR takes the place of the check under way. */
export class Checks {
  links: Links = "one";
  qr = 1;
  all: Check[] = [];
  /** A check of this round ended well after the QR had changed. */
  kept = false;
  private count = 0;

  /** Returns false when no connection is free. */
  scan() {
    const lanes = this.links === "one" ? 1 : LANES;
    const lane = Array.from({ length: lanes }, (_, n) => n).find((n) => !this.all.some((c) => c.lane === n && c.state === "running"));
    if (lane === undefined) return false;
    // With none under way a new round begins, and the last change of the QR is history.
    if (!this.running) this.kept = false;
    this.all = this.all.filter((c) => c.lane !== lane);
    this.all.push({ id: (this.count += 1), lane, progress: 0, state: "running", renewed: false });
    return true;
  }
  renew() {
    this.qr += 1;
    for (const c of this.all) {
      if (c.state !== "running") continue;
      c.renewed = true;
      if (this.links === "one") c.state = "cut";
    }
  }
  get running() {
    return this.all.filter((c) => c.state === "running").length;
  }
  /** The check that began last. */
  get last() {
    return this.all.reduce<Check | null>((a, b) => (a && a.id > b.id ? a : b), null);
  }
  step(seconds: number) {
    for (const c of this.all) {
      if (c.state !== "running") continue;
      c.progress = Math.min(1, c.progress + seconds / CHECK_TAKES);
      if (c.progress < 1) continue;
      c.state = "done";
      this.kept ||= c.renewed;
    }
    return this.running > 0;
  }
}

const FINDER = ["#######", "#.....#", "#.###.#", "#.###.#", "#.###.#", "#.....#", "#######"];
/** Looks like a QR code and says nothing: the corners are real, the rest is noise. */
function qr(f: Frame, x: number, y: number, size: number, seed: number, face: Face) {
  let n = seed * 7919 + 17;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      n = (n * 16807) % 2147483647;
      const corner = (c < 8 && r < 8) || (c >= size - 8 && r < 8) || (c < 8 && r >= size - 8);
      if (!corner && n % 100 < 48) f.set(x + c, y + r, face);
    }
  }
  for (const [c, r] of [[0, 0], [size - 7, 0], [0, size - 7]] as const) f.art(x + c, y + r, FINDER, face);
}

export class QrScene implements Scene {
  checks = new Checks();
  /** Seconds until the QR changes by itself in the opening story, or 0. */
  private soon = 0;

  constructor() {
    this.restart();
  }
  /** One check begins, and the QR changes in the middle of it. */
  restart() {
    const { links, qr: shown } = this.checks;
    this.checks = new Checks();
    this.checks.links = links;
    this.checks.qr = shown + 1;
    this.checks.scan();
    this.soon = 1.4;
  }
  scan() {
    return this.checks.scan();
  }
  renew() {
    this.soon = 0;
    this.checks.renew();
  }
  step(seconds: number) {
    if (this.soon > 0 && (this.soon -= seconds) <= 0) this.renew();
    return this.checks.step(seconds);
  }
  draw(f: Frame) {
    const { checks } = this;
    qr(f, 3, 9, 22, checks.qr, ON);
    const lanes = checks.links === "one" ? 1 : LANES;
    const top = (lane: number) => (lanes === 1 ? 15 : 2 + lane * 9.5);
    for (let lane = 0; lane < lanes; lane += 1) {
      const y = Math.round(top(lane));
      const c = checks.all.find((one) => one.lane === lane);
      const face = !c ? PAPER : c.state === "cut" ? ALERT : c.state === "done" ? ON : PAPER;
      f.box(44, y, 14, 9, face);
      if (!c) continue;
      const line = y + 4;
      // The connection leaves the QR on its nearest row.
      const from = Math.min(29, Math.max(10, line));
      f.rect(27, from, 2, 1, face);
      f.rect(29, Math.min(from, line), 1, Math.abs(from - line) + 1, face);
      const reach = Math.round(c.progress * 14);
      for (let i = 0; i < 14; i += 1) {
        if (c.state === "cut" ? Math.abs(i - reach) > 1 && i % 2 === 0 : i <= reach) f.set(30 + i, line, face);
      }
      if (c.state === "running") f.rect(46, y + 4, Math.max(1, Math.round(c.progress * 10)), 1, ON);
      else f.art(c.state === "done" ? 46 : 48, y + 1, c.state === "done" ? CHECK : CROSS, face);
    }
  }
  labels(): Label[] {
    const one = this.checks.links === "one";
    return [{ x: 14, y: 6, text: "30초마다 바뀌는 QR" }, one ? { x: 51, y: 12.4, text: "연결 하나" } : { x: 34.5, y: 1.6, text: "확인마다 연결" }];
  }
}

/** How many steps the card takes to be issued. */
export const STEPS = 6;
const STEP_TAKES = 0.55;
const ISSUED = STEPS * STEP_TAKES + 0.9;
const CHECKED = 3.6;
export type IdPart = "issue" | "offline" | "renew";
/** A proof holds only as it was made: one changed value and the check fails. */
export const proves = (changed: boolean) => !changed;

export class IdScene implements Scene {
  part: IdPart = "issue";
  /** Someone changed one value of the proof. */
  changed = false;
  readonly live = new QrScene();
  private clock = 0;

  restart() {
    this.clock = 0;
    if (this.part === "renew") this.live.restart();
  }
  /** Steps of the issue that are behind. */
  get steps() {
    return Math.min(STEPS, Math.floor(this.clock / STEP_TAKES));
  }
  /** The offline check has ended. */
  get checked() {
    return this.clock >= 2.8;
  }
  step(seconds: number) {
    if (this.part === "renew") return this.live.step(seconds);
    const end = this.part === "issue" ? ISSUED : CHECKED;
    this.clock = Math.min(end, this.clock + seconds);
    return this.clock < end;
  }
  draw(f: Frame) {
    if (this.part === "renew") return this.live.draw(f);
    if (this.part === "issue") return this.drawIssue(f);
    this.drawOffline(f);
  }
  labels(): Label[] {
    if (this.part === "renew") return this.live.labels();
    if (this.part === "issue") return [{ x: 30, y: 29, text: this.steps < STEPS ? `${this.steps + 1}단계` : "발급 완료" }];
    return [
      { x: 30, y: 4, text: "신분증" },
      this.changed ? { x: 31, y: 12, text: "바뀐 증명", to: [14.5, 28.5] } : { x: 31, y: 12, text: "증명 담은 QR", to: [19.5, 17.5] },
      { x: 48, y: 1, text: "상대 기기" },
    ];
  }
  /** The card grows with every step. */
  private drawIssue(f: Frame) {
    const [x, y, w, h] = [12, 2, 36, 25];
    const { steps } = this;
    const ready = steps >= STEPS;
    f.box(x, y, w, h, ready ? ON : PAPER);
    if (ready) f.box(x + 1, y + 1, w - 2, h - 2, ON);
    const parts: (() => void)[] = [
      () => {
        f.rect(x + 7, y + 5, 5, 5, ON);
        f.rect(x + 6, y + 6, 7, 3, ON);
        f.rect(x + 5, y + 12, 9, 6, ON);
        f.rect(x + 4, y + 13, 11, 5, ON);
      },
      () => f.rect(x + 19, y + 5, 13, 2, ON),
      () => f.rect(x + 19, y + 9, 9, 2, PAPER),
      () => f.rect(x + 19, y + 13, 11, 2, PAPER),
      () => f.rect(x + 4, y + 21, 11, 1, PAPER),
      () => f.art(x + 21, y + 16, CHECK, ON),
    ];
    for (const part of parts.slice(0, steps)) part();
    // A band of light passes over the finished card.
    const shine = (this.clock - STEPS * STEP_TAKES) * 70;
    if (ready && this.clock < ISSUED) for (let r = 0; r < h; r += 1) for (let c = 0; c < 3; c += 1) {
      const at = Math.round(shine - r / 2) + c;
      if (at >= 0 && at < w) f.set(x + at, y + r, PAPER);
    }
    for (let i = 0; i < STEPS; i += 1) {
      const left = 3 + i * 10;
      f.box(left, 31, 6, 6, i < steps ? ON : PAPER);
      if (i < steps) f.rect(left + 1, 32, 4, 4, ON);
      if (i < STEPS - 1) f.rect(left + 6, 33, 4, 2, i < steps - 1 ? ON : OFF);
      if (i < STEPS - 1 && i >= steps - 1) for (const c of [7, 9]) f.set(left + c, 34, PAPER);
    }
  }
  /** The card turns into a proof, the proof into a QR, and the other phone checks it by itself. */
  private drawOffline(f: Frame) {
    const { clock } = this;
    f.box(1, 1, 22, 11, PAPER);
    f.rect(4, 4, 3, 2, ON);
    f.rect(3, 7, 5, 2, ON);
    f.rect(11, 4, 8, 1, PAPER);
    f.rect(11, 7, 6, 1, PAPER);
    // The proof falls into the code row by row.
    const rows = Math.round(Math.min(1, Math.max(0, (clock - 0.3) / 1.2)) * 22);
    const code = new Frame();
    qr(code, 1, 16, 22, 5, ON);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < 22; c += 1) f.set(1 + c, 16 + r, code.get(1 + c, 16 + r));
    if (clock < 1.5) for (const c of [6, 11, 16]) f.rect(c, 12 + (Math.floor(clock * 14 + c) % 4), 1, 1, ON);
    if (this.changed && rows >= 22) {
      f.rect(12, 26, 5, 5, OFF);
      f.rect(13, 27, 3, 3, ALERT);
    }
    // The other phone reads it.
    const face = !this.checked ? PAPER : proves(this.changed) ? ON : ALERT;
    f.box(38, 3, 20, 34, face);
    f.rect(45, 5, 6, 1, face);
    const reach = Math.round(Math.min(1, Math.max(0, (clock - 1.6) / 0.6)) * 13);
    for (const y of [20, 27, 34]) for (let i = 0; i < reach; i += 2) f.set(25 + i, Math.round(y + ((20 - y) * i) / 13), face);
    if (this.checked) f.art(proves(this.changed) ? 43 : 45, 16, proves(this.changed) ? CHECK : CROSS, face);
    else if (clock > 1.8) f.rect(42, 10 + Math.round((clock - 1.8) * 18), 12, 1, ON);
  }
}

// ---------------------------------------------------------------- answers from the FAQ, or a person

/** How well the best FAQ entry fits each question of the picture, 0..1. Made up for the picture. */
export const QUESTIONS = { known: { score: 0.86, best: 4 }, close: { score: 0.52, best: 1 }, unknown: { score: 0.18, best: 8 } } as const;
export type Question = keyof typeof QUESTIONS;
/** Below the line nothing is answered: the question goes to a person. */
export const answers = (score: number, line: number) => score >= line;

/** The record of the test: questions made from a sample FAQ. For the last three the FAQ had nothing. */
export const EXAM = { all: 30, outside: 3 } as const;
/** Their places among the 30 are made up for the picture. */
const OUTSIDE = [8, 17, 25];
const EXAM_STEP = 0.095;
const EXAM_ENDS = EXAM.all * EXAM_STEP + 1;

const PAGE_COLS = 3;
export type AnswerPart = "line" | "exam";
export class AnswerScene implements Scene {
  part: AnswerPart = "line";
  question: Question = "known";
  /** 1..9, the line in tenths. */
  line = 6;
  clock = 0;

  restart() {
    this.clock = 0;
  }
  /** Straight to the end, while the line is being dragged. */
  finish() {
    this.clock = 3.4;
  }
  get score() {
    return QUESTIONS[this.question].score;
  }
  get answered() {
    return answers(this.score, this.line / 10);
  }
  get over() {
    return this.clock > 2.2;
  }
  /** Questions of the test that have reached their place. */
  get tested() {
    return Math.min(EXAM.all, Math.max(0, Math.floor((this.clock - 0.5) / EXAM_STEP)));
  }
  step(seconds: number) {
    const end = this.part === "exam" ? EXAM_ENDS : 3.4;
    this.clock = Math.min(end, this.clock + seconds);
    return this.clock < end;
  }
  labels(): Label[] {
    if (this.part === "exam") return [{ x: 11.5, y: 1.2, text: "시험 질문" }, { x: 47, y: 26, text: "FAQ에 근거 있음" }, { x: 53.2, y: 31, text: "답하지 않음" }];
    return [
      { x: 13.5, y: 0.6, text: "FAQ" },
      { x: 33.5, y: 0.6, text: "근거 점수" },
      { x: 27.6, y: 38 - (this.line / 10) * 36, text: "기준" },
      { x: 51, y: 0.8, text: "AI 답변" },
      { x: 52, y: 19.6, text: "사람에게" },
    ];
  }
  /** Thirty questions go through the line. Those with their source go up, the others to a person. */
  private drawExam(f: Frame) {
    f.box(34, 1, 26, 23, PAPER);
    f.rect(40, 29, 5, 4, PAPER);
    f.rect(39, 30, 7, 2, PAPER);
    f.rect(38, 34, 9, 5, PAPER);
    f.rect(29, 3, 1, 34, PAPER);
    let [found, passed] = [0, 0];
    for (let i = 0; i < EXAM.all; i += 1) {
      const outside = OUTSIDE.includes(i);
      const from = [2 + (i % 5) * 4, 4 + Math.floor(i / 5) * 6] as const;
      const to = outside ? ([48 + passed * 4, 34] as const) : ([36 + (found % 6) * 4, 3 + Math.floor(found / 6) * 4] as const);
      if (outside) passed += 1;
      else found += 1;
      const t = Math.min(1, Math.max(0, (this.clock - i * EXAM_STEP) / 0.5));
      const ease = t * t * (3 - 2 * t);
      // Up to the line first, then to its place.
      const [x, y] = t < 0.5 ? [from[0] + (28 - from[0]) * ease * 2, from[1] + (20 - from[1]) * ease * 2] : [28 + (to[0] - 28) * (ease * 2 - 1), 20 + (to[1] - 20) * (ease * 2 - 1)];
      f.rect(Math.round(x), Math.round(y), 3, 3, t === 0 || outside ? PAPER : ON);
      if (outside && t > 0) f.set(Math.round(x) + 1, Math.round(y) + 1, OFF);
    }
    // The place that they left says how many there were.
    if (this.tested === EXAM.all) f.text(3, 12, String(EXAM.all), PAPER, 2);
  }
  draw(f: Frame) {
    if (this.part === "exam") return this.drawExam(f);
    const { best } = QUESTIONS[this.question];
    // The FAQ on the left, read page by page.
    const reading = Math.floor(this.clock / 0.12);
    for (let i = 0; i < 9; i += 1) {
      const [x, y] = [1 + (i % PAGE_COLS) * 9, 2 + Math.floor(i / PAGE_COLS) * 13];
      const found = reading >= 9 && i === best;
      const face = found ? ON : PAPER;
      f.box(x, y, 8, 11, face);
      if (found) f.rect(x + 1, y + 1, 6, 9, this.score > 0.3 ? ON : OFF);
      const ink: Face = found && this.score > 0.3 ? OFF : face;
      if (i <= reading) for (let row = 0; row < 3; row += 1) f.rect(x + 2, y + 3 + row * 2, row === 2 ? 2 : 4, 1, ink);
    }
    // How well the best page fits, against the line.
    const rise = Math.min(1, Math.max(0, (this.clock - 1.1) / 0.8));
    const height = Math.round(this.score * rise * 36);
    const pass = this.answered;
    f.rect(31, 38 - height, 5, height, !this.over ? PAPER : pass ? ON : ALERT);
    const at = 38 - Math.round((this.line / 10) * 36);
    for (let x = 29; x < 39; x += 1) if (x < 31 || x > 35 || height < 38 - at) f.set(x, at, PAPER);
    // Where the question goes: an answer above, a person below.
    const up = this.over && pass ? ON : PAPER;
    const down = this.over && !pass ? ON : PAPER;
    f.box(43, 3, 16, 13, up);
    f.rect(46, 16, 2, 1, up);
    f.set(46, 17, up);
    if (this.over && pass) f.art(46, 6, CHECK, ON);
    else for (const y of [7, 10]) f.rect(46, y, y === 7 ? 10 : 6, 1, up);
    f.rect(49, 22, 5, 5, down);
    f.rect(48, 23, 7, 3, down);
    f.rect(46, 29, 11, 8, down);
    f.rect(45, 31, 13, 6, down);
    if (this.over) for (let i = 0; i < 5; i += 1) f.set(38 + i, pass ? 9 : 31, i % 2 ? OFF : ON);
  }
}

// ---------------------------------------------------------------- MyD: one app, four things in it

/** The kinds of data that I connected, in the order of the pictures. */
export const DATA = ["쇼핑", "건강검진", "진료기록", "금융"] as const;
const ICONS = [
  ["..####..", ".#....#.", "########", "########", "########", "########", "########", "########"],
  [".##..##.", "########", "########", "########", ".######.", "..####..", "...##...", "........"],
  [".######.", ".#....#.", ".#.##.#.", ".#....#.", ".#.##.#.", ".#....#.", ".#.##.#.", ".######."],
  ["..####..", ".#....#.", "#..##..#", "#.#....#", "#....#.#", "#..##..#", ".#....#.", "..####.."],
];
/** The screens of the trade of data that I built. */
export const SCREENS = 6;
export const CHAPTERS = ["screens", "update", "image", "mix"] as const;
export type Chapter = (typeof CHAPTERS)[number];
/** The notice picture in discs of 3 MB, before and after. */
export const PICTURE = Math.round(653 / 3);

export class AppScene implements Scene {
  chapter: Chapter = "screens";
  /** One kind of data, or all four. */
  source: number | null = null;
  clock = 0;
  private splash = Object.assign(new SplashScene(), { fixed: true });

  restart() {
    this.clock = 0;
    this.splash.restart();
  }
  step(seconds: number) {
    this.clock = Math.min(3.6, this.clock + seconds);
    if (this.chapter === "update") return this.splash.step(seconds);
    return this.clock < 3.6;
  }
  /** Screens that are lit. They come one by one, after the data. */
  get screens() {
    return Math.min(SCREENS, Math.max(0, Math.floor((this.clock - 1.3) / 0.3)));
  }
  labels(): Label[] {
    switch (this.chapter) {
      case "update":
        return this.splash.labels();
      case "screens":
        return [{ x: 15.4, y: 1.6, text: this.source === null ? `데이터 ${DATA.length}종` : DATA[this.source]! }, { x: 28.5, y: 0.5, text: "MyD 앱" }, { x: 49.5, y: 39.2, text: `만든 화면 ${SCREENS}개` }];
      case "image":
        return [{ x: 40.5, y: 4, text: "원본 약 653MB" }, ...(this.clock > 2.4 ? [{ x: 11.5, y: 23, text: "약 3MB" }] : [])];
      case "mix":
        return [{ x: 49, y: 10.5, text: "Swift" }, ...(this.clock > 0.9 ? [{ x: 49, y: 21.5, text: "Flutter" }] : []), ...(this.clock > 1.8 ? [{ x: 51, y: 32, text: "React Native" }] : [])];
    }
  }
  private drawScreens(f: Frame) {
    ICONS.forEach((icon, i) => {
      const on = this.source === null || this.source === i;
      const y = 1 + i * 10;
      f.art(1, y, icon, on ? ON : PAPER);
      if (!on) return;
      // It runs to the app, and the way stays.
      const reach = Math.min(1, Math.max(0, (this.clock - (this.source === null ? i * 0.15 : 0)) / 0.8));
      for (let c = 0; c < 10; c += 1) if (c / 10 < reach && (c % 2 === 0 || this.clock < 1.3)) f.set(10 + c, Math.round(y + 4 + ((19.5 - y - 4) * c) / 12), ON);
    });
    f.box(21, 2, 15, 36, PAPER);
    f.rect(26, 4, 5, 1, PAPER);
    ICONS.forEach((_, i) => {
      const on = (this.source === null || this.source === i) && this.clock > 0.8 + (this.source === null ? i * 0.12 : 0);
      f.rect(23, 7 + i * 7, 11, 5, on ? ON : OFF);
      if (!on) f.box(23, 7 + i * 7, 11, 5, PAPER);
    });
    for (let i = 0; i < SCREENS; i += 1) {
      const [x, y] = [40 + (i % 2) * 10, 1 + Math.floor(i / 2) * 13];
      const on = i < this.screens;
      f.box(x, y, 9, 12, on ? ON : PAPER);
      if (!on) continue;
      // Six different faces, so that they read as six screens.
      if (i === 0) f.rect(x + 2, y + 2, 5, 4, ON);
      if (i === 1) for (const r of [2, 4, 6, 8]) f.rect(x + 2, y + r, 5, 1, ON);
      if (i === 2) f.rect(x + 2, y + 7, 5, 3, ON);
      if (i === 3) f.art(x + 2, y + 4, ["....#", "#..##", "####.", ".##.."], ON);
      if (i === 4) f.art(x + 2, y + 3, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], ON);
      if (i === 5) for (const [c, r] of [[2, 2], [5, 2], [2, 6], [5, 6]] as const) f.rect(x + c, y + r, 2, 3, ON);
    }
  }
  draw(f: Frame) {
    if (this.chapter === "update") return this.splash.draw(f);
    if (this.chapter === "screens") return this.drawScreens(f);
    if (this.chapter === "image") {
      // Grows to its full size, then only the size of the screen is kept. An outline still tells how large it was.
      const full = Math.min(1, this.clock / 1.7);
      const kept = this.clock > 2.4;
      const n = Math.round(full * PICTURE);
      f.box(2, 4, 19, 32, PAPER);
      f.rect(9, 6, 5, 1, PAPER);
      if (kept) f.rect(11, 19, 1, 1, ON);
      for (let i = 0; i < n; i += 1) {
        const [column, row] = [i % 17, Math.floor(i / 17)];
        const outline = column === 0 || column === 16 || row === 0 || i + 17 >= PICTURE;
        if (!kept || outline) f.set(24 + column * 2, 7 + row * 2, !kept ? ALERT : i ? PAPER : ON);
      }
      if (kept) f.art(35, 16, CHECK, ON);
      return;
    }
    // Three kinds of screen in one app. The second and the third slide in over the first.
    const [x, y, w, h] = [18, 1, 24, 38];
    f.box(x, y, w, h, PAPER);
    f.rect(x + 9, y + 2, 6, 1, PAPER);
    const slide = (after: number) => Math.round((1 - Math.min(1, Math.max(0, (this.clock - after) / 0.7))) * 20);
    const row = (top: number, from: number, draw: (left: number, width: number) => void) => from < 20 && draw(x + 2 + from, 20 - from);
    row(0, 0, (left, width) => f.rect(left, y + 5, width, 9, ON));
    row(1, slide(0.6), (left, width) => f.rect(left, y + 16, width, 9, PAPER));
    row(2, slide(1.5), (left, width) => {
      for (let r = 0; r < 9; r += 1) for (let c = 0; c < width; c += 1) if ((r + c) % 2 === 0) f.set(left + c, y + 27 + r, ON);
    });
  }
}
