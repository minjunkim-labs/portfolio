// Ties the board to the page: where it sits, which scene it shows, and when it needs a new picture.
// Scrolling drives the board directly, so a visitor can stop, reverse or skip every move.
import { ALERT, COLS, COUNT, Frame, OFF, ON, PAPER, ROWS, type Face } from "./frame.ts";
import { Renderer, type Layout, type Pose } from "./renderer.ts";
import { heroScenes, mailScene, nameScene, openMailScene, type Scene } from "./scenes.ts";

const GRID: Layout = { cols: COLS, rows: ROWS };
const TALL: Layout = { cols: 40, rows: 60 };
/** The words of the menu end about here, in pixels from the top (Base.astro). */
const MENU = 58;
/** A scene starts to come up when its top is this far down the window, and is complete this much further. In window heights. */
const COMING = 0.74;
const TAKES = 0.44;
/** When each picture of the first screen comes, in milliseconds. It ends on the name, within five seconds. */
const SHOW = [[0, 0], [1500, 1], [2700, 2], [3900, 0]] as const;
const SHOW_END = 4600;
/** How long one picture takes to sweep over the board. */
const SHOW_SWEEP = 420;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type StageParts = {
  canvas: HTMLCanvasElement;
  /** The tall first section, the part of it the board covers, and the words on it. */
  hero: HTMLElement;
  face: HTMLElement;
  heroText: HTMLElement[];
  slot: HTMLElement;
  /** The introduction first, then one block per scene, in page order. */
  blocks: HTMLElement[];
  mail: HTMLElement;
  scenes: Scene[];
  onScene(index: number): void;
  /** After every step of the scene on show. `done` when it has come to rest. */
  onStep(index: number, done: boolean): void;
  onCell(index: number, x: number, y: number): void;
};

/** When, 0..1 across a scene change, each disc turns. Every change sweeps in its own direction. */
function sweeps(count: number) {
  return Array.from({ length: count }, (_, n) =>
    Float32Array.from({ length: COUNT }, (_, i) => {
      const [x, y] = [(i % COLS) / (COLS - 1), Math.floor(i / COLS) / (ROWS - 1)];
      const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const way = [x * 0.6 + y * 0.4, Math.hypot(x - 0.5, y - 0.5) * 1.41, 1 - y, x * 0.6 + (1 - y) * 0.4, Math.abs(x - 0.5) * 2][n % 5]!;
      return 0.06 + clamp(way + noise * 0.07) * 0.84;
    }),
  );
}

