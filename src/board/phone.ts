// The phone that scanned the QR code of a board. The visitor writes a name here, and every disc of it shows on the board at once.
import { ALERT, Frame, ON, PAPER } from "./frame.ts";
import { ENDS, TOKEN, type FromPhone, type ToPhone } from "./link.ts";
import { blank, onBoard, pack, PAD_COLS, PAD_ROWS, remark, stroke } from "./pad.ts";
import type { Scene } from "./scenes.ts";
import { mountSolo } from "./solo.ts";
import { forget, remember, written } from "./visitor.ts";

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const GRID = { cols: PAD_COLS + 4, rows: PAD_ROWS + 4 };
/** A check takes about three seconds. A board that says nothing for this long has gone, or its computer sleeps. */
const PATIENCE = 12_000;
const JOINED = "보드와 연결됐습니다. 이름을 쓰면 보드에도 함께 나타납니다.";
/** The least time between two pictures of the name, in milliseconds. */
const EVERY = 70;

let name = blank();
let phase: "joining" | "write" | "check" | "done" | "over" = "joining";
let clock = 0;
const scene: Scene & { quick: boolean } = {
  quick: true,
  step(seconds) {
    clock += seconds;
    return phase === "check" ? clock < 4 : phase === "done" && clock < 0.9;
  },
  draw(f: Frame) {
    const edge = phase === "done" ? ON : phase === "over" ? ALERT : PAPER;
    if (phase !== "joining") f.box(0, 0, f.cols, f.rows, edge);
    f.fine = onBoard(name, 2, 2, phase === "done" ? ON : phase === "over" ? ALERT : PAPER);
    if (phase === "check") for (let i = 0; i < 6; i += 1) f.set((Math.floor(clock * 26) + i) % f.cols, f.rows - 1, ON);
    if (phase === "done") for (let y = 0; y < f.rows; y += 1) for (let x = 0; x < f.cols; x += 1) if (Math.abs(Math.hypot(x - f.cols / 2, y - f.rows / 2) - clock * 40) < 1.2 && !f.get(x, y)) f.set(x, y, PAPER);
  },
};

const field = $<HTMLInputElement>("#name");
const buttons = { check: $<HTMLButtonElement>("#check"), clear: $<HTMLButtonElement>("#clear") };
const status = $("#status");
let last: readonly [number, number] | null = null;

const board = mountSolo($<HTMLCanvasElement>("#pad"), scene, {
  step: () => {},
  press: () => {},
  grip: () => ({
    grabs: () => phase === "write",
    drag(x, y, first) {
      if (first && field.value) [name, field.value] = [blank(), ""];
      const at = [x - 2, y - 2] as const;
      stroke(name, first || !last ? at : last, at);
      last = at;
      draw();
    },
    release: () => (last = null),
  }),
}, { grid: GRID, calm: matchMedia("(prefers-reduced-motion: reduce)").matches });

const show = (next: typeof phase, text: string) => {
  [phase, clock] = [next, 0];
  status.textContent = text;
  for (const control of [field, buttons.check, buttons.clear]) control.disabled = next !== "write";
  $("#after").hidden = next !== "done" && next !== "over";
  board?.play();
};

const token = location.pathname.split("/")[2] ?? "";
let ws: WebSocket | null = null;
const say = (t: FromPhone["t"]) => ws?.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ t, name: pack(name) } satisfies FromPhone));
let waiting = 0;
/** Shows the name here at once, and on the board as often as the connection should bear. */
function draw() {
  board?.play();
  waiting ||= window.setTimeout(() => {
    waiting = 0;
    if (phase === "write") say("draw");
  }, EVERY);
}

const ends: Record<number, string> = {
  [ENDS.late]: "이미 썼거나 만료된 QR입니다. 보드에서 새 QR을 띄워 찍어 주세요.",
  [ENDS.cut]: "QR이 바뀌면서 연결이 끊겼습니다. 고치기 전의 앱에서 일어나던 문제입니다. 보드에서 새 QR을 띄우면 다시 해 볼 수 있습니다.",
  [ENDS.time]: "시간이 지나 연결을 마쳤습니다. 보드의 새 QR을 찍으면 다시 할 수 있습니다.",
};
if (TOKEN.test(token)) {
  ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/live/${token}`);
  ws.addEventListener("message", (e) => {
    const { t } = JSON.parse(e.data) as ToPhone;
    if (t === "in") show("write", JOINED);
    if (t !== "done" || phase !== "check") return;
    remember(name);
    show("done", "확인이 끝났습니다. 도중에 QR이 바뀌었지만, 이 휴대폰의 연결은 이어졌습니다. 보드를 보세요.");
  });
  ws.addEventListener("close", (e) => {
    if (phase !== "done" && phase !== "over") show("over", ends[e.code] ?? "보드와 연결이 끝났습니다. 보드에서 새 QR을 띄우면 다시 할 수 있습니다.");
  });
} else show("over", "포트폴리오의 보드에 있는 QR을 찍으면 이 화면이 신분증이 됩니다.");

field.addEventListener("input", () => {
  const text = written(field.value);
  name = text.name;
  status.textContent = remark(field.value, text) || JOINED;
  // An emptied field is as good as the button: no older name stays behind.
  if (!name.includes(1)) forget();
  draw();
});
field.addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && field.blur());
buttons.clear.addEventListener("click", () => {
  [name, field.value] = [blank(), ""];
  forget();
  draw();
});
buttons.check.addEventListener("click", () => {
  if (!name.includes(1)) return void (status.textContent = "먼저 이름을 써 주세요.");
  say("check");
  show("check", "이름을 확인하는 중입니다. 보드를 보세요.");
  setTimeout(() => {
    if (phase !== "check") return;
    show("over", "보드에서 답이 오지 않아 확인을 멈췄습니다. 보드에서 새 QR을 띄우면 다시 할 수 있습니다.");
    ws?.close();
  }, PATIENCE);
});
