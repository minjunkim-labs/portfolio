// What every panel has, and small helpers to read its controls.
import type { Scene } from "./scenes.ts";
import type { Grip } from "./touch.ts";

export type Host = {
  /** Runs the scene from its current state. */
  play(): void;
  /** Draws it once more as it is. */
  refresh(): void;
  /** Something came from outside of the page, such as a phone. A screen reader hears how it ends, as after a press. */
  news(): void;
};
export type Panel = {
  scene: Scene;
  /** What the board shows, in words. Made from the state of the scene. Only the records of MyD are fixed sentences. */
  report?(): string;
  /** From the beginning, when it comes up for the first time. */
  start?(): void;
  /** Changes that keep their own time even with reduced motion. "" when there is none. */
  chapter?(): string;
  /** Prepares the still picture that a visitor without a moving board sees first. */
  rest?(): void;
  /** Its still picture shows the beginning, and the story runs only when the visitor starts it. */
  waits?: boolean;
  /** Numbers that change on their own move a little. */
  counts?: boolean;
  /** Its place on the moving board: it comes up, also when it was there before, and it goes. */
  come?(): void;
  /** True when it goes on by itself, so that nobody runs it to its end. */
  leave?(): boolean;
  /** What a hand can take on the board. */
  grip?: Grip;
  /** A disc of the board was pressed. */
  press?(x: number, y: number): boolean;
  wire(root: HTMLElement, host: Host): void;
};

export const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode) => root.querySelector<T>(selector)!;
export const choose = (root: HTMLElement, name: string, pick: (value: string) => void) => {
  for (const input of root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.addEventListener("change", () => pick(input.value));
};
// The browser may restore form values on reload, so scenes start from what the controls say.
export const chosen = (root: HTMLElement, name: string) => $<HTMLInputElement>(`input[name="${name}"]:checked`, root).value;
/** The part of the case that is chosen. Only its own controls are there. */
export const part = (root: HTMLElement, name: string) => {
  const value = chosen(root, name);
  for (const group of root.querySelectorAll<HTMLElement>("[data-when]")) group.hidden = group.dataset.when !== value;
  return value;
};
