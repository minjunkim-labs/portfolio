// What each case shows on the board. Rules (`launch`, `admit`, `Queue`) are separate from drawing so tests can hold them
// to the facts in src/data/works.ts.
import { ALERT, COLS, COUNT, Frame, NAME, NAME_SMALL, NAME_THIN, OFF, ON, PAPER, type Face } from "./frame.ts";

export interface Scene {
  /** Advances the clock. Returns false once nothing moves any more. */
  step(seconds: number): boolean;
  draw(frame: Frame): void;
}

/** Runs a scene to its end, for static pictures and reduced motion. */
export function settle(scene: Scene) {
  for (let i = 0; i < 4000 && scene.step(0.05); i += 1);
}

// ---------------------------------------------------------------- name and mail

/** The waiting mark of a start screen, around its middle. */
const RING = [[0, -4], [3, -3], [4, 0], [3, 3], [0, 4], [-3, 3], [-4, 0], [-3, -3]] as const;

export const nameScene: Scene = {
  step: () => false,
  draw(f) {
    if (f.cols < COLS) NAME_SMALL.forEach((glyph, i) => f.art(1 + i * 13, 8, glyph, ON));
    else NAME.forEach((glyph, i) => f.art(4 + i * 18, 8, glyph, ON));
  },
};

/** The first screen: beside the words on a wide board, above them on a tall one. */
const hero = (tall: Scene["draw"], wide: Scene["draw"]): Scene => ({ step: () => false, draw: (f) => (f.cols < COLS ? tall(f) : wide(f)) });
const thinName = (f: Frame, x: number, y: number) => NAME_THIN.forEach((glyph, i) => f.art(x + i * 9, y, glyph, ON));
const phone = (f: Frame, x: number, y: number, open: boolean, h: 19 | 22) => {
  const w = 14;
  const short = h === 19;
  f.box(x, y, w, h, PAPER);
  f.rect(x + 5, y + 2, 4, 1, PAPER);
  if (open) {
    f.rect(x + 2, y + 5, 6, 1, ON);
    f.rect(x + 2, y + 7, 10, short ? 3 : 4, ON);
    for (const dy of short ? [11, 14] : [12, 16]) for (const dx of [2, 8]) f.rect(x + dx, y + dy, 4, short ? 2 : 3, ON);
  } else for (const [dx, dy] of RING) f.rect(x + 6 + Math.round(dx * 0.8), y + (short ? 9 : 11) + Math.round(dy * 0.8), 2, 2, ALERT);
};
/** Before anyone scrolls the board shows what it can do: the name, an app stuck at its start, the app opened, the name again. */
export const heroScenes: Scene[] = [
  hero((f) => thinName(f, 7, 13), (f) => thinName(f, 31, 15)),
  hero((f) => phone(f, 13, 8, false, 19), (f) => phone(f, 37, 8, false, 22)),
  hero((f) => phone(f, 13, 8, true, 19), (f) => phone(f, 37, 8, true, 22)),
];

const envelope = (f: Frame, y: number, flap: -1 | 1) => {
  const [x, w, h] = [14, 32, 22];
  f.box(x, y, w, h, ON);
  for (let i = 1; i < w / 2; i += 1) {
    const at = y + flap * Math.round(i * 0.72);
    f.set(x + i, at, ON);
    f.set(x + w - 1 - i, at, ON);
  }
};
export const mailScene: Scene = {
  step: () => false,
  draw: (f) => envelope(f, 9, 1),
};
/** After the address is shown: the flap is up and a checked letter looks out. */
export const openMailScene: Scene = {
  step: () => false,
  draw(f) {
    envelope(f, 16, -1);
    f.rect(17, 16, 26, 1, OFF);
    f.rect(17, 11, 1, 19, PAPER);
    f.rect(42, 11, 1, 19, PAPER);
    f.rect(17, 11, 26, 1, PAPER);
    f.art(24, 16, ["..........##", ".........###", "........###.", "##.....###..", "###...###...", ".###.###....", "..#####.....", "...###......", "....#......."], ON);
  },
};

// ---------------------------------------------------------------- iOS 26.4: which came first

export const TASK_AT = 4;
const LAUNCH_END = 10;