export function mountStage(parts: StageParts) {
  const renderer = Renderer.create(parts.canvas);
  if (!renderer) return null;
  const { canvas, hero, slot, blocks, mail, scenes } = parts;

  const name = new Frame();
  nameScene.draw(name);
  const drawn = ({ cols, rows }: Layout) =>
    heroScenes.map((scene) => {
      const f = new Frame(cols, rows);
      scene.draw(f);
      return f;
    });
  const heroes = { wide: drawn(GRID), tall: drawn(TALL) };
  const mailFrame = new Frame();
  mailScene.draw(mailFrame);
  const frames = scenes.map(() => new Frame());
  const order = sweeps(blocks.length);

  const paint = new Uint8Array(COUNT);
  const poke = new Float64Array(COUNT);
  const from = new Uint8Array(COUNT);
  const to = new Uint8Array(COUNT);
  const turn = new Float32Array(COUNT).fill(1);
  const { state } = renderer;

  const sharp = Math.min(devicePixelRatio || 1, 2);
  let [width, height, ratio] = [0, 0, sharp];
  let heroLayout = GRID;
  let active = -1;
  /** The disc the keyboard is on while it draws, or -1. */
  let cursor = -1;
  let moving = false;
  let queued = 0;
  let last = 0;
  let slow = 0;
  /** Frames in a row that were quick enough for more pixels, and whether that was tried before. */
  let quick = 0;
  let retried = false;
  /** The show of the first screen: when it began, and whether a scroll ended it. */
  let began = 0;
  let ended = false;
  /** How far the first screen scrolls before it is pinned, when it is taller than the window. */
  let over = 0;
  let stopped = false;
  let pose: Pose | null = null;
  const light = { x: -0.4, y: -0.7, tx: -0.4, ty: -0.7 };

  const colors = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => css.getPropertyValue(n);
    renderer.setColors({ panel: v("--board"), off: v("--disc-off"), on: v("--brand"), alert: v("--disc-alert"), paper: v("--disc-paper"), edge: v("--board-edge") });
  };

  const measure = () => {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    heroLayout = getComputedStyle(parts.face.querySelector(".tall")!).display === "none" ? GRID : TALL;
    over = Math.max(0, -Number.parseFloat(getComputedStyle(parts.face.parentElement!).top) || 0);
    renderer.resize(width, height, ratio);
  };

  const wake = () => {
    if (!queued && !stopped) queued = requestAnimationFrame(tick);
  };

  /** Where the board is, and how far the page is into each scene change. */
  function place() {
    const heroBox = hero.getBoundingClientRect();
    const slotBox = slot.getBoundingClientRect();
    const mailBox = mail.getBoundingClientRect();
    const gone = Math.max(0, -heroBox.top - over);
    const recede = clamp((gone - height * 0.12) / (heroBox.height - over - height * 0.12));
    for (const text of parts.heroText) {
      text.style.opacity = String(1 - clamp(gone / (height * 0.2)));
      text.style.pointerEvents = gone > height * 0.2 ? "none" : "";
    }
    const base = { from: heroLayout, to: GRID, lightX: light.x, lightY: light.y };
    if (heroBox.bottom > 0) {
      const t = smooth(recede);
      const face = parts.face.clientHeight;
      const cover = Math.max(width / heroLayout.cols, face / heroLayout.rows) * 1.02;
      // A board that is higher than its place loses its top. The tall picture begins at row 8 and stays below the menu.
      const drop = heroLayout === TALL ? Math.max(0, MENU + (TALL.rows / 2 - 8) * cover - face / 2) : 0;
      const sway = heroLayout === TALL ? smooth(t) : 1;
      const pinned = Number.parseFloat(getComputedStyle(slot).top) || 0;
      const end = { x: slotBox.left + slotBox.width / 2, y: Math.max(pinned, 0) + slotBox.height / 2, cell: slotBox.width / (COLS + 1.4) };
      const swing = Math.sin(t * Math.PI);
      return {
        ...base,
        zone: "hero" as const,
        t,
        x: mix(width / 2, end.x, t),
        y: mix(face / 2 + drop - Math.min(-heroBox.top, over), end.y, t),
        cell: cover * (end.cell / cover) ** t,
        morph: heroLayout === GRID ? 1 : smooth(clamp((t - 0.1) / 0.8)),
        tiltX: swing * 0.42 + light.y * 0.05 * sway,
        tiltY: -swing * 0.5 + light.x * 0.06 * sway,
      };
    }
    const box = slotBox.bottom > -40 && slotBox.top < height + 40 ? slotBox : mailBox;
    if (box.bottom < -60 || box.top > height + 60) return null;
    return {
      ...base,
      t: 1,
      zone: box === slotBox ? ("stage" as const) : ("mail" as const),
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      cell: box.width / (COLS + 1.4),
      morph: 1,
      tiltX: light.y * 0.035,
      tiltY: light.x * 0.05,
    };
  }

  function tick(now: number) {
    queued = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    const continuous = last !== 0;
    last = now;

    // Before the drawing, because a canvas that changes size is empty. A device that cannot keep up gets fewer pixels before it gets a slower page.
    if (continuous) slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.75) {
      ratio = ratio > 1 ? 1 : 0.75;
      slow = 0;
      measure();
    }
    // A short jam, such as the page still loading, must not blur the board for good. One retry only, or it would swing.
    quick = continuous && dt < 0.02 ? quick + 1 : 0;
    if (quick > 180 && ratio < sharp && !retried) {
      retried = true;
      ratio = sharp;
      measure();
    }
    light.x += (light.tx - light.x) * Math.min(1, dt * 7);
    light.y += (light.ty - light.y) * Math.min(1, dt * 7);
    const at = place();
    pose = at;
    let busy = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.01;
    if (!at) {
      renderer!.clear();
      last = 0;
      return;
    }

    // Scene changes: `change` counts finished ones, its fraction is the one under way.
    let index = 0;
    let part = 1;
    if (at.zone !== "mail") {
      blocks.forEach((block, i) => {
        if (i === 0) return;
        const p = clamp((height * COMING - block.getBoundingClientRect().top) / (height * TAKES));
        if (p > 0) [index, part] = [i, p];
      });
      const swing = Math.sin(part * Math.PI) * (index > 0 ? 1 : 0);
      at.tiltY += swing * 0.34 * (index % 2 ? 1 : -1);
      at.tiltX += swing * 0.16;
      const showing = index > 0 && part > 0.55 ? index - 1 : index - 2;
      if (showing !== active) {
        active = showing;
        if (active >= 0) {
          parts.onScene(active);
          moving = true;
        }
      }
    }
    if (active < 0) moving = false;
    if (moving) {
      moving = scenes[active]!.step(dt);
      parts.onStep(active, !moving);
    }
    for (const i of [index - 2, index - 1]) if (i >= 0) scenes[i]!.draw(frames[i]!.clear());

    const before = at.zone === "mail" ? mailFrame : index < 2 ? name : frames[index - 2]!;
    const after = at.zone === "mail" ? mailFrame : index < 1 ? name : frames[index - 1]!;
    // The first screen. Once the board leaves, its small name grows into the centred one.
    const first = at.zone === "hero" && index === 0;
    if (first && !began) began = now;
    if (scrollY > 4) ended = true;
    const played = ended ? Infinity : now - began;
    if (first && played < SHOW_END) busy = true;
    const tall = heroLayout === TALL;
    const pictures = tall ? heroes.tall : heroes.wide;
    const opening = (i: number) => {
      const wait = order[0]![i]!;
      if (tall ? at.morph >= 0.5 : at.t > 0.25 + wait * 0.4) return name.data[i];
      let shown = 0;
      for (const [from, picture] of SHOW) if (played > from + wait * SHOW_SWEEP) shown = picture;
      return pictures[shown]!.data[i];
    };
    const sweep = order[index]!;
    for (let i = 0; i < COUNT; i += 1) {
      let face = (first ? opening(i) : (part > sweep[i]! ? after : before).data[i]) as Face;
      if (at.zone === "mail" && paint[i]) face = PAPER;
      if (at.zone === "mail" && i === cursor) face = ALERT;
      if (poke[i]! > now) {
        face = face === OFF ? ON : OFF;
        busy = true;
      }
      if (turn[i]! >= 1 && to[i] !== face) {
        from[i] = to[i]!;
        to[i] = face;
        turn[i] = 0;
      }
      if (turn[i]! < 1) {
        turn[i] = Math.min(1, turn[i]! + dt * (4.2 + (i % 7) * 0.35));
        busy = true;
      }
      const near = index > 0 && part < 1 ? (part - sweep[i]!) / 0.09 : 9;
      state[i * 4] = smooth(turn[i]!);
      state[i * 4 + 1] = from[i]!;
      state[i * 4 + 2] = to[i]!;
      state[i * 4 + 3] = Math.exp(-near * near) * 5 + Math.sin(turn[i]! * Math.PI) * 0.35;
    }
    renderer!.draw(at, width, height);
    if (busy || moving) wake();
    else last = 0;
  }

  /** The disc under a point of the page. */
  const cellAt = (clientX: number, clientY: number) => {
    if (!pose) return null;
    const grid = pose.morph > 0.5 ? pose.to : pose.from;
    const x = Math.floor((clientX - pose.x) / pose.cell + grid.cols / 2);
    const y = Math.floor((clientY - pose.y) / pose.cell + grid.rows / 2);
    return x >= 0 && y >= 0 && x < grid.cols && y < grid.rows ? { x, y, grid } : null;
  };

  addEventListener("pointermove", (e) => {
    light.tx = (e.clientX / width) * 2 - 1;
    light.ty = (e.clientY / height) * 2 - 1;
    if (scrollY < height * 0.4) {
      const c = cellAt(e.clientX, e.clientY);
      if (c) {
        const until = performance.now() + 700;
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            const [x, y] = [c.x + dx, c.y + dy];
            if (dx * dx + dy * dy <= 5 && x >= 0 && y >= 0 && x < c.grid.cols && y < c.grid.rows) poke[y * c.grid.cols + x] = until + (dx + dy) * 30;
          }
        }
      }
    }
    if (pose) wake();
  }, { passive: true });

  slot.addEventListener("click", (e) => {
    const c = cellAt(e.clientX, e.clientY);
    if (c && active >= 0) parts.onCell(active, c.x, c.y);
  });

  // The words fade out but stay reachable. Moving the focus to them brings the first screen back.
  for (const text of parts.heroText) text.addEventListener("focusin", () => !stopped && scrollY > over + height * 0.1 && scrollTo(0, over));

  // Drawing on the last board. A mouse draws at once. A finger draws only after the visitor asks, so it still scrolls the page.
  let drawing = false;
  let brush: 0 | 1 | null = null;
  const dab = (e: PointerEvent) => {
    const c = cellAt(e.clientX, e.clientY);
    if (!c || brush === null) return;
    paint[c.y * COLS + c.x] = brush;
    wake();
  };
  mail.addEventListener("pointerdown", (e) => {
    const c = cellAt(e.clientX, e.clientY);
    if (!c || (e.pointerType === "touch" && !drawing)) return;
    brush = paint[c.y * COLS + c.x] ? 0 : 1;
    mail.setPointerCapture(e.pointerId);
    dab(e);
  });
  mail.addEventListener("pointermove", dab);
  for (const type of ["pointerup", "pointercancel"] as const) mail.addEventListener(type, () => (brush = null));

  mail.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
    if (step === undefined && e.key !== " ") return;
    e.preventDefault();
    if (cursor < 0) cursor = COUNT / 2 + COLS / 2;
    else if (step === undefined) paint[cursor] = paint[cursor] ? 0 : 1;
    else if (Math.abs(step) === 1 ? Math.floor((cursor + step) / COLS) === Math.floor(cursor / COLS) : cursor + step >= 0 && cursor + step < COUNT) cursor += step;
    wake();
  });
  mail.addEventListener("focus", () => {
    if (!mail.matches(":focus-visible")) return;
    cursor = COUNT / 2 + COLS / 2;
    wake();
  });
  mail.addEventListener("blur", () => {
    cursor = -1;
    wake();
  });

  const resize = () => {
    measure();
    wake();
  };
  addEventListener("resize", resize);
  addEventListener("scroll", wake, { passive: true });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    colors();
    wake();
  });

  colors();
  measure();
  // The first picture turns up disc by disc from an empty board.
  wake();

  return {
    /** A control changed the scene: let its clock run again. */
    play() {
      moving = true;
      wake();
    },
    /** For good: the page shows still pictures from here on. */
    stop() {
      stopped = true;
      cancelAnimationFrame(queued);
      renderer!.clear();
      for (const text of parts.heroText) text.removeAttribute("style");
    },
    openMail() {
      openMailScene.draw(mailFrame.clear());
      wake();
    },
    touchDraws(on: boolean) {
      drawing = on;
    },
    erase() {
      paint.fill(0);
      wake();
    },
    /** The last board as braille, two by four discs a letter, so it can be pasted into a mail. */
    picture() {
      const lines: string[] = [];
      for (let y = 0; y < ROWS; y += 4) {
        let line = "";
        for (let x = 0; x < COLS; x += 2) {
          let code = 0;
          [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]].forEach(([dx, dy], b) => {
            const i = (y + dy!) * COLS + x + dx!;
            if (paint[i] || mailFrame.data[i] !== OFF) code |= 1 << b;
          });
          line += String.fromCharCode(0x2800 + code);
        }
        lines.push(line);
      }
      return lines.join("\n");
    },
  };
}
export type Stage = NonNullable<ReturnType<typeof mountStage>>;
