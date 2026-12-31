// The scenes of the main cases. As in scenes.ts, each rule (`stationFor`, `answers`) stands apart from its drawing.
import { ALERT, Frame, OFF, ON, PAPER, type Face } from "./frame.ts";
import { MAP, PLACES, REGIONS, type Region } from "./korea.ts";
import { spell, SYLLABLE } from "./syllables.ts";
import { reach, touch, type Label } from "./labels.ts";
import { PassScene } from "./pass.ts";
import { ReviveScene } from "./revive.ts";
import type { Scene } from "./scenes.ts";

const CHECK = ["........##", ".......###", "##....###.", "###..###..", ".######...", "..####....", "...##....."];
const CROSS = ["##...##", "###.###", ".#####.", "..###..", ".#####.", "###.###", "##...##"];

// ---------------------------------------------------------------- tbn: which region a place belongs to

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

const MAP_W = 23;
const MAP_H = 38;
export const regions = Object.keys(REGIONS) as Region[];

type Spot = readonly [number, number];
/** The place on land that is nearest to a place of the map. A car that leaves the coast stays on it. */
export function ashore(x: number, y: number): Spot {
  if (regionAt(Math.floor(x), Math.floor(y))) return [x, y];
  let best: Spot = [0, 0];
  let least = Infinity;
  for (let r = 0; r < MAP_H; r += 1) for (let c = 0; c < MAP_W; c += 1) {
    const d = (c + 0.5 - x) ** 2 + (r + 0.5 - y) ** 2;
    if (d < least && regionAt(c, r)) [best, least] = [[c + 0.5, r + 0.5], d];
  }
  return best;
}
const middle = ([x, y]: Spot): Spot => [x + 0.5, y + 0.5];

/** A car on the map: it drives by itself, or a hand takes it along. */
class Driver {
  /** Where the car is, in discs of the map. */
  at: Spot = middle(PLACES.천안);
  private from: Spot = this.at;
  private to: Spot = this.at;
  private trip = 0;
  private clock = 0;

  put(at: Spot) {
    [this.at, this.trip, this.clock] = [ashore(...at), 0, 0];
  }
  /** Drives to a disc of the map. */
  drive(to: Spot, seconds: number) {
    [this.from, this.to, this.trip, this.clock] = [this.at, middle(to), seconds, 0];
  }
  get drives() {
    return this.clock < this.trip;
  }
  /** The disc of the map where the car is. */
  get here(): Spot {
    return [Math.floor(this.at[0]), Math.floor(this.at[1])];
  }
  /** The disc where it will be once it stops. */
  get goal(): Spot {
    const [x, y] = this.drives ? this.to : this.at;
    return [Math.floor(x), Math.floor(y)];
  }
  step(seconds: number) {
    if (!this.drives) return;
    this.clock = Math.min(this.trip, this.clock + seconds);
    const way = this.clock / this.trip;
    const ease = way * way * (3 - 2 * way);
    this.at = ashore(this.from[0] + (this.to[0] - this.from[0]) * ease, this.from[1] + (this.to[1] - this.from[1]) * ease);
  }
}
const FIRST_TRIP = 1.7;

/** What the app sets to the region of the car, from the top of the phone to its bottom. */
export const SERVICES = ["방송", "알림", "제보 전화"] as const;
const SIGNS = [
  // A loudspeaker, a bell, a telephone.
  ["...#..#.", "..##...#", "####.#.#", "####.#.#", "####.#.#", "####.#.#", "..##...#", "...#..#."],
  ["...##...", "..####..", ".######.", ".######.", ".######.", "########", "........", "...##..."],
  [".##.....", "####....", "####....", ".##.....", ".###..#.", "..######", "...#####", "....###."],
];
/** How long after the border each of them turns to the new region, in seconds. */
const TURNS = [0.35, 0.5, 0.65];
/** Where the map lies on the board, and the phone. */
const LAND = { x: 1, y: 1 };
const SCREEN = { x: 28, y: 1, w: 31, h: 38 };
/** The middle of each sign in the phone. */
const SIGN_AT = [34, 43, 52];
const CAR = ["..#####..", ".##.#.##.", "#########", "#########", ".##...##."];
/** All of them have turned. */
const TURNED = 0.7;
/** How far from the middle of the car a hand can take it. */
const REACH = 5;

/** The whole country and one phone. Wherever the car is, the app belongs to that region: its station, its news, its telephone. */
export class LocalScene implements Scene {
  /** A hand has moved the car. */
  driven = false;
  private car = new Driver();
  /** Seconds since the region last changed. */
  private since = TURNED;