/** The splash asks for the connection once at TASK_AT. Only the fixed build asks again when the first callback comes. */
export function launch(callbackAt: number, fixed: boolean): { homeAt: number | null } {
  if (callbackAt <= TASK_AT) return { homeAt: TASK_AT };
  return { homeAt: fixed ? callbackAt : null };
}

export class SplashScene implements Scene {
  callbackAt = 7;
  fixed = false;
  clock = 0;

  restart() {
    this.clock = 0;
  }
  /** Straight to how it ends, so a visitor can drag the signal back and forth and see the edge. */
  finish() {
    this.clock = LAUNCH_END;
  }

  step(seconds: number) {
    this.clock = Math.min(LAUNCH_END, this.clock + seconds * 3.2);
    return this.clock < LAUNCH_END;
  }

  draw(f: Frame) {
    const { homeAt } = launch(this.callbackAt, this.fixed);
    const home = homeAt !== null && this.clock >= homeAt;
    const stuck = homeAt === null && this.clock >= TASK_AT;
    const [px, py] = [20, 1];
    f.box(px, py, 20, 28, PAPER);
    f.rect(px + 8, py + 2, 4, 1, PAPER);
    if (home) {
      f.rect(px + 3, py + 5, 8, 2, ON);
      f.rect(px + 3, py + 9, 14, 5, ON);
      for (const y of [16, 21]) for (const x of [3, 11]) f.rect(px + x, py + y, 6, 4, ON);
    } else {
      const turn = Math.floor((stuck ? TASK_AT : this.clock) * 4);
      RING.forEach(([dx, dy], i) => {
        const lit = stuck || (i + 8 - (turn % 8)) % 8 > 2;
        if (lit) f.rect(px + 9 + dx, py + 13 + dy, 2, 2, stuck ? ALERT : ON);
      });
    }
    // Timeline: the splash check hangs down from the line, the network callback stands on it.
    const at = (t: number) => 3 + Math.round((t / LAUNCH_END) * 53);
    f.rect(3, 35, 54, 1, PAPER);
    for (let x = 3; x <= at(this.clock); x += 1) f.set(x, 35, stuck && x > at(TASK_AT) ? ALERT : ON);
    f.rect(at(TASK_AT), 36, 2, 3, PAPER);
    const arrived = this.clock >= this.callbackAt;
    f.rect(at(this.callbackAt), 32, 2, 3, arrived ? ON : PAPER);
  }
}

// ---------------------------------------------------------------- forced update

export type Lookup = "ok" | "failed";
/** Blocks only a version known to be too old, unless the discarded fail-closed rule is on. */
export function admit(lookup: Lookup, oldVersion: boolean, failOpen: boolean): boolean {
  if (lookup === "failed") return failOpen;
  return !oldVersion;
}

type Walker = { lane: number; x: number; seat: number; old: boolean; state: "walk" | "in" | "back" | "held" };
const GATE_X = 34;

export class GateScene implements Scene {
  lookup: Lookup = "ok";
  failOpen = true;
  walkers: Walker[] = [];
  private clock = 0;

  constructor() {
    this.restart();
  }

  restart() {
    this.clock = 0;
    this.walkers = Array.from({ length: 15 }, (_, i) => ({
      lane: i % 5,
      x: -4 - Math.floor(i / 5) * 9 - ((i * 7) % 5),
      seat: 0,
      old: [3, 6, 14].includes(i),
      state: "walk" as const,
    }));
  }

  get entered() {
    return this.walkers.filter((w) => w.state === "in").length;
  }
  get toStore() {
    return this.walkers.filter((w) => w.state === "back").length;
  }
  get held() {
    return this.walkers.filter((w) => w.state === "held").length;
  }

  step(seconds: number) {
    this.clock += seconds;
    let moving = false;
    for (const w of this.walkers) {
      if (w.state === "walk") {
        const ahead = this.walkers.filter((o) => o !== w && o.lane === w.lane && o.state === "held").length;
        const stop = GATE_X - 4 - ahead * 5;
        w.x += seconds * 19;
        moving = true;
        if (w.x >= stop) {
          if (admit(this.lookup, w.old, this.failOpen)) {
            w.seat = 53 - 7 * this.walkers.filter((o) => o.lane === w.lane && o.state === "in").length - (w.lane % 2) * 2;
            w.state = "in";
          }
          else if (this.lookup === "ok") w.state = "back";
          else {
            w.state = "held";
            w.x = stop;
          }
        }
      } else if (w.state === "in" && w.x < w.seat) {
        w.x += seconds * 19;
        moving = true;
      } else if (w.state === "back" && w.x > -5) {
        w.x -= seconds * 19;
        moving = true;
      }
    }
    return moving;
  }

