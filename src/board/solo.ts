// One board in its own place, for the pages of the cases. It turns the picture up when the page opens and runs the scene of its panel.
import { COLS, COUNT, Frame, ROWS, type Face } from "./frame.ts";
import { Renderer } from "./renderer.ts";
import type { Scene } from "./scenes.ts";

const GRID = { cols: COLS, rows: ROWS };
/** How long the picture takes to turn up, in milliseconds, and after which part of it the scene starts. */
export const TURN_UP = 700;
export const STARTS = 0.3;
const smooth = (v: number) => v * v * (3 - 2 * v);

export function mountSolo(canvas: HTMLCanvasElement, scene: Scene, on: { step(done: boolean): unknown; press(x: number, y: number): unknown }) {
  const renderer = Renderer.create(canvas);
  if (!renderer) return null;
  const frame = new Frame();
  const [from, to, turn] = [new Uint8Array(COUNT), new Uint8Array(COUNT), new Float32Array(COUNT).fill(1)];
  const light = { x: -0.4, y: -0.7, tx: -0.4, ty: -0.7 };
  let [width, height, cell] = [0, 0, 1];
  let [queued, last, born] = [0, 0, 0];
  let moving = true;
  let stopped = false;

  const colors = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (n: string) => css.getPropertyValue(n);
    renderer.setColors({ panel: v("--board"), off: v("--disc-off"), on: v("--brand"), alert: v("--disc-alert"), paper: v("--disc-paper"), edge: v("--board-edge"), ink: v("--on-board").trim(), font: v("--font-body") });
  };
  const wake = () => {
    if (!queued && !stopped) queued = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    queued = 0;
    born ||= now;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    light.x += (light.tx - light.x) * Math.min(1, dt * 7);
    light.y += (light.ty - light.y) * Math.min(1, dt * 7);
    let busy = Math.abs(light.tx - light.x) + Math.abs(light.ty - light.y) > 0.01;
    // The picture turns up from the left, and the scene starts under way. All of it must end within five seconds.
    const shown = (now - born) / TURN_UP;
    if (shown < 1.2) busy = true;
    if (moving && shown > STARTS) {
      moving = scene.step(dt);
      on.step(!moving);
    }
    scene.draw(frame.clear());
    for (let i = 0; i < COUNT; i += 1) {
      const face = (i % COLS) / COLS < shown ? (frame.data[i] as Face) : 0;
      if (turn[i]! >= 1 && to[i] !== face) {
        from[i] = to[i]!;
        to[i] = face;
        turn[i] = 0;
      }
      if (turn[i]! < 1) {
        turn[i] = Math.min(1, turn[i]! + dt * (4.2 + (i % 7) * 0.35));
        busy = true;
      }
      renderer!.state[i * 4] = smooth(turn[i]!);
      renderer!.state[i * 4 + 1] = from[i]!;
      renderer!.state[i * 4 + 2] = to[i]!;
      renderer!.state[i * 4 + 3] = Math.sin(turn[i]! * Math.PI) * 0.35;
    }
    renderer!.draw({ x: width / 2, y: height / 2, cell, from: GRID, to: GRID, morph: 1, tiltX: light.y * 0.035, tiltY: light.x * 0.05, lightX: light.x, lightY: light.y, words: { labels: scene.labels?.() ?? [], alpha: Math.min(1, Math.max(0, shown * 3 - 2.6)) } }, width, height);
    if (busy || moving) wake();
    else last = 0;
  }
  const measure = () => {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    // The canvas is a little larger than the board, so that the shadow and the tilt have room.
    cell = width / (COLS + 4);
    renderer!.resize(width, height, Math.min(devicePixelRatio || 1, 2));
    wake();
  };
  addEventListener("resize", measure);
  addEventListener("pointermove", (e) => {
    const box = canvas.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) return;
    light.tx = (e.clientX / innerWidth) * 2 - 1;
    light.ty = (e.clientY / innerHeight) * 2 - 1;
    wake();
  }, { passive: true });
  canvas.addEventListener("click", (e) => {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [Math.floor((e.clientX - box.left - width / 2) / cell + COLS / 2), Math.floor((e.clientY - box.top - height / 2) / cell + ROWS / 2)];
    if (x >= 0 && y >= 0 && x < COLS && y < ROWS) on.press(x, y);
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    colors();
    wake();
  });
  colors();
  measure();
  document.fonts.ready.then(wake);
  return {
    play() {
      moving = true;
      wake();
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(queued);
    },
  };
}
