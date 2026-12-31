// Runs panels: writes their results, keeps their clocks, and draws their still pictures when there is no moving board.
import { Frame, rest, toLight, toPaths, toPlace } from "./frame.ts";
import { LARGEST, PAD, reach, STILL, wide } from "./labels.ts";
import type { Panel } from "./panel.ts";
import { panels } from "./panels.ts";
import { settle, type Scene } from "./scenes.ts";
import type { Grip } from "./touch.ts";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
/** Turned on while the page is open it takes hold at once. Turned off again it waits for the next visit. */
export let calm = reduced.matches;
export const move = (el: Element, frames: Keyframe[], duration: number) => {
  if (!calm) el.animate(frames, { duration, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
};
/** Whole words with a number in them, so that no line breaks between a number and its unit. */
const NUMBERED = /(\S*\d\S*)/;
const NUMBER = /\d(?:[\d,.]*\d)?/g;

const draw = (name: string, values: Record<string, number | string>, text = "") => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(values)) el.setAttribute(key, String(value));
  el.textContent = text;
  return el;
};
/** Draws a frame as a still picture, as Still.astro does at build time. */
export function repaint(svg: SVGSVGElement, frame: Frame) {
  const paths = toPaths(frame);
  for (const [face, d] of Object.entries({ ...paths, hole: paths.alert })) svg.querySelector(`:scope > .${face}`)!.setAttribute("d", d);
  svg.querySelector(".fine")!.replaceChildren(...frame.fine.map((part) => {
    const group = draw("g", { transform: toPlace(part) });
    group.append(draw("rect", { x: -0.5, y: -0.5, width: part.cols, height: part.rows }), draw("path", { class: "off", d: rest(part.cols, part.rows) }), ...Object.entries(toPaths(part)).map(([face, d]) => draw("path", { class: face, d })));
    return group;
  }));
}

/** The words of a still picture, as Still.astro draws them at build time. */
function relabel(group: Element, scene: Scene) {
  group.replaceChildren(...(scene.labels?.() ?? []).flatMap(({ x, y, text, to }) => {
    const half = (wide(text) / 2 + PAD.x) * LARGEST;
    return [
      ...(to ? [draw("line", { x1: x, y1: y, x2: to[0], y2: to[1] })] : []),
      draw("rect", { x: x - half, y: y - PAD.y * LARGEST, width: half * 2, height: PAD.y * 2 * LARGEST, rx: 0.6 }),
      draw("text", { transform: `translate(${x} ${y}) scale(${STILL})` }, text),
    ];
  }));
}

/** The moving board: it runs the scene on show from its current state. */
export type Board = {
  play(): void;
  /** Brings a scene up on the board in full. False when it cannot. */
  show?(index: number): boolean;
};