  draw(f: Frame) {
    const failed = this.lookup === "failed";
    // The app is the framed room on the right; the lookup lamp sits above its door.
    f.rect(GATE_X, 0, 26, 1, PAPER);
    f.rect(GATE_X, 39, 26, 1, PAPER);
    f.rect(59, 0, 1, 40, PAPER);
    for (let lane = 0; lane < 5; lane += 1) f.rect(GATE_X, 5 + lane * 7 - 2, 1, 2, PAPER);
    f.rect(GATE_X, 0, 1, 4, PAPER);
    f.rect(GATE_X, 38, 1, 2, PAPER);
    const shut = failed && !this.failOpen;
    if (shut) f.rect(GATE_X, 1, 2, 38, ALERT);
    if (failed) f.art(24, 0, ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"], ALERT);
    else f.art(24, 0, ["....#", "...##", "#.##.", "###..", ".#..."], ON);
    for (const w of this.walkers) {
      f.art(Math.round(w.x), 5 + w.lane * 7, [".#.", "###", ".#.", "#.#"], w.old ? ALERT : w.state === "held" ? PAPER : ON);
    }
  }
}

// ---------------------------------------------------------------- SHA-256

export class HashScene implements Scene {
  built = new Uint8Array(32);
  served = new Uint8Array(32);
  step() {
    return false;
  }
  get same() {
    return this.built.every((b, i) => b === this.served[i]);
  }
  /** Number of the 256 bits that differ. */
  get distance() {
    let n = 0;
    for (let i = 0; i < 256; i += 1) if (bit(this.built, i) !== bit(this.served, i)) n += 1;
    return n;
  }
  draw(f: Frame) {
    f.text(7, 3, "HTTP", PAPER);
    f.text(36, 3, "200", ON);
    f.text(27, 22, this.same ? "=" : "≠", this.same ? ON : ALERT);
    for (let i = 0; i < 256; i += 1) {
      const [x, y] = [i % 16, i >> 4];
      const [a, b] = [bit(this.built, i), bit(this.served, i)];
      if (a) f.set(7 + x, 17 + y, ON);
      if (b) f.set(37 + x, 17 + y, a === b ? ON : ALERT);
    }
  }
}
const bit = (bytes: Uint8Array, i: number) => (bytes[i >> 3]! >> (7 - (i & 7))) & 1;

// ---------------------------------------------------------------- queue

/** `worker` is the last one that had the job, `cuts` how often a kill interrupted it. */
type Job = { id: number; deliveries: number; worker: number; cuts: number };
type Worker = { job: Job | null; left: number; down: number; kills: number };
const SERVICE = 1.1;
// Long enough to follow one job from the dead worker back to the line and on to the next worker.
const RESTART = 3.6;
const RECLAIM = 2.2;
/** After the first time a visitor knows the way, so later trips are shorter. */
const RECLAIM_AGAIN = 1.3;

/** At-least-once queue in miniature: a killed worker's job is handed out again until the delivery limit. */
export class Queue {
  limit = 10;
  accepted = 0;
  waiting: Job[] = [];
  orphans: { job: Job; left: number; wait: number }[] = [];
  done: Job[] = [];
  failed: Job[] = [];
  workers: Worker[] = Array.from({ length: 3 }, () => ({ job: null, left: 0, down: 0, kills: 0 }));
  /** The last kill that interrupted a job. */
  cut: { worker: number; job: Job } | null = null;

  add(count: number) {
    for (let i = 0; i < count; i += 1) this.waiting.push({ id: (this.accepted += 1), deliveries: 0, worker: -1, cuts: 0 });
  }