  /** The car drives over the first border by itself. */
  restart() {
    this.car.put(middle(PLACES.서울));
    this.since = TURNED;
    this.car.drive(PLACES.천안, FIRST_TRIP);
  }
  drive(to: Spot, seconds = 0.9) {
    this.driven = true;
    this.car.drive(to, seconds);
  }
  get here() {
    return this.car.here;
  }
  get goal() {
    return this.car.goal;
  }
  get region() {
    return regionAt(...this.car.here)!;
  }
  get arrived() {
    return !this.car.drives;
  }
  /** Where the middle of the car is on the board. */
  get spot(): Spot {
    return [LAND.x + this.car.at[0] - 0.5, LAND.y + this.car.at[1] - 0.5];
  }
  /** Drives to the disc of the board that was pressed. Returns false beside the land. */
  go(x: number, y: number) {
    const at: Spot = [x - LAND.x, y - LAND.y];
    if (!regionAt(...at)) return false;
    this.drive(at);
    return true;
  }
  grabs(x: number, y: number) {
    return Math.hypot(x - 0.5 - this.spot[0], y - 0.5 - this.spot[1]) < REACH;
  }
  /** A hand holds the car at this place of the board. */
  drag(x: number, y: number) {
    this.driven = true;
    this.move(() => this.car.put([x - LAND.x, y - LAND.y]));
  }
  private move(run: () => void) {
    const { region } = this;
    run();
    if (this.region !== region) this.since = 0;
  }
  step(seconds: number) {
    this.since = Math.min(TURNED, this.since + seconds);
    this.move(() => this.car.step(seconds));
    return this.car.drives || this.since < TURNED;
  }
  draw(f: Frame) {
    const { region } = this;
    // The country in small discs, so that every border shows. The region of the car is lit.
    const land = new Frame(MAP_W * 2 + 4, MAP_H * 2);
    for (let r = 0; r < land.rows; r += 1) for (let c = 0; c < land.cols; c += 1) {
      const at = (dx: number, dy: number) => regionAt(Math.floor((c + dx) / 2), Math.floor((r + dy) / 2));
      const real = at(0, 0);
      if (real && (real === region || at(1, 0) !== real || at(0, 1) !== real || !at(-1, 0) || !at(0, -1))) land.set(c, r, real === region ? ON : PAPER);
    }
    const [cx, cy] = this.car.at.map((v) => Math.round(v * 2)) as [number, number];
    // A lit ring says what to take hold of, and stands for the region where the car hides all of it.
    land.rect(cx - 6, cy - 6, 11, 11, ON);
    land.rect(cx - 7, cy - 5, 13, 9, ON);
    land.rect(cx - 6, cy - 5, 11, 9, OFF);
    land.art(cx - 5, cy - 3, CAR, PAPER);

    const { x, y, w, h } = SCREEN;
    // The phone lights up at the border, until everything in it belongs to the new region.
    f.box(x, y, w, h, this.since < TURNS.at(-1)! ? ON : PAPER);
    f.rect(x + 13, y + 2, 5, 1, PAPER);
    const name = new Frame(54, SYLLABLE);
    for (const [c, r] of spell(REGIONS[region].name)) name.set(c, r, ON);
    f.fine = [{ ...LAND, cols: land.cols, rows: land.rows, data: land.data }, { x: x + 2, y: y + 6, cols: name.cols, rows: name.rows, data: name.data }];
    SIGNS.forEach((sign, i) => f.art(SIGN_AT[i]! - 4, y + 22, sign, this.since >= TURNS[i]! ? ON : PAPER));
  }
  labels(): Label[] {
    const [cx, cy] = this.spot;
    return [
      ...SERVICES.map((text, i) => ({ x: SIGN_AT[i]! - 0.5, y: 34, text })),
      ...(this.driven || !reach.hands ? [] : [{ x: Math.max(9, Math.min(17, cx)), y: cy < 9 ? cy + 4.2 : cy - 4, text: "자동차를 끌어 보세요" }]),
    ];
  }
}

// ---------------------------------------------------------------- tbn, on the page of the work: which station the old rule found

