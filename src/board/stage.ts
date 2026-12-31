// Ties the board to the page: where it sits, which scene it shows, and when it needs a new picture.
// Scrolling drives the board directly, so a visitor can stop, reverse or skip every move.
import { drawEnding, endingLabel, endingView, heart, inField } from "./ending.ts";
import { COLS, COUNT, Frame, OFF, ON, PAPER, ROWS, type Face } from "./frame.ts";
import { blank, stroke, type Bits } from "./pad.ts";
import { MOST, Renderer, Small, type Layout, type Pose } from "./renderer.ts";
import type { Scene } from "./scenes.ts";
import { drawYears, heroScenes, heroView, yearsView } from "./story.ts";
import { flights, places } from "./swarm.ts";
import { wireTouch, type Grip } from "./touch.ts";
import { Waves } from "./waves.ts";
import { MONTHS } from "../data/career.ts";

const GRID: Layout = { cols: COLS, rows: ROWS };
const TALL: Layout = { cols: 40, rows: 60 };
/** The words of the menu end about here, in pixels from the top (Base.astro). */
const MENU = 58;
/** A scene starts to come up when its top is this far down the window, and is complete this much further. In window heights.
    Below a pinned board it is complete sooner, where a jump to it stops. */
const COMING = 0.74;
const TAKES = 0.44;
/** How much sooner a change is over where the board is pinned above the words, in window heights. */
const EARLY = 0.15;
/** A press on a case that is not on the board brings it up. It stays until the scroll has come to it, or gone this far, in window heights. */
const HOLD = 0.25;
/** When each picture of the first screen comes, in milliseconds. It ends on the name, within five seconds. */
const SHOW = [[0, 0], [1000, 1], [1850, 2], [2700, 3], [3550, 4], [4400, 0]] as const;
const SHOW_END = 4950;
/** A picture of the first screen comes with a ring that runs out over the board, in discs per second. */
const RUNS = 50;
/** How much of a wave shows where the words of the first screen lie. The discs there lean, but do not light up. */
const UNDER = 0.3;
/** Between these two points on the way of the board to its place the name is in the air. */
const OFF_AT = 0.04;
const LANDS_AT = 0.94;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export type StageParts = {
  canvas: HTMLCanvasElement;
  /** The tall first section, the part of it the board covers, and the words on it. */
  hero: HTMLElement;
  face: HTMLElement;
  heroText: HTMLElement[];
  /** The button that says that the first board can be pressed. */
  poke: HTMLElement;
  slot: HTMLElement;
  /** The introduction first, then one block per scene, in page order. */
  blocks: HTMLElement[];
  /** The pinned section where scrolling moves through the months. */
  years: HTMLElement;
  /** The last section. The board fills it, and the visitor can write on it. */
  mail: HTMLElement;
  /** The place for both names on it. */
  names: HTMLElement;
  /** The words on the last section. */
  mailText: HTMLElement[];
  scenes: Scene[];
  /** The months where the texts of the years change, the first one 0. */
  stops: number[];
  /** Another scene is on the board, or -1: none of them. */
  onScene(index: number): void;
  /** After every step of the scene on show. `done` when it has come to rest. */
  onStep(index: number, done: boolean): void;
  onCell(index: number, x: number, y: number): void;
  /** What a hand can take on the scene. */
  grip(index: number): Grip | undefined;
  /** The month the visitor has scrolled to, 0.. */
  onMonth(month: number): void;
  /** The visitor wrote on the last board and let go. */
  onWrite(name: Bits): void;
  /** Another picture is on the first screen, 0 for the name. `pressed` when the visitor asked for it. */
  onPicture(picture: number, pressed: boolean): void;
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
  const { canvas, hero, slot, blocks, years, mail, scenes } = parts;

  const drawn = ({ cols, rows }: Layout) =>
    heroScenes.map((scene) => {
      const f = new Frame(cols, rows);
      scene.draw(f);
      return f;
    });
  const heroes = { wide: drawn(GRID), tall: drawn(TALL) };
  const frames = scenes.map(() => new Frame());
  const yearsFrame = new Frame();
  // One more than the scenes: the years come after the last one.
  const order = sweeps(blocks.length + 1);

  const poke = new Float64Array(COUNT);
  const from = new Uint8Array(MOST);
  const to = new Uint8Array(MOST);
  const turn = new Float32Array(MOST).fill(1);
  /** The last board: how large its discs are, where the names lie, and its picture. */
  let ending = endingView(1200, 800, { left: 640, top: 200, width: 480, height: 360 }, MOST);
  let closingFrame = new Frame(ending.layout.cols, ending.layout.rows);
  /** The name of the visitor. */
  let guest: Bits | null = null;
  /** It was drawn by hand here, so another stroke adds to it. */
  let byHand = false;
  /** A finger has pressed the field once. Before that it scrolls the page. */
  let armed = false;
  let zone = "";
  let writing = false;
  const finger = matchMedia("(pointer: coarse)").matches;
  const { state } = renderer;

  const sharp = Math.min(devicePixelRatio || 1, 2);
  let [width, height, ratio] = [0, 0, sharp];
  let heroLayout = GRID;
  /** Whether the months need more width than the window has. The words then stand below them (#years in index.astro). */
  const narrow = matchMedia("(max-aspect-ratio: 7/5)");
  /** How far down the window a jump to a case stops, in pixels: below the pinned board, or 0 where the board is beside the words. */
  let jumpTop = 0;
  /** The case that a press brought up, or -1, and where the page was then. */
  let held = -1;
  let heldAt = 0;
  /** How far the board leans in a scene change, -1..1. */
  let lean = 0;
  /** The picture of the first screen that the visitor points at, or 0. */
  let peek = 0;
  /** The picture that the first screen shows, and below the one that a press brought, over which one, and from where its ring runs. */
  let picture = -1;
  /** The last press that was told. */
  let told: typeof tap = null;
  let tap: { x: number; y: number; at: number; from: number; to: number } | null = null;
  const waves = new Waves();
  const small = new Small();
  /** How many pictures of the show have sent their ring. */
  let rung = 0;
  /** The discs of the name on their way to the phone, and the picture that they were sent to. */
  let swarm: { to: Uint8Array; layout: Layout; at: ReturnType<typeof flights> } | null = null;
  let active = -1;
  /** How clearly the words on the board show, 0..1. Only a finished picture has them. */
  let words = 0;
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
  let month = -1;
  /** How far the first screen scrolls before it is pinned, when it is taller than the window. */
  let over = 0;
  let stopped = false;
  let pose: ReturnType<typeof place> = null;
  const light = { x: -0.4, y: -0.7, tx: -0.4, ty: -0.7 };

  const colors = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => css.getPropertyValue(n);
    renderer.setColors({ panel: v("--board"), off: v("--disc-off"), on: v("--brand"), alert: v("--disc-alert"), paper: v("--disc-paper"), edge: v("--board-edge"), ink: v("--on-board").trim(), font: v("--font-body") });
  };

  const measure = () => {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const layout = getComputedStyle(parts.face.querySelector(".tall")!).display === "none" ? GRID : TALL;
    heroLayout = layout;
    // On a tall board the button lies in the rows that the name leaves free. Beside the words it has its own place (index.astro).
    const face = parts.face.clientHeight;
    const { cover, drop } = tallView(face);
    parts.poke.style.top = layout === TALL ? `${face / 2 + drop + (26.5 - TALL.rows / 2) * cover}px` : "";
    over = Math.max(0, -Number.parseFloat(getComputedStyle(parts.face.parentElement!).top) || 0);
    jumpTop = Number.parseFloat(getComputedStyle(blocks[1]!).scrollMarginTop) || 0;
    const [section, place] = [mail.getBoundingClientRect(), parts.names.getBoundingClientRect()];
    ending = endingView(width, section.height, { left: place.left, top: place.top - section.top, width: place.width, height: place.height }, MOST);
    redrawEnding();
    renderer.resize(width, height, ratio);
  };
  function redrawEnding() {
    closingFrame = new Frame(ending.layout.cols, ending.layout.rows);
    drawEnding(closingFrame, ending.place, guest);
  }

  const wake = () => {
    if (!queued && !stopped) queued = requestAnimationFrame(tick);
  };

  /** The tall board of the first screen: how large its discs are, and how far it moves down. It loses its top where it is higher than its place, and its picture begins at row 8 and stays below the menu. */
  const tallView = (face: number) => {
    const cover = Math.max(width / TALL.cols, face / TALL.rows) * 1.02;
    return { cover, drop: Math.max(0, MENU + (TALL.rows / 2 - 8) * cover - face / 2) };
  };

  /** Where the board is, and how far the page is into each scene change. */
  function place() {
    const heroBox = hero.getBoundingClientRect();
    const slotBox = slot.getBoundingClientRect();
    const mailBox = mail.getBoundingClientRect();
    const gone = Math.max(0, -heroBox.top - over);
    // The board is in its place well before the first screen has gone, so that the next words come in beside it at once.
    const recede = clamp((gone - height * 0.05) / (height * 0.8));
    for (const text of parts.heroText) {
      // They stay until the next heading comes in, so that the visitor always has something to read.
      text.style.opacity = String(1 - clamp((gone - height * 0.06) / (height * 0.22)));
      text.style.pointerEvents = gone > height * 0.18 ? "none" : "";
    }
    const base = { from: heroLayout, to: GRID, lightX: light.x, lightY: light.y };
    if (heroBox.bottom > 0) {
      const t = smooth(recede);
      const face = parts.face.clientHeight;
      const tall = heroLayout === TALL;
      const wide = heroView(width, face);
      const { cover, drop } = tall ? tallView(face) : { cover: wide.cell, drop: 0 };
      const sway = tall ? smooth(t) : 1;
      const pinned = Number.parseFloat(getComputedStyle(slot).top) || 0;
      const end = { x: slotBox.left + slotBox.width / 2, y: Math.max(pinned, 0) + slotBox.height / 2, cell: slotBox.width / (COLS + 1.4) };
      const swing = Math.sin(t * Math.PI);
      return {
        ...base,
        zone: "hero" as const,
        t,
        x: mix(width / 2, end.x, t),
        y: mix((tall ? face / 2 + drop : wide.y) - Math.min(-heroBox.top, over), end.y, t),
        cell: cover * (end.cell / cover) ** t,
        morph: tall ? smooth(clamp((t - 0.1) / 0.8)) : 1,
        // While the board leaves, the panel draws in and takes the blank rows with it.
        more: tall ? undefined : { rows: Math.floor(wide.rows * (1 - t)), alpha: 1, panel: wide.rows * (1 - t) },
        tiltX: swing * 0.42 + light.y * 0.05 * sway,
        tiltY: -swing * 0.5 + light.x * 0.06 * sway,
      };
    }
    const flat = { ...base, from: GRID, morph: 1, t: 1 };
    const yearsBox = years.getBoundingClientRect();
    if (yearsBox.top < height && yearsBox.bottom > 0) {
      // From its place beside the words the board grows until it fills the window.
      // It waits until the words of the last case have nearly left, so that it does not lie on them.
      // It fills the window a little before the section does. A jump stops there, sometimes half a pixel short, and the last discs would stay in the air.
      const t = smooth(clamp((height * 0.46 - yearsBox.top) / (height * 0.44)));
      // Every text gets the same way to scroll, however many months it stands for. The last month stays for a while.
      const { stops } = parts;
      const share = clamp(-yearsBox.top / (yearsBox.height - height)) * stops.length;
      const text = Math.min(stops.length - 1, Math.floor(share));
      const at = mix(stops[text]!, stops[text + 1] ?? MONTHS - 1, Math.min(1, share - text));
      const { cell, middle } = yearsView(width, height, narrow.matches, at);
      const small = slotBox.width / (COLS + 1.4);
      const swing = Math.sin(t * Math.PI);
      return {
        ...flat,
        zone: "years" as const,
        t,
        month: at,
        left: middle - width / cell / 2,
        x: mix(slotBox.left + slotBox.width / 2, width / 2 - (middle - COLS / 2) * cell, t),
        y: mix(slotBox.top + slotBox.height / 2, (ROWS / 2) * cell + Math.min(0, yearsBox.bottom - height), t),
        cell: small * (cell / small) ** t,
        // The section has the color of the board, so its edge would only be a line behind the words.
        rim: 1 - t,
        more: { rows: Math.max(0, Math.floor(height / cell + 1e-6) - ROWS), alpha: clamp(t * 4 - 3) },
        tiltX: swing * 0.3 + light.y * 0.03,
        tiltY: swing * 0.45 + light.x * 0.04,
      };
    }
    if (slotBox.bottom > -40 && slotBox.top < height + 40) {
      return {
        ...flat,
        zone: "stage" as const,
        x: slotBox.left + slotBox.width / 2,
        y: slotBox.top + slotBox.height / 2,
        cell: slotBox.width / (COLS + 1.4),
        tiltX: light.y * 0.035,
        tiltY: light.x * 0.05,
      };
    }
    if (mailBox.top > height || mailBox.bottom < 0) return null;
    return {
      ...flat,
      zone: "mail" as const,
      rim: 0,
      from: ending.layout,
      to: ending.layout,
      t: clamp((height - mailBox.top) / Math.min(height, mailBox.height)),
      x: width / 2,
      y: mailBox.top + (ending.layout.rows * ending.cell) / 2,
      cell: ending.cell,
      tiltX: light.y * 0.02,
      tiltY: light.x * 0.025,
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
    const inYears = at.zone === "years";
    if (inYears) {
      [index, part] = [blocks.length, at.t];
      drawYears(yearsFrame.clear(), at.month, { left: at.left, small: narrow.matches });
      const now = Math.floor(at.month);
      if (now !== month) parts.onMonth((month = now));
    }
    if (at.zone !== "mail") {
      if (!inYears) blocks.forEach((block, i) => {
        if (i === 0) return;
        // Complete at the latest where a jump to the case, or to the whole section, stops, or two pictures would stand mixed.
        const { top } = block.getBoundingClientRect();
        const section = i === 1 ? top - blocks[0]!.closest("section")!.getBoundingClientRect().top : 0;
        // Below a pinned board the next case is in full view well before its heading gets that far, so the change is over sooner.
        const early = jumpTop && i > 1 ? height * EARLY : 0;
        const ends = Math.max(height * (COMING - TAKES), jumpTop + 8 + early, section + 8);
        const comes = Math.max(height * COMING, ends + height * (i === 1 ? 0.15 : 0.3));
        const p = clamp((comes - top) / (comes - ends));
        if (p > 0) [index, part] = [i, p];
      });
      // The scroll takes over again only between two changes, or the board would turn back to a mixed picture.
      if (held >= 0) {
        const box = blocks[held + 1]!.getBoundingClientRect();
        const arrived = part === 1 && (index === held + 1 || Math.abs(scrollY - heldAt) > height * HOLD);
        if (arrived || at.zone !== "stage" || box.bottom < 0 || box.top > height) held = -1;
        else [index, part] = [held + 1, 1];
      }
      const swing = inYears || index < 2 ? 0 : Math.sin(part * Math.PI) * (index % 2 ? 1 : -1);
      // It follows the scroll at once, and a press, which jumps, with a short move.
      const jump = swing - lean;
      lean = Math.abs(jump) < 0.15 ? swing : lean + jump * Math.min(1, dt * 9);
      if (lean !== swing) busy = true;
      at.tiltY += lean * 0.34;
      at.tiltX += Math.abs(lean) * 0.16;
      const showing = Math.max(-1, index > 0 && part > 0.55 ? index - 1 : index - 2);
      if (showing !== active && !(showing >= scenes.length && active < 0)) {
        active = showing < scenes.length ? showing : -1;
        parts.onScene(active);
        if (active >= 0) moving = true;
        words = 0;
      }
    }
    if (active < 0) moving = false;
    if (moving) {
      moving = scenes[active]!.step(dt);
      parts.onStep(active, !moving);
    }
    for (const i of index < 1 ? [0] : [index - 2, index - 1]) if (i >= 0 && at.zone !== "mail") scenes[i]?.draw(frames[i]!.clear());

    // The name lands as the first picture, so there is nothing to turn over between the two.
    const before = frames[Math.max(0, index - 2)]!;
    const after = index < 1 ? before : (frames[index - 1] ?? yearsFrame);
    // The last screen: a ring runs out between the two names as the section comes up, and leaves them behind.
    const mailing = at.zone === "mail";
    const { layout: closing, place: names } = ending;
    const middle = heart(names);
    const reach = at.t * 46 - 8;
    const lastFace = (i: number): Face => {
      const [x, y] = [i % closing.cols, Math.floor(i / closing.cols)];
      const d = Math.hypot(x - middle.x, y - middle.y);
      if (d > reach) return OFF;
      return d > reach - 2 && d < 26 && x >= names.x && y < names.y + 32 ? PAPER : (closingFrame.data[i] as Face);
    };
    const cells = mailing ? closing.cols * closing.rows : COUNT;
    if (at.zone !== zone) {
      // The last board counts its discs in another way. Nothing of the one before is on it.
      if (mailing || zone === "mail") {
        to.fill(OFF);
        from.fill(OFF);
        turn.fill(1);
        // It has more discs than the other boards, which would show the rest of them on their blank rows.
        state.fill(0);
      }
      zone = at.zone;
    }
    if (mailing) waves.size(closing.cols, closing.rows);
    else waves.size(heroLayout.cols, heroLayout.rows);
    // The first screen. Once the board leaves, the discs of the name fly up and land as a phone.
    const first = at.zone === "hero";
    if (first && !began) began = now;
    if (scrollY > over + 4) [ended, tap] = [true, null];
    const played = ended ? Infinity : now - began;
    if (first && played < SHOW_END && !peek) busy = true;
    const pictures = heroLayout === TALL ? heroes.tall : heroes.wide;
    const middleOf = heroLayout === TALL ? { x: 20, y: 18 } : { x: 45, y: 19 };
    const flown = first ? clamp((at.t - OFF_AT) / (LANDS_AT - OFF_AT)) : 1;
    /** Whether a ring that began this many milliseconds ago has come to a disc. */
    const reached = (i: number, from: { x: number; y: number }, ago: number) =>
      ago > 0 && Math.hypot((i % heroLayout.cols) - from.x, Math.floor(i / heroLayout.cols) - from.y) < (ago / 1000) * RUNS;
    const opening = (i: number) => {
      if (flown > 0) return flown < 1 ? OFF : after.data[i];
      let shown = 0;
      if (tap) shown = reached(i, tap, now - tap.at) ? tap.to : tap.from;
      else for (const [from, picture] of SHOW) if (reached(i, middleOf, played - from)) shown = picture;
      return pictures[peek || shown]!.data[i];
    };
    if (first && !ended && !tap && rung < SHOW.length && played > SHOW[rung]![0]) {
      if (rung) waves.push(middleOf.x, middleOf.y, 0.5, 2.5);
      rung += 1;
    }
    if (flown > 0 && flown < 1 && (swarm?.layout !== heroLayout || swarm.to.some((face, i) => face !== after.data[i]))) {
      // Both layouts have the same middle.
      const [dx, dy] = [(COLS - heroLayout.cols) / 2, (ROWS - heroLayout.rows) / 2];
      swarm = { layout: heroLayout, to: after.data.slice(), at: flights(places(pictures[0]!).map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })), places(after)) };
    }
    if (first) {
      const now = flown > 0 ? 0 : peek || (tap ? tap.to : (SHOW.findLast(([from]) => played > from)?.[1] ?? 0));
      if (now !== picture) {
        // A press is told once, not again when the pointer has left the name of an app.
        const pressed = !!tap && !peek && tap !== told;
        if (pressed) told = tap;
        parts.onPicture((picture = now), pressed);
      }
    }
    waves.step(dt);
    if (!waves.still) busy = true;
    const under = !waves.still && (first || mailing) ? beneath(at, mailing ? parts.mailText : parts.heroText) : null;
    const { cols: across } = mailing ? closing : heroLayout;
    // The months are already in the window while the board still shows the last case.
    const still = (at.zone === "stage" && part === 1 && index === active + 1) || (inYears && at.t === 0);
    const sweep = order[index]!;
    const hurry = still && active >= 0 && scenes[active]!.quick ? 2.2 : 1;
    for (let i = 0; i < cells; i += 1) {
      let face = mailing ? lastFace(i) : ((first ? opening(i) : (part > sweep[i]! ? after : before).data[i]) as Face);
      // A disc that flies off, or lands, is not turned over.
      if (first && flown > 0) [from[i], to[i], turn[i]] = [face, face, 1];
      if (!mailing && poke[i]! > now) {
        face = face === OFF ? ON : OFF;
        busy = true;
      }
      if (turn[i]! >= 1 && to[i] !== face) {
        from[i] = to[i]!;
        to[i] = face;
        turn[i] = 0;
      }
      if (turn[i]! < 1) {
        turn[i] = Math.min(1, turn[i]! + dt * (4.2 + (i % 7) * 0.35) * hurry);
        busy = true;
      }
      const near = !mailing && index > 1 && part < 1 ? (part - sweep[i]!) / 0.09 : 9;
      state[i * 4] = smooth(turn[i]!);
      state[i * 4 + 1] = from[i]!;
      state[i * 4 + 2] = to[i]!;
      state[i * 4 + 3] = Math.exp(-near * near) * 5 + Math.sin(turn[i]! * Math.PI) * 0.35;
      if (under) {
        // A wave lifts the discs and leans them over. On its top they show their other side.
        const wave = waves.height[i]!;
        const share = (first && i % across === across - 1) || under(i % across, Math.floor(i / across)) ? UNDER : 1;
        state[i * 4 + 3]! += Math.max(0, wave) * 1.6 * share;
        if (turn[i]! >= 1) {
          state[i * 4] = Math.min(1, Math.abs(wave) * 1.5) * share;
          state[i * 4 + 1] = face;
          state[i * 4 + 2] = face === OFF ? ON : OFF;
        }
      }
    }
    // The name of a visitor. On the last board it comes up behind the ring, and a wave runs through it as well.
    const fine = mailing ? closingFrame.fine : still && active >= 0 ? frames[active]!.fine : [];
    if (small.step(fine, dt, mailing ? { on: (x, y) => Math.hypot(x - middle.x, y - middle.y) <= reach - 2, wave: under ? (x, y) => waves.height[y * closing.cols + x]! : undefined } : {})) busy = true;
    const hint = mailing && at.t > 0.9 && !guest;
    const labels = hint ? [endingLabel(names, finger && !armed ? "눌러서 이름 쓰기" : "여기에 이름을 써 보세요")] : still && active >= 0 ? scenes[active]!.labels?.() : undefined;
    words = labels ? Math.min(1, words + dt * 4) : 0;
    if (labels && words < 1) busy = true;
    const lit = labels && !hint && scenes[active]!.lit?.();
    renderer!.draw({ ...at, fine: small, swarm: flown > 0 && flown < 1 ? swarm!.at(flown) : undefined, lit: lit ? { ...lit, alpha: words } : undefined, words: { labels: labels ?? [], alpha: words } }, width, height);
    if (busy || moving) wake();
    else last = 0;
  }

  /** Tells the discs of the first screen that have words on them. */
  function beneath(at: { x: number; y: number; cell: number; from: Layout }, words: HTMLElement[]) {
    const boxes = words.flatMap((text) => [...text.children]).map((e) => e.getBoundingClientRect());
    const { cols, rows } = at.from;
    return (c: number, r: number) => {
      const [x, y] = [at.x + (c + 0.5 - cols / 2) * at.cell, at.y + (r + 0.5 - rows / 2) * at.cell];
      return boxes.some((b) => x > b.left - at.cell && x < b.right + at.cell && y > b.top - at.cell && y < b.bottom + at.cell);
    };
  }

  /** Where a point of the page is on the board, in discs. */
  const pointAt = (clientX: number, clientY: number) => {
    if (!pose) return null;
    const grid = pose.morph > 0.5 ? pose.to : pose.from;
    return { x: (clientX - pose.x) / pose.cell + grid.cols / 2, y: (clientY - pose.y) / pose.cell + grid.rows / 2, grid };
  };
  /** The disc under a point of the page. */
  const cellAt = (clientX: number, clientY: number) => {
    const p = pointAt(clientX, clientY);
    if (!p) return null;
    const { grid } = p;
    const [x, y] = [Math.floor(p.x), Math.floor(p.y)];
    return x >= 0 && y >= 0 && x < grid.cols && y < grid.rows ? { x, y, grid } : null;
  };

  addEventListener("pointermove", (e) => {
    light.tx = (e.clientX / width) * 2 - 1;
    light.ty = (e.clientY / height) * 2 - 1;
    if (pose?.zone === "hero" || (pose?.zone === "mail" && !writing)) {
      const p = pointAt(e.clientX, e.clientY);
      // The faster the hand, the higher the wave.
      if (p) waves.push(p.x, p.y, Math.min(0.3, Math.hypot(e.movementX, e.movementY) / pose.cell * 0.12), 1.5);
    } else if (pose?.zone === "years") {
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

  // A press on the first screen drops a stone into the board. Its ring brings the next picture.
  hero.addEventListener("pointerdown", (e) => {
    const c = pose?.zone === "hero" && cellAt(e.clientX, e.clientY);
    if (!c) return;
    waves.push(c.x + 0.5, c.y + 0.5, 0.9, 2);
    wake();
  });
  hero.addEventListener("click", (e) => {
    const target = e.target as Element;
    const past = scrollY > over + 4;
    if (pose?.zone !== "hero" || target.closest("a") || (past && !parts.poke.contains(target))) return;
    // A window on its side is easily scrolled a little too far for the pictures, with the button still in it.
    if (past) scrollTo({ top: over, behavior: "instant" });
    // The keyboard presses the button, and the ring then begins in the middle of the picture.
    const c = e.detail && !past ? cellAt(e.clientX, e.clientY) : heroLayout === TALL ? { x: 20, y: 18 } : { x: 45, y: 19 };
    if (!c) return;
    if (e.detail) parts.poke.classList.add("known");
    else waves.push(c.x + 0.5, c.y + 0.5, 0.9, 2);
    const count = heroScenes.length;
    const shown = tap ? tap.to : ended ? 0 : (SHOW.findLast(([from]) => performance.now() - began > from)?.[1] ?? 0);
    tap = { x: c.x, y: c.y, at: performance.now(), from: shown, to: (shown + 1) % count };
    ended = true;
    wake();
  });

  wireTouch(slot, (x, y) => (active >= 0 && pose?.zone === "stage" ? pointAt(x, y) : null), () => parts.grip(active), (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && parts.onCell(active, x, y));

  // The words fade out but stay reachable. Moving the focus to them brings the first screen back.
  for (const text of parts.heroText) text.addEventListener("focusin", () => !stopped && scrollY > over + height * 0.1 && scrollTo(0, over));

  // Writing on the last board. A press anywhere else makes a wave, as on the first screen.
  let trail: readonly [number, number] | null = null;
  const grip: Grip = {
    grabs: (x, y, touch) => (armed || !touch) && inField(ending.place, { x, y }),
    drag(x, y, first) {
      if (first && !byHand) guest = blank();
      [byHand, writing] = [true, true];
      const at = [x - ending.place.x, y - ending.place.y] as const;
      stroke((guest ??= blank()), first || !trail ? at : trail, at);
      trail = at;
      redrawEnding();
      wake();
    },
    release() {
      [trail, writing] = [null, false];
      if (guest) parts.onWrite(guest);
    },
  };
  wireTouch(mail, (x, y) => (pose?.zone === "mail" ? pointAt(x, y) : null), () => grip, (x, y) => {
    if (inField(ending.place, { x, y })) armed = true;
    waves.push(x + 0.5, y + 0.5, 0.9, 2);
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
  // The words take another height with their font, and the places on the page move.
  document.fonts.ready.then(resize);
  // The place for the names moves with the words around it.
  const moved = new ResizeObserver(resize);
  for (const text of [parts.names, ...parts.mailText]) moved.observe(text);
  // The first picture turns up disc by disc from an empty board.
  wake();

  return {
    /** A control changed the scene: let its clock run again. */
    play() {
      moving = true;
      wake();
    },
    /** The visitor pressed a control of a case. Brings it up if its words are in the window, also when the board is still turning to or from it. */
    show(index: number) {
      const box = blocks[index + 1]!.getBoundingClientRect();
      if (pose?.zone !== "stage" || box.bottom < 0 || box.top > height) return false;
      [held, heldAt] = [index, scrollY];
      wake();
      return true;
    },
    /** Turns the first screen to one of its pictures, 1.., or with 0 back to its own show. */
    peek(picture: number) {
      peek = picture;
      wake();
    },
    /** For good: the page shows still pictures from here on. */
    stop() {
      stopped = true;
      moved.disconnect();
      cancelAnimationFrame(queued);
      renderer!.clear();
      for (const text of parts.heroText) text.removeAttribute("style");
    },
    /** The visitor asked for the address: a wave runs out from between the two names. */
    cheer() {
      const { x, y } = heart(ending.place);
      if (pose?.zone === "mail") waves.push(x, y, 1.2, 3);
      wake();
    },
    /** The name of the visitor, or null: none. */
    welcome(name: Bits | null) {
      // What was just written here comes back this way as well. The next stroke still belongs to it.
      if (name && guest?.every((on, i) => on === name[i])) return;
      [guest, byHand] = [name && name.slice(), false];
      redrawEnding();
      wake();
    },
  };
}
