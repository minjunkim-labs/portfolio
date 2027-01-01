// The mobile ID on the home page: a name becomes a pass, and another phone checks its QR without the internet.
import { Frame, NAME_THIN, OFF, ON, PAPER } from "./frame.ts";
import { reach, type Label } from "./labels.ts";
import { fakeCode, STEPS } from "./live.ts";
import { blank, onBoard, PAD_COLS, PAD_ROWS, remark, stroke, type Bits } from "./pad.ts";
import { $, type Host, type Panel } from "./panel.ts";
import { FIELD, person, spread, TICK } from "./pass.ts";
import type { Scene } from "./scenes.ts";
import { forget, onForget, remember, written } from "./visitor.ts";

/** Seconds: one step of the issue, the QR that fills, and the whole check. */
const STEP_TAKES = 0.16;
const FILLS = 0.8;
const CHECKED = 2.6;
const CODE = { x: 3, y: 5, size: 29 } as const;
const READER = { x: 40, y: 2, w: 18, h: 36 } as const;

export class IssueScene implements Scene {
  phase: "write" | "check" | "done" = "write";
  name: Bits = blank();
  /** My own name stands on the pass until the visitor writes another one, so that an empty board does not have to be explained. */
  example = true;
  /** Touch is the main way to press this screen. A finger draws only once it has pressed the board, or it could not scroll past it. */
  finger = false;
  armed = false;
  /** The check has ended. */
  onDone = () => {};
  private clock = 0;

  restart() {
    if (this.phase === "write") this.clock = 0;
  }
  /** The visitor writes. A pass that was empty is issued from the first step. */
  own(name: Bits) {
    const fresh = this.example || this.empty || this.phase !== "write";
    this.example = false;
    this.name = name;
    this.phase = "write";
    if (fresh || this.empty) this.clock = 0;
  }
  check() {
    [this.phase, this.clock] = ["check", 0];
  }
  get empty() {
    return !this.example && !this.name.includes(1);
  }
  /** Steps of the issue that are behind. */
  get steps() {
    if (this.phase !== "write") return STEPS;
    return this.empty ? 0 : Math.min(STEPS, Math.floor(this.clock / STEP_TAKES));
  }
  get quick() {
    return this.phase === "write";
  }
  step(seconds: number) {
    this.clock += seconds;
    if (this.phase === "write") return !this.empty && this.clock < STEPS * STEP_TAKES;
    if (this.phase === "done") return this.clock < 1.1;
    if (this.clock >= CHECKED) {
      [this.phase, this.clock] = ["done", 0];
      this.onDone();
    }
    return true;
  }
  labels(): Label[] {
    if (this.phase === "check") return [{ x: CODE.x + 14, y: 36.5, text: "내 신분증의 QR" }, { x: 49, y: 31.5, text: "상대 기기" }];
    if (this.phase === "done") return [{ x: 29.5, y: 5.5, text: "인터넷 없이 확인됨" }];
    const asks = reach.hands && (this.example || this.empty);
    return [{ x: 29.5, y: 5.5, text: !asks ? "모바일 신분증" : this.finger && !this.armed ? "눌러서 이름 쓰기" : "여기에 이름을 쓰세요" }];
  }
  draw(f: Frame) {
    if (this.phase === "check") this.drawCheck(f);
    else this.drawPass(f);
  }
  private drawPass(f: Frame) {
    const { steps } = this;
    const [issued, done] = [steps >= STEPS, this.phase === "done"];
    f.box(1, 1, 58, 38, issued ? ON : PAPER);
    if (done) f.box(2, 2, 56, 36, ON);
    if (steps > 0) person(f);
    if (steps > 4 && !done) fakeCode(f, 48, 3, 8);
    if (this.example) NAME_THIN.forEach((glyph, i) => f.art(FIELD.x + 6 + i * 10, FIELD.y + 5, glyph, ON));
    else f.fine = onBoard(this.name, FIELD.x, FIELD.y, issued ? ON : PAPER);
    if (done) {
      f.art(26, 31, TICK, ON);
      spread(f, this.clock);
      return;
    }
    // The line to write on, and below it the steps of the issue.
    for (let c = 0; c < PAD_COLS; c += 2) f.set(FIELD.x + c, FIELD.y + PAD_ROWS, PAPER);
    for (let i = 0; i < STEPS; i += 1) f.rect(9 + i * 7, 34, 6, 2, i < steps ? ON : OFF);
    if (!issued) for (let i = steps; i < STEPS; i += 1) f.box(9 + i * 7, 34, 6, 2, PAPER);
  }
  /** The pass is a QR now, and the other phone reads it by itself. */
  private drawCheck(f: Frame) {
    const { clock } = this;
    const { x, y, size } = CODE;
    const code = new Frame();
    fakeCode(code, x, y, size);
    const rows = Math.round(Math.min(1, clock / FILLS) * size);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < size; c += 1) f.set(x + c, y + r, code.get(x + c, y + r));
    const { x: left, y: top, w, h } = READER;
    f.box(left, top, w, h, PAPER);
    f.rect(left + 6, top + 2, 6, 1, PAPER);
    if (clock <= FILLS) return;
    // The view of its camera, with a line that runs over the code.
    for (const [cx, cy, dx, dy] of [[left + 3, top + 7, 1, 1], [left + w - 4, top + 7, -1, 1], [left + 3, top + 24, 1, -1], [left + w - 4, top + 24, -1, -1]] as const) for (let i = 0; i < 3; i += 1) {
      f.set(cx + dx * i, cy, PAPER);
      f.set(cx, cy + dy * i, PAPER);
    }
    const read = (clock - FILLS) / (CHECKED - FILLS);
    f.rect(left + 3, top + 8 + Math.round(read * 15), w - 6, 1, ON);
    f.rect(x, y + Math.round(read * (size - 1)), size, 1, ON);
    const far = Math.round(Math.min(1, read * 3) * 6);
    for (const row of [12, 19, 26]) for (let i = 0; i < far; i += 2) f.set(33 + i, row, ON);
  }
}