/** Where the car drives, a disc of the map is two by two discs of the board. The board shows a part of the country and follows the car up and down. */
const ZOOM = 2;
const LEFT = 1;
const LAST = MAP_H * ZOOM - 40;
/** The rows of the board between which the car stays while the map still has more to show. */
const KEEP = [11, 28] as const;
/** How fast the map follows, in discs a second. */
const FOLLOWS = 34;
/** Where the name of each region stands, in discs of the board from the corner of the large map: on the region, beside its station. */
const NAMES: Record<Region, Spot> = { G: [11, 15], W: [23, 15], B: [22, 31], C: [9, 27], D: [22, 35], J: [11, 47], K: [9, 59], T: [33, 39], N: [39, 37], U: [36, 47.5], S: [39, 53.5], Y: [31, 57], E: [14, 73] };
/** The column where the phone beside the large map begins. */
const PHONE = 45;
/** How long its sound shows, in seconds. */
const SOUNDS = 2.2;

export class BorderScene implements Scene {
  rule: Rule = "near";
  /** A hand has moved the car. */
  driven = false;
  private wheel = new Driver();
  /** Where the hand that holds the car is on the board. */
  private hand: Spot | null = null;
  /** The row of the large map at the top of the board. */
  private top = 3;
  /** Seconds since the broadcast last changed. */
  private heard = 0;

