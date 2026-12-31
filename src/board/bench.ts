// The pages below the home page: one board in its place, with the controls of its case if it has any.
import { makeDesk } from "./desk.ts";
import * as desks from "./desk.ts";
import { dotsScene } from "./dots.ts";
import { panels } from "./panels.ts";
import type { Scene } from "./scenes.ts";
import { mountSolo } from "./solo.ts";
import { yearsScene } from "./story.ts";

const root = document.querySelector<HTMLElement>("[data-bench]")!;
const id = root.dataset.scene!;
const desk = makeDesk(id in panels ? [root] : []);
const scene: Scene = desk.scenes[0] ?? (id === "years" ? yearsScene : dotsScene(id));
const controls = root.querySelector<HTMLElement>("[data-controls]");
if (controls) controls.hidden = false;

const canvas = document.createElement("canvas");
canvas.setAttribute("aria-hidden", "true");
let board: ReturnType<typeof mountSolo> = null;
if (!desks.calm) {
  root.querySelector(".board")!.append(canvas);
  board = mountSolo(canvas, scene, {
    step: (done) => desk.scenes.length && desk.stepped(0, done),
    press: (x, y) => desk.scenes.length && desk.press(0, x, y),
    grip: () => (desk.scenes.length ? desk.grip(0) : undefined),
  });
}
root.classList.toggle("moving", !!board);
canvas.classList.toggle("pressable", !!desk.scenes.length && desk.pressable(0));
if (!board) canvas.remove();
desk.use(board);
if (board && desk.scenes.length) desk.arrive(0);

desk.onCalm(() => {
  board?.stop();
  board = null;
  canvas.remove();
  root.classList.remove("moving");
  desk.use(null);
});