export function makeDesk(roots: HTMLElement[]) {
  let board: Board | null = null;
  /** The scene on the moving board. */
  let active = -1;
  const items: { panel: Panel; root: HTMLElement; words?: string; timer?: number; touched?: boolean; begun?: boolean }[] = roots.map((root) => ({
    root,
    panel: panels[root.dataset.scene ?? root.id]!(),
  }));

  /** A new sentence lights up together with the board; when only its numbers move, only they do. */
  const say = (i: number) => {
    const { panel, root, words } = items[i]!;
    const out = root.querySelector("output");
    const text = panel.report?.();
    if (!out || text === undefined || out.textContent === text) return;
    const parts = text.split(NUMBERED);
    const sentence = text.replace(NUMBER, "#");
    if (words !== sentence) {
      items[i]!.words = sentence;
      out.replaceChildren(...parts.map((part, n) => (n % 2 ? Object.assign(document.createElement("span"), { textContent: part }) : part)));
      if (words !== undefined) move(out, [{ boxShadow: "inset 100vw 0 0 var(--flash)" }, { boxShadow: "inset 0 0 0 var(--flash)" }], 650);
      return;
    }
    out.querySelectorAll("span").forEach((span, n) => {
      const value = parts[n * 2 + 1]!;
      if (span.textContent === value) return;
      span.textContent = value;
      if (panel.counts) move(span, [{ transform: "translateY(-0.35em)", opacity: 0.3 }, { transform: "none", opacity: 1 }], 220);
    });
  };

  const redraw = (i: number) => {
    const { panel, root } = items[i]!;
    const svg = root.querySelector<SVGSVGElement>("svg.still");
    if (svg) {
      const frame = new Frame();
      panel.scene.draw(frame);
      repaint(svg, frame);
      const lit = panel.scene.lit?.();
      svg.querySelector(".lit")!.setAttribute("d", lit ? toLight(frame, lit) : "");
      relabel(svg.querySelector(".words")!, panel.scene);
    }
    say(i);
  };
  const refresh = (i: number) => (board ? say(i) : redraw(i));
  /** A screen reader hears only how a change that the visitor made ends. */
  const settled = (i: number) => {
    const item = items[i]!;
    const live = item.root.querySelector("[data-done]");
    if (item.touched && live) live.textContent = item.panel.report?.() ?? "";
    item.touched = false;
  };

  const finish = (i: number) => {
    const { panel } = items[i]!;
    // A story that needs its visitor does not run to its end alone.
    if (panel.leave?.()) return say(i);
    settle(panel.scene);
    say(i);
    settled(i);
  };

  const touched = (i: number) => {
    items[i]!.touched = true;
    board?.play();
    refresh(i);
  };

  const play = (i: number) => {
    const item = items[i]!;
    const { scene, chapter } = item.panel;
    item.touched = true;
    if (board && i === active) {
      item.begun = true;
      // Only for the controls of a case. The list of cases also changes its picture while the page scrolls past it.
      if (item.panel.report) board.show?.(i);
      board.play();
      refresh(i);
      return;
    }
    // Another scene is on the board. A press in the window brings this one up and runs it there.
    if (board && item.panel.report && board.show?.(i)) {
      item.begun = true;
      return say(i);
    }
    // Out of sight it only goes to its end, so that its words are right. It still starts over when the visitor comes to it.
    if (board) return finish(i);
    // What the visitor chose here stays when the page asks for its still pictures again.
    item.begun = true;
    clearInterval(item.timer);
    // With reduced motion only a story that must be followed keeps time, and its picture changes only when it moves on.
    let shown = chapter?.() ?? "";
    if (calm && !shown) settle(scene);
    redraw(i);
    if (calm && !shown) return settled(i);
    const every = 0.06;
    item.timer = window.setInterval(() => {
      const running = scene.step(every);
      if (!calm || !running || chapter?.() !== shown) redraw(i);
      shown = chapter?.() ?? "";
      if (running) return;
      clearInterval(item.timer);
      settled(i);
    }, every * 1000);
  };

  const again = (i: number) => {
    if (board && i === active) board.play();
    refresh(i);
  };
  items.forEach(({ panel, root }, i) => panel.wire(root, {
    play: () => play(i),
    refresh: () => again(i),
    news() {
      items[i]!.touched = true;
      again(i);
      // On the board it settles after its last step.
      if (!board || i !== active) settled(i);
    },
  }));

  return {
    scenes: items.map((item) => item.panel.scene),
    pressable: (i: number) => !!items[i]?.panel.press,
    /** The scene comes up on the board. It starts over the first time; later visits keep what the visitor left, and so does a press that brought it up. */
    arrive(i: number) {
      const item = items[i]!;
      if (active >= 0 && active !== i) finish(active);
      active = i;
      if (!item.begun) item.panel.start?.();
      item.begun = true;
      item.panel.come?.();
      say(i);
    },
    /** No case is on the board any more. */
    depart() {
      if (active >= 0) finish(active);
      active = -1;
    },
    /** What a hand can take on the scene. Every move of it runs the board. */
    grip(i: number): Grip | undefined {
      const grip = items[i]?.panel.grip;
      return grip && { grabs: grip.grabs, drag: (x, y, first) => (grip.drag(x, y, first), touched(i)), release: () => (grip.release?.(), touched(i)) };
    },
    /** After every step on the board. */
    stepped(i: number, done: boolean) {
      say(i);
      if (done) settled(i);
    },
    press(i: number, x: number, y: number) {
      if (items[i]!.panel.press?.(x, y)) play(i);
    },
    /** `null` when still pictures take over: every scene goes to its end first. */
    use(next: Board | null) {
      board = next;
      reach.hands = !!next;
      if (next) return;
      items.forEach(({ panel, begun }, i) => {
        if (!begun) panel.rest?.();
        if (begun || !panel.waits) settle(panel.scene);
        redraw(i);
        settled(i);
      });
    },
    /** Calls back once when the visitor asks for less motion while the page is open. */
    onCalm(run: () => void) {
      reduced.addEventListener("change", () => {
        if (!reduced.matches || calm) return;
        calm = true;
        run();
      });
    },
  };
}