  kill(index: number) {
    const w = this.workers[index];
    if (!w || w.down > 0) return false;
    if (w.job) {
      w.job.cuts += 1;
      const wait = w.job.cuts > 1 ? RECLAIM_AGAIN : RECLAIM;
      this.orphans.push({ job: w.job, left: wait, wait });
      this.cut = { worker: index, job: w.job };
    }
    w.job = null;
    w.down = RESTART;
    w.kills += 1;
    return true;
  }

  where(job: Job) {
    if (this.done.includes(job)) return "done";
    if (this.failed.includes(job)) return "failed";
    if (this.waiting.includes(job)) return "waiting";
    return this.workers.some((w) => w.job === job) ? "running" : "returning";
  }

  get running() {
    return this.workers.filter((w) => w.job).length;
  }
  /** Counted, not assumed: accepted jobs that are in no list. */
  get lost() {
    return this.accepted - this.waiting.length - this.orphans.length - this.running - this.done.length - this.failed.length;
  }

  step(seconds: number) {
    for (const o of this.orphans) o.left -= seconds;
    for (const o of this.orphans.filter((x) => x.left <= 0)) {
      if (o.job.deliveries >= this.limit) this.failed.push(o.job);
      else this.waiting.unshift(o.job);
    }
    this.orphans = this.orphans.filter((o) => o.left > 0);
    for (const [index, w] of this.workers.entries()) {
      if (w.down > 0) {
        w.down = Math.max(0, w.down - seconds);
        continue;
      }
      if (w.job && (w.left -= seconds) <= 0) {
        this.done.push(w.job);
        w.job = null;
      }
      if (!w.job && this.waiting.length) {
        w.job = this.waiting.shift()!;
        w.job.deliveries += 1;
        w.job.worker = index;
        w.left = SERVICE * (0.8 + ((w.job.id * 37) % 10) / 20);
      }
    }
    return this.waiting.length + this.orphans.length + this.running > 0 || this.workers.some((w) => w.down > 0);
  }
}

const WORKER_X = [3, 23, 43];
const DIGITS = [["#", "#", "#", "#", "#"], ["##", ".#", "##", "#.", "##"], ["##", ".#", "##", ".#", "##"]];
const ROW = 19;
export const BATCH = 9;
export const CUTS = 3;

export class QueueScene implements Scene {
  queue = new Queue();
  /** Jobs that the last press had to add because there was nothing to interrupt. The text says so. */
  added = 0;
  /** The job that `cutThrice` keeps interrupting. */
  private target: Job | null = null;