  /** From the beginning: the car drives over the first border. */
  restart() {
    [this.heard, this.top, this.hand] = [0, 3, null];
    this.wheel.put(middle(PLACES.서울));
    this.wheel.drive(PLACES.천안, FIRST_TRIP);
  }
  /** The car drives to a disc of the map by itself. */
  drive(to: Spot, seconds = 1.1) {
    this.hand = null;
    this.wheel.drive(to, seconds);
  }
  /** The app looks for a station by another rule. The car stays where it is. */
  change() {
    this.heard = 0;
  }
  get me() {
    return this.wheel.here;
  }
  get goal() {
    return this.wheel.goal;
  }
  get home() {
    return regionAt(...this.me)!;
  }
  get station() {
    return stationFor(...this.me, this.rule)!;
  }
  /** Where the middle of the car is on the board. */
  get car(): Spot {
    return [LEFT + this.wheel.at[0] * ZOOM, this.wheel.at[1] * ZOOM - this.top];
  }
  /** Drives to the disc of the board that was pressed. Returns false for the sea. */
  go(x: number, y: number) {
    const at: Spot = [Math.floor((x - LEFT) / ZOOM), Math.floor((y + this.top) / ZOOM)];
    if (!regionAt(...at) || x > PHONE - 2) return false;
    this.driven = true;
    this.drive(at);
    return true;
  }
  grabs(x: number, y: number) {
    return Math.hypot(x - this.car[0], y - this.car[1]) < 6;
  }
  /** A hand holds the car at this place of the board. The broadcast follows at once. */
  drag(x: number, y: number) {
    this.driven = true;
    this.hand = [x, y];
    this.held();
  }
  release() {
    this.hand = null;
  }
  private held() {
    if (this.hand) this.move(() => this.wheel.put([(this.hand![0] - LEFT) / ZOOM, (Math.min(40, Math.max(0, this.hand![1])) + this.top) / ZOOM]));
  }
  private move(run: () => void) {
    const { station } = this;
    run();
    if (this.station !== station) this.heard = 0;
  }
  /** The map follows the car. Returns whether it still moves. */
  private follow(seconds: number) {
    const row = this.wheel.at[1] * ZOOM;
    const wanted = Math.min(LAST, Math.max(0, Math.min(row - KEEP[0], Math.max(row - KEEP[1], this.top))));
    const way = wanted - this.top;
    // Under a hand the map runs faster the nearer the hand is to the edge.
    this.top += Math.sign(way) * Math.min(Math.abs(way), seconds * (this.hand ? 2 + Math.abs(way) * 4 : FOLLOWS));
    // The hand stays where it is, so the car goes on over the map.
    if (way) this.held();
    return Math.abs(way) > 0.01;
  }
  step(seconds: number) {
    this.heard = Math.min(SOUNDS, this.heard + seconds);
    this.move(() => this.wheel.step(seconds));
    const moves = this.follow(seconds);
    return moves || this.wheel.drives || this.heard < SOUNDS;
  }
  /** The map around the car, with the borders. The region of the car lights up, and turns orange where the app would play another station. */
  draw(f: Frame) {
    const { home, station } = this;
    const top = Math.round(this.top);
    for (let r = 0; r < f.rows; r += 1) for (let c = 0; c < MAP_W * ZOOM; c += 1) {
      const [x, y] = [Math.floor(c / ZOOM), Math.floor((r + top) / ZOOM)];
      const real = regionAt(x, y);
      if (!real) continue;
      const next = (dx: number, dy: number) => regionAt(Math.floor((c + dx) / ZOOM), Math.floor((r + top + dy) / ZOOM));
      // One line between two regions, on the side of the first, and one along the sea.
      const line = [next(1, 0), next(0, 1)].some((other) => other !== real) || !next(-1, 0) || !next(0, -1);
      if (real === home) f.set(LEFT + c, r, stationFor(x, y, this.rule) === real ? ON : ALERT);
      else if (line) f.set(LEFT + c, r, PAPER);
    }
    const [cx, cy] = this.car.map(Math.round) as [number, number];
    if (this.rule === "near") {
      // The straight line that the old rule measures.
      const [sx, sy] = [LEFT + (REGIONS[station].at[0] + 0.5) * ZOOM, (REGIONS[station].at[1] + 0.5) * ZOOM - top];
      const steps = Math.max(1, Math.round(Math.hypot(sx - cx, sy - cy) / 2));
      for (let i = 0; i <= steps; i += 1) f.set(Math.round(cx + ((sx - cx) * i) / steps), Math.round(cy + ((sy - cy) * i) / steps), home === station ? ON : ALERT);
    }
    for (const key of regions) {
      const [x, y] = [LEFT + REGIONS[key].at[0] * ZOOM, REGIONS[key].at[1] * ZOOM - top];
      f.rect(x - 1, y - 1, 4, 4, OFF);
      f.rect(x, y, 2, 2, key !== station ? PAPER : home === station ? ON : ALERT);
    }
    f.rect(cx - 5, cy - 4, 11, 7, OFF);
    f.art(cx - 4, cy - 3, CAR, PAPER);
    // The phone plays what was found. The bars stop after a while.
    const [x, y, w, h] = [PHONE, 7, 14, 28];
    f.rect(x - 1, 0, w + 1, f.rows, OFF);
    f.box(x, y, w, h, PAPER);
    f.rect(x + 5, y + 2, 5, 1, PAPER);
    const face = home !== station ? ALERT : ON;
    for (let i = 0; i < 5; i += 1) {
      const high = this.heard >= SOUNDS ? [4, 8, 11, 7, 5][i]! : 3 + Math.round(Math.abs(Math.sin(this.heard * (4 + i * 0.7) + i)) * 9);
      f.rect(x + 2 + i * 2, y + 18 - high, 1, high, face);
    }
    f.rect(x + 2, y + 21, w - 4, 1, PAPER);
    f.rect(x + 2, y + 21, Math.round((this.heard / SOUNDS) * (w - 4)), 1, face);
    f.rect(x + 5, y + 23, 2, 3, face);
    f.rect(x + 8, y + 23, 2, 3, face);
  }
  labels(): Label[] {
    const name = `${REGIONS[this.station].name} 방송`;
    // Where the car really is, beside what the phone plays. Until a hand has moved the car it says what to do, also while the car drives.
    const [x, y] = this.car;
    const text = this.driven || !reach.hands ? `지금 ${REGIONS[this.home].name}` : "자동차를 끌어 보세요";
    const own: Label[] = [{ x: Math.max(this.driven || !reach.hands ? 6 : 11, x), y: y < 10 ? y + 5 : y - 6, text }, { x: PHONE + 7, y: 3.5, text: name }];
    // The names of the regions around it, as far as they are on the board and the car leaves room.
    const top = Math.round(this.top);
    const names = regions.map((key): Label => {
      const [left, down] = NAMES[key];
      return { x: LEFT + left, y: down - top, text: REGIONS[key].name, ...(key === "D" ? { to: [LEFT + REGIONS.D.at[0] * ZOOM + 1, REGIONS.D.at[1] * ZOOM + 1 - top] as const } : {}) };
    });
    return [...own, ...names.filter((label) => label.y > 1 && label.y < 38 && (Math.abs(label.x - x) > 8 || Math.abs(label.y - y) > 5) && !own.some((other) => touch(label, other)))];
  }
}

// ---------------------------------------------------------------- 장병e음: the visitor's own pass (pass.ts), issued in six steps, checked offline