export function issue(): Panel {
  const scene = new IssueScene();
  let [root, host] = [null as unknown as HTMLElement, null as unknown as Host];
  /** What the visitor has to know about the typed name. */
  let said = "";
  let missing = false;
  let last: readonly [number, number] | null = null;
  const field = () => $<HTMLInputElement>("[data-name]", root);
  scene.onDone = () => {
    if (!scene.example) remember(scene.name);
  };
  return {
    scene,
    report() {
      if (scene.phase === "check") return "상대 기기가 QR에 담긴 증명을 읽는 중입니다.";
      if (scene.phase === "done") return "확인이 끝났습니다. 상대 기기는 인터넷 없이, QR에 담긴 증명만으로 신분증을 확인했습니다.";
      if (missing) return "먼저 이름을 써 주세요.";
      if (said) return said;
      if (scene.example) return `제 이름은 예시입니다. ${reach.hands ? "보드에 이름을 그리거나 " : ""}이름 칸에 적어 보세요.`;
      if (scene.empty) return "이름을 쓰면 신분증이 나옵니다.";
      return "신분증이 발급됐습니다. 이제 QR로 확인해 보세요.";
    },
    start: () => scene.restart(),
    press() {
      if (scene.phase === "check") return false;
      const again = scene.phase === "done";
      if (again) scene.own(scene.example ? blank() : scene.name);
      if (!again && scene.armed) return false;
      return (scene.armed = true);
    },
    grip: {
      grabs: (x, y, finger) => scene.phase === "write" && (scene.armed || !finger) && x >= FIELD.x && y >= FIELD.y && x < FIELD.x + PAD_COLS && y < FIELD.y + PAD_ROWS,
      drag(x, y, first) {
        const at = [x - FIELD.x, y - FIELD.y] as const;
        if (first) {
          missing = false;
          said = "";
          // A drawing begins on an empty field, not on typed letters.
          if (scene.example || field().value) scene.own(blank());
          field().value = "";
        }
        // The first point issues the pass.
        const name = scene.empty ? blank() : scene.name;
        stroke(name, first || !last ? at : last, at);
        scene.own(name);
        last = at;
      },
      release: () => (last = null),
    },
    wire(element, h) {
      [root, host] = [element, h];
      scene.finger = matchMedia("(pointer: coarse)").matches;
      const act = (name: string, run: () => void) => $(`[data-act=${name}]`, root).addEventListener("click", () => {
        run();
        host.play();
      });
      act("check", () => {
        if (scene.phase === "check") return;
        missing = scene.empty;
        if (!missing) scene.check();
      });
      act("clear", () => {
        [said, missing] = ["", false];
        field().value = "";
        scene.own(blank());
        // Also on the last board, and in what this tab keeps.
        forget(scene);
      });
      const type = () => {
        missing = false;
        const text = written(field().value);
        said = remark(field().value, text);
        scene.own(text.name);
        if (scene.empty) forget(scene);
      };
      field().addEventListener("input", () => {
        type();
        host.play();
      });
      field().addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && $("[data-act=check]", root).click());
      // Wiped off the last board, or on another page: it goes from the pass as well, or the next check would bring it back.
      onForget(scene, () => {
        if (scene.example) return;
        [said, missing] = ["", false];
        field().value = "";
        scene.own(blank());
        host.refresh();
      });
      // A browser may keep what stood in the field when the page is loaded again.
      if (field().value) type();
    },
  };
}