  constructor() {
    this.restart();
  }
  restart() {
    const { limit } = this.queue;
    this.queue = new Queue();
    this.queue.limit = limit;
    this.queue.add(12);
    this.target = null;
    this.added = 0;
  }
  step(seconds: number) {
    const moving = this.queue.step(seconds);
    const n = this.queue.workers.findIndex((w) => w.job && w.job === this.target && w.left < SERVICE * 0.6);
    if (n >= 0) {
      this.queue.kill(n);
      if (this.target!.cuts >= CUTS) this.target = null;
    }
    return moving;
  }
  more() {
    this.queue.add(BATCH);
  }
  /** Adds work when there is nothing to interrupt. */
  private fill(nothing: boolean) {
    this.added = nothing ? BATCH : 0;
    this.queue.add(this.added);
    this.queue.step(0);
  }
  /** Stops worker `n`. */
  kill(n: number) {
    const w = this.queue.workers[n]!;
    if (w.down > 0) return false;
    this.fill(!w.job && !this.queue.waiting.length);
    return this.queue.kill(n);
  }
  /** Interrupts one job again and again, whoever has it: what the delivery limit cannot tell from a poisoned job. */
  cutThrice() {
    const whole = () => [...this.queue.workers.flatMap((w) => w.job ?? []), ...this.queue.waiting].find((job) => !job.cuts);
    this.fill(!whole());
    this.target = whole()!;
  }
  /** Where the story of the interrupted job is, or "" when there is none to follow. */
  get chapter() {
    const { cut } = this.queue;
    const at = cut ? this.queue.where(cut.job) : "done";
    if (at === "done" || at === "failed") return this.target ? "start" : "";
    return `${at} ${cut!.job.cuts}`;
  }
  /** The worker drawn at this disc, or -1. */
  hit(x: number, y: number) {
    return y >= 13 && y <= 26 ? WORKER_X.findIndex((wx) => x >= wx && x < wx + 14) : -1;
  }
  draw(f: Frame) {
    const q = this.queue;
    // A job that a kill interrupted keeps two colors and a line below it to the end, so it can still be found when everything is done.
    const chip = (x: number, y: number, size: number, job: Job, face: Face) => {
      f.rect(x, y, size, size, face);
      if (!job.cuts) return;
      f.rect(x, y, size / 2, size / 2, ALERT);
      f.rect(x + size / 2, y + size / 2, size / 2, size / 2, ALERT);
      f.rect(x, y + size, size, 1, ALERT);
    };
    q.waiting.slice(0, ROW * 2).forEach((job, i) => chip(2 + (i % ROW) * 3, 2 + Math.floor(i / ROW) * 3, 2, job, PAPER));
    q.workers.forEach((w, i) => {
      const x = WORKER_X[i]!;
      f.box(x, 13, 14, 14, w.down > 0 ? ALERT : ON);
      f.art(x + 13 - DIGITS[i]![0]!.length - 1, 15, DIGITS[i]!, PAPER);
      // A mark per kill stays on the worker after it is back.
      for (let k = 0; k < Math.min(3, w.kills); k += 1) f.rect(x + 2 + k * 3, 15, 2, 1, ALERT);
      if (w.down > 0) {
        f.art(x + 4, 17, ["#....#", ".#..#.", "..##..", "..##..", ".#..#.", "#....#"], ALERT);
        f.rect(x + 2, 24, Math.max(1, Math.round(10 * (1 - w.down / RESTART))), 1, ALERT);
      } else if (w.job) {
        chip(x + 5, 17, 4, w.job, PAPER);
        f.rect(x + 2, 24, Math.max(1, Math.round(10 * (1 - w.left / (SERVICE * 1.3)))), 1, ON);
      }
    });
    // Two rows of finished jobs. When they are full the older row makes room.
    const from = Math.max(0, Math.ceil(q.done.length / ROW) - 2) * ROW;
    q.done.slice(from).forEach((job, i) => chip(2 + (i % ROW) * 3, 30 + Math.floor(i / ROW) * 3, 2, job, ON));
    q.failed.slice(-ROW).forEach((_, i) => f.rect(56 - i * 3, 37, 2, 2, ALERT));
    // The interrupted job leaves its worker and travels, with a trail: back to the head of the line, or to the failed ones.
    for (const { job, left, wait } of q.orphans) {
      const x = WORKER_X[job.worker]! + 5;
      const spent = job.deliveries >= q.limit;
      const [lane, end] = spent ? [27, 54] : [8, 1];
      const t = 1 - left / wait;
      const out = Math.min(1, t / 0.2);
      const along = Math.min(1, Math.max(0, (t - 0.35) / 0.55));
      const [cx, cy] = [Math.round(x + (end - x) * along), Math.round(17 + (lane - 17) * out)];
      for (let at = x; along > 0 && (spent ? at < cx : at > cx + 3); at += spent ? 2 : -2) f.set(at, lane + 1, ALERT);
      f.rect(cx, cy, 4, spent ? 2 : 4, ALERT);
    }
  }
}

// ---------------------------------------------------------------- 2,400 sessions

export const FAILURES = 15;

export class SessionsScene implements Scene {
  fixed = false;
  clock = 0;
  bad = new Set<number>();
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.run(false);
  }
  run(fixed: boolean) {
    this.fixed = fixed;
    this.clock = 0;
    this.bad.clear();
    // The count is the measured one; only the positions are drawn at random.
    while (!fixed && this.bad.size < FAILURES) this.bad.add(Math.floor(this.random() * COUNT));
  }
  get finished() {
    return Math.min(COUNT, Math.floor(this.clock * COUNT));
  }
  get failures() {
    return [...this.bad].filter((i) => i < this.finished).length;
  }
  step(seconds: number) {
    this.clock = Math.min(1, this.clock + seconds / 2.4);
    return this.clock < 1;
  }
  draw(f: Frame) {
    const n = this.finished;
    for (let i = 0; i < n; i += 1) f.data[i] = this.bad.has(i) ? ALERT : ON;
  }
}