const FINDER = ["#######", "#.....#", "#.###.#", "#.###.#", "#.###.#", "#.....#", "#######"];
/** Looks like a QR code and says nothing: the corners are real, the rest is noise. */
/** Looks like a QR code, and says nothing. */
export function fakeCode(f: Frame, x: number, y: number, size: number, seed = 5, face: Face = ON) {
  if (size < 21) return tiny(f, x, y, size, face);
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

/** The same as a small mark on a card. */
function tiny(f: Frame, x: number, y: number, size: number, face: Face) {
  let n = 17;
  for (let r = 0; r < size; r += 1) for (let c = 0; c < size; c += 1) {
    n = (n * 16807) % 2147483647;
    const [low, right, down] = [c < 3 && r < 3, c >= size - 3 && r < 3, c < 3 && r >= size - 3];
    const hole = (low && c === 1 && r === 1) || (right && c === size - 2 && r === 1) || (down && c === 1 && r === size - 2);
    const beside = (c < 4 && r < 4) || (c >= size - 4 && r < 4) || (c < 4 && r >= size - 4);
    if (low || right || down ? !hole : !beside && n % 100 < 50) f.set(x + c, y + r, face);
  }
}

/** How many steps the card takes to be issued. */
export const STEPS = 6;
const STEP_TAKES = 0.55;
const ISSUED = STEPS * STEP_TAKES + 0.9;
const CHECKED = 3.6;
export type IdPart = "pass" | "issue" | "offline";
/** A proof holds only as it was made: one changed value and the check fails. */
export const proves = (changed: boolean) => !changed;

export class IdScene implements Scene {
  part: IdPart = "issue";
  /** Someone changed one value of the proof. */
  changed = false;
  readonly pass = new PassScene();
  private clock = 0;

  restart() {
    this.clock = 0;
  }
  lit() {
    return this.part === "pass" ? this.pass.lit() : null;
  }
  get quick() {
    return this.part === "pass" && this.pass.quick;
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
    if (this.part === "pass") return this.pass.step(seconds);
    const end = this.part === "issue" ? ISSUED : CHECKED;
    this.clock = Math.min(end, this.clock + seconds);
    return this.clock < end;
  }
  draw(f: Frame) {
    if (this.part === "pass") return this.pass.draw(f);
    if (this.part === "issue") return this.drawIssue(f);
    this.drawOffline(f);
  }
  labels(): Label[] {
    if (this.part === "pass") return this.pass.labels();
    if (this.part === "issue") return [{ x: 30, y: 29, text: this.steps < STEPS ? `${this.steps + 1}단계` : "발급 완료" }];
    return [
      { x: 30, y: 4, text: "신분증", to: [22, 4] },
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
    fakeCode(code, 1, 16, 22);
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

/** Below the line nothing is answered: the question goes to a person. */
export const answers = (score: number, line: number) => score >= line;

/** The record of the test: questions made from a sample FAQ. For the last three the FAQ had nothing. */
export const EXAM = { all: 30, outside: 3 } as const;
/** Their places among the 30 are made up for the picture. */
const OUTSIDE = [8, 17, 25];
const EXAM_STEP = 0.095;
const EXAM_ENDS = EXAM.all * EXAM_STEP + 1;

/** Questions of the picture: how well the best FAQ entry fits, 0..1, and whether the FAQ has an answer at all. All of it is made up. */
export const EXAMPLES = Array.from({ length: 30 }, (_, i) => {
  const outside = OUTSIDE.indexOf(i);
  return outside < 0 ? { score: 0.56 + ((i * 11) % 27) * 0.0158, known: true } : { score: [0.14, 0.33, 0.48][outside]!, known: false };
});
/** Where the questions stand: as high as their score, side by side where two would touch. */
const SPOTS = (() => {
  const taken: { x: number; y: number }[] = [];
  EXAMPLES.forEach(({ score }, i) => {
    const y = rowOf(score * 10) - 1;
    const free = Array.from({ length: 8 }, (_, n) => 1 + ((n * 3 + i * 7) % 8) * 4).find((x) => taken.every((t) => t.x !== x || Math.abs(t.y - y) > 3));
    taken.push({ x: free ?? 1 + (i % 8) * 4, y });
  });
  return taken;
})();
/** The row of the line, for 1..9. */
function rowOf(line: number) {
  return 38 - Math.round((line / 10) * 36);
}
/** The first question falls at once, the last one after this many seconds. Each falls this long. */
const RAIN = 1.9;
const FALLS = 0.7;

export type AnswerPart = "line" | "exam";
export class AnswerScene implements Scene {
  part: AnswerPart = "line";
  /** 1..9, the line in tenths. It begins too low, so that there is something to put right. */
  line = 3;
  /** A hand has moved the line. */
  moved = false;
  clock = 0;

  restart() {
    this.clock = 0;
  }
  /** Moves the line. The questions that are still falling land at once. */
  put(line: number) {
    this.line = Math.min(9, Math.max(1, Math.round(line * 2) / 2));
    this.moved = true;
    this.clock = RAIN + FALLS;
  }
  grabs(x: number, y: number) {
    return this.part === "line" && x < 39 && Math.abs(y - rowOf(this.line) - 0.5) < 4;
  }
  drag(y: number) {
    this.put(((38.5 - y) / 36) * 10);
  }
  /** The questions that have landed, as the line splits them now. */
  get split() {
    const landed = EXAMPLES.filter((_, i) => this.clock >= (i / 29) * RAIN + FALLS);
    const answered = landed.filter(({ score }) => answers(score, this.line / 10));
    const passed = landed.filter((q) => !answered.includes(q));
    return { answered, passed, wrong: answered.filter((q) => !q.known).length, needless: passed.filter((q) => q.known).length };
  }
  get over() {
    return this.clock >= RAIN + FALLS;
  }
  /** Questions of the test that have reached their place. */
  get tested() {
    return Math.min(EXAM.all, Math.max(0, Math.floor((this.clock - 0.5) / EXAM_STEP)));
  }
  step(seconds: number) {
    const end = this.part === "exam" ? EXAM_ENDS : RAIN + FALLS;
    this.clock = Math.min(end, this.clock + seconds);
    return this.clock < end;
  }
  labels(): Label[] {
    if (this.part === "exam") return [{ x: 11.5, y: 1.2, text: "시험 질문" }, { x: 47, y: 1, text: "FAQ에 근거 있음" }, { x: 53.2, y: 31, text: "답하지 않음" }];
    const { answered, passed } = this.split;
    const at = rowOf(this.line);
    return [
      { x: 49, y: 1.2, text: `AI가 답변 ${answered.length}개` },
      { x: 49, y: 21.2, text: `사람에게 ${passed.length}개` },
      ...(this.moved || !reach.hands ? [] : [{ x: 17, y: at + 3.6, text: "기준선을 끌어 보세요" }]),
    ];
  }
  /** The questions stand as high as their score. The line splits them, and the two sides on the right fill up. */
  private drawLine(f: Frame) {
    const { answered, passed } = this.split;
    const at = rowOf(this.line);
    EXAMPLES.forEach(({ score, known }, i) => {
      const { x, y } = SPOTS[i]!;
      const t = Math.min(1, Math.max(0, (this.clock - (i / 29) * RAIN) / FALLS));
      const row = Math.round(-4 + (y + 4) * t * t);
      const up = t === 1 && answers(score, this.line / 10);
      f.rect(x, row, 3, 3, up ? (known ? ON : ALERT) : PAPER);
      // A question without an answer in the FAQ is a ring.
      if (!known) f.set(x + 1, row + 1, OFF);
    });
    f.rect(0, at - 1, 36, 3, OFF);
    f.rect(0, at, 36, 1, PAPER);
    // The handle.
    f.rect(33, at - 3, 5, 7, OFF);
    f.art(34, at - 2, [".#.", "###", "###", "###", ".#."], PAPER);
    const pile = (list: typeof answered, top: number, face: (q: (typeof answered)[number]) => Face) => {
      f.box(39, top, 21, 17, list.length ? PAPER : OFF);
      list.forEach((q, n) => f.rect(41 + (n % 6) * 3, top + 2 + Math.floor(n / 6) * 3, 2, 2, face(q)));
    };
    pile([...answered].sort((a, b) => b.score - a.score), 3, (q) => (q.known ? ON : ALERT));
    pile([...passed].sort((a, b) => a.score - b.score), 23, () => PAPER);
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
    if (this.part === "exam") this.drawExam(f);
    else this.drawLine(f);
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

/** Where a picture of the data waits, its place in the app, and the part of the board that takes it: the app. */
const waits = (i: number) => ({ x: 5, y: 5 + i * 10 });
const seat = (i: number) => ({ x: 33, y: 9.5 + i * 7 });
const APP = { from: 22, to: 42 };
/** Seconds that a picture flies when nobody carries it. */
const FLIGHT = 0.7;
/** Seconds that a new connection lights up, and that the app takes to open its screens once it has all of the data. */
const JOINED = 0.55;
const OPENING = 2.1;

export class AppScene implements Scene {
  chapter: Chapter = "screens";
  readonly revive = new ReviveScene();
  /** For each kind of data: seconds since it was connected, or null. */
  private since: (number | null)[] = DATA.map(() => null);
  /** The picture that a hand carries, or that flies by itself. */
  private held: { i: number; x: number; y: number; from: Spot } | null = null;
  private flight: { i: number; t: number } | null = null;
  /** A hand has carried one. */
  carried = false;
  private clock = 0;
  /** Seconds since the app has all of the data. */
  private full = 0;

  /** From the beginning. The first kind of data connects by itself, the others wait for the visitor. */
  restart() {
    [this.clock, this.held] = [0, null];
    this.revive.restart();
    if (this.chapter !== "screens") return;
    this.since = DATA.map(() => null);
    this.full = 0;
    this.flight = { i: 0, t: -0.5 };
  }
  /** Connects these and only these. */
  connect(list: number[]) {
    [this.held, this.flight, this.full] = [null, null, 0];
    this.since = DATA.map((_, i) => (list.includes(i) ? 0 : null));
  }
  /** Connects one of them, or takes it out again. */
  toggle(i: number) {
    this.carried = true;
    if (this.flight && this.flight.i !== i) this.land(this.flight.i);
    if (this.flight || this.since[i] !== null) this.leave(i);
    else this.flight = { i, t: 0 };
  }
  private leave(i: number) {
    [this.since[i], this.flight, this.full] = [null, null, 0];
  }
  get joined() {
    return DATA.flatMap((_, i) => (this.since[i] === null ? [] : [i]));
  }
  /** Connected, or on its way. */
  has(i: number) {
    return this.since[i] !== null || this.flight?.i === i;
  }
  /** All of the data is in the app. */
  get whole() {
    return this.joined.length === DATA.length;
  }
  /** The picture at this place of the board, or -1. */
  private under(x: number, y: number) {
    return DATA.findIndex((_, i) => x > -1 && x < 20 && Math.abs(y - waits(i).y) < 5);
  }
  /** Only a picture that waits can be dragged. A finger has to be on the picture itself, or it could not scroll the page there. */
  grabs(x: number, y: number, finger = false) {
    if (this.chapter === "update") return this.revive.grabs(x, y);
    const i = finger && x > 11 ? -1 : this.under(x, y);
    return this.chapter === "screens" && (this.held !== null || (i >= 0 && this.since[i] === null));
  }
  /** A press connects a picture, or takes it out. Returns false beside the pictures. */
  press(x: number, y: number) {
    const i = this.chapter === "screens" ? this.under(x, y) : -1;
    if (i >= 0) this.toggle(i);
    return i >= 0;
  }
  drag(x: number, y: number, first: boolean) {
    if (this.chapter === "update") return this.revive.drag(x);
    if (first) {
      const i = this.under(x, y);
      if (this.flight) this.land(this.flight.i);
      this.held = i < 0 ? null : { i, x, y, from: [x, y] };
      this.carried = true;
    } else if (this.held) Object.assign(this.held, { x, y });
  }
  /** Over the app it connects. A mere press sends it there, and anywhere else it goes back. */
  release() {
    if (!this.held) return;
    const { i, x, y, from } = this.held;
    this.held = null;
    if (x > APP.from && x < APP.to) this.land(i);
    else if (Math.hypot(x - from[0], y - from[1]) < 4) this.flight = { i, t: 0 };
  }
  onJoin = () => {};
  private land(i: number) {
    this.since[i] = 0;
    this.flight = null;
    this.onJoin();
  }
  step(seconds: number) {
    if (this.chapter === "update") return this.revive.step(seconds);
    this.clock = Math.min(3.6, this.clock + seconds);
    if (this.chapter !== "screens") return this.clock < 3.6;
    if (this.flight && (this.flight.t += seconds) >= FLIGHT) this.land(this.flight.i);
    this.since = this.since.map((t) => (t === null ? null : Math.min(JOINED, t + seconds)));
    if (this.whole) this.full = Math.min(OPENING, this.full + seconds);
    return this.flight !== null || this.since.some((t) => t !== null && t < JOINED) || (this.whole && this.full < OPENING);
  }
  /** Screens that are open. They come one by one, once the app has all of the data. */
  get screens() {
    return Math.min(SCREENS, Math.max(0, Math.floor((this.full - 0.3) / 0.25)));
  }
  labels(): Label[] {
    switch (this.chapter) {
      case "update":
        return this.revive.labels();
      case "screens": {
        const hint = this.carried || this.whole || !reach.hands ? `데이터 ${this.joined.length}종 연결` : "앱으로 끌어 보세요";
        return [
          ...DATA.map((text, i) => ({ x: 14.6, y: waits(i).y, text })),
          { x: 33, y: 0.5, text: "MyD 앱" },
          { x: 33, y: 39.2, text: hint },
          { x: 50.5, y: 39.2, text: `만든 화면 ${SCREENS}개` },
        ];
      }
      case "image":
        return [{ x: 40.5, y: 4, text: "원본 약 653MB" }, ...(this.clock > 2.4 ? [{ x: 11.5, y: 23, text: "약 3MB" }] : [])];
      case "mix":
        return [{ x: 49, y: 10.5, text: "Swift" }, ...(this.clock > 0.9 ? [{ x: 49, y: 21.5, text: "Flutter" }] : []), ...(this.clock > 1.8 ? [{ x: 51, y: 32, text: "React Native" }] : [])];
    }
  }
  private drawScreens(f: Frame) {
    const over = this.held && this.held.x > APP.from && this.held.x < APP.to;
    const { whole } = this;
    f.box(25, 2, 16, 36, over || whole ? ON : PAPER);
    if (whole) f.box(26, 3, 14, 34, ON);
    f.rect(30, 4, 6, 1, whole ? ON : PAPER);
    ICONS.forEach((icon, i) => {
      const t = this.since[i] ?? null;
      const y = 1 + i * 10;
      if (t !== null) {
        f.art(1, y, icon, ON);
        // The way to the app runs behind the name, and stays.
        for (let c = 0; c < 15; c += 1) f.rect(10 + c, Math.round(waits(i).y - 0.5 + ((seat(i).y - waits(i).y) * c) / 15), 1, 1, ON);
        f.rect(28, 7 + i * 7, 10, 5, t < JOINED && Math.floor(t * 7) % 2 ? PAPER : ON);
        return;
      }
      f.box(28, 7 + i * 7, 10, 5, PAPER);
      if (this.held?.i !== i && this.flight?.i !== i) f.art(1, y, icon, PAPER);
      else for (const [c, r] of [[1, y], [8, y], [1, y + 7], [8, y + 7]] as const) f.set(c, r, PAPER);
    });
    for (let i = 0; i < SCREENS; i += 1) {
      const [x, y] = [42 + (i % 2) * 9, 1 + Math.floor(i / 2) * 13];
      // Before it opens a screen is only four corners.
      if (i >= this.screens) {
        for (const [c, r] of [[0, 0], [8, 0], [0, 11], [8, 11]] as const) f.set(x + c, y + r, PAPER);
        continue;
      }
      f.box(x, y, 9, 12, ON);
      // Six different faces, so that they read as six screens.
      if (i === 0) f.rect(x + 2, y + 2, 5, 4, ON);
      if (i === 1) for (const r of [2, 4, 6, 8]) f.rect(x + 2, y + r, 5, 1, ON);
      if (i === 2) f.rect(x + 2, y + 7, 5, 3, ON);
      if (i === 3) f.art(x + 2, y + 4, ["....#", "#..##", "####.", ".##.."], ON);
      if (i === 4) f.art(x + 2, y + 3, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], ON);
      if (i === 5) for (const [c, r] of [[2, 2], [5, 2], [2, 6], [5, 6]] as const) f.rect(x + c, y + r, 2, 3, ON);
    }
    // The picture on its way, over everything else.
    const { flight } = this;
    const way = flight ? Math.max(0, flight.t / FLIGHT) : 0;
    const at = this.held ?? (flight && { i: flight.i, x: waits(flight.i).x + (seat(flight.i).x - waits(flight.i).x) * way * way, y: waits(flight.i).y + (seat(flight.i).y - waits(flight.i).y) * way * way });
    // The app is complete: the news runs once over the board.
    const ring = whole && this.full < OPENING ? this.full * 34 : 0;
    if (ring) for (let y = 0; y < f.rows; y += 1) for (let x = 0; x < f.cols; x += 1) if (Math.abs(Math.hypot(x - 33, y - 20) - ring) < 1.4 && f.get(x, y) === OFF) f.set(x, y, PAPER);
    if (!at) return;
    const [x, y] = [Math.round(at.x) - 4, Math.round(at.y) - 4];
    f.rect(x - 1, y - 1, 10, 10, OFF);
    f.art(x, y, ICONS[at.i]!, ON);
  }
  draw(f: Frame) {
    if (this.chapter === "update") return this.revive.draw(f);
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
