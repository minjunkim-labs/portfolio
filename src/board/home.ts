// Controls of the home page. With reduced motion there is no big board: the picture beside each text is redrawn instead.
import { Frame, toPaths } from "./frame.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, settle, SplashScene, TASK_AT, launch, type Scene } from "./scenes.ts";
import { mountStage, type Stage } from "./stage.ts";

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const splash = new SplashScene();
const gate = new GateScene();
const hash = new HashScene();
const queue = new QueueScene();
const sessions = new SessionsScene();
const scenes: Scene[] = [splash, gate, hash, queue, sessions];
const blocks = [...document.querySelectorAll<HTMLElement>("[data-block]")];
const panel = (i: number) => blocks[i + 1]!;
const say = (i: number, text: string) => {
  const out = $("output", panel(i));
  if (out.textContent !== text) out.textContent = text;
};

let stage: Stage | null = null;

// ---------------------------------------------------------------- what each scene says

const report = [
  () => {
    if (splash.clock < Math.max(TASK_AT, launch(splash.callbackAt, splash.fixed).homeAt ?? 0)) return "앱을 켜는 중입니다.";
    if (splash.callbackAt <= TASK_AT) return "열렸습니다. 네트워크 확인이 먼저 와서 초기화가 제때 실행됐습니다.";
    return splash.fixed
      ? "열렸습니다. 확인이 늦게 왔지만, 온 뒤에 초기화를 다시 실행했습니다."
      : "멈췄습니다. 확인이 오기 전이라 초기화를 건너뛰었고, 확인이 온 뒤에도 다시 실행하지 않았습니다.";
  },
  () => {
    const { entered, toStore, held } = gate;
    if (gate.lookup === "ok") return `15명 중 ${entered}명이 들어갔고, 최소 버전보다 낮은 ${toStore}명은 스토어로 갔습니다.`;
    return gate.failOpen
      ? `조회는 실패했지만 15명 중 ${entered}명이 들어갔습니다. 버전은 다음에 켤 때 다시 확인합니다.`
      : `조회가 실패했을 뿐인데 ${held}명이 막혔습니다. 최신 버전을 쓰는 사람도 들어가지 못합니다.`;
  },
  () =>
    hash.same
      ? "응답은 200이고, 해시도 같습니다. 배포 성공입니다."
      : `응답은 200이지만, 해시 256비트 중 ${hash.distance}비트가 다릅니다. 배포 실패입니다.`,
  () => {
    const { accepted, done, failed, lost, waiting, running, orphans } = queue.queue;
    return `접수 ${accepted}, 완료 ${done.length}, 처리 중 ${running}, 대기 ${waiting.length + orphans.length}, 실패\u00a0큐\u00a0${failed.length}, 유실\u00a0${lost}`;
  },
  () =>
    sessions.clock < 1
      ? `${sessions.finished.toLocaleString("ko-KR")}번 실행, 실패 ${sessions.failures}번`
      : `2,400번 실행, 실패 ${sessions.failures}번. ${sessions.fixed ? "모두 통과했습니다." : "실패율은 0.63%입니다."}`,
];
const refresh = (i: number) => say(i, report[i]!());

// ---------------------------------------------------------------- still pictures

const stills = new Map<number, { timer: number }>();
function redraw(i: number) {
  const svg = $<SVGSVGElement>("svg.still", panel(i));
  const frame = new Frame();
  scenes[i]!.draw(frame);
  const paths = toPaths(frame);
  for (const [face, d] of Object.entries(paths)) $(`.${face}`, svg).setAttribute("d", d);
  refresh(i);
}

/** Runs scene `i` from its current state, on the big board or in its own picture. */
function play(i: number) {
  if (stage) {
    stage.play();
    refresh(i);
    return;
  }
  clearInterval(stills.get(i)?.timer);
  // With reduced motion only the queue keeps time: killing a worker needs one that is busy.
  const live = !calm || scenes[i] === queue;
  if (!live) settle(scenes[i]!);
  redraw(i);
  if (!live) return;
  const every = calm ? 0.4 : 0.06;
  const timer = window.setInterval(() => {
    if (!scenes[i]!.step(every)) clearInterval(timer);
    redraw(i);
  }, every * 1000);
  stills.set(i, { timer });
}

// ---------------------------------------------------------------- controls

const choose = (root: HTMLElement, name: string, pick: (value: string) => void) => {
  for (const input of root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.addEventListener("change", () => pick(input.value));
};
// The browser may restore form values on reload, so scenes start from what the controls say.
const chosen = (root: HTMLElement, name: string) => $<HTMLInputElement>(`input[name="${name}"]:checked`, root).value;

{
  const root = panel(0);
  const range = $<HTMLInputElement>("input[type=range]", root);
  const start = () => {
    splash.callbackAt = Number(range.value);
    range.setAttribute("aria-valuetext", splash.callbackAt <= TASK_AT ? "시작 화면이 확인하기 전" : "시작 화면이 확인한 뒤");
    splash.fixed = chosen(root, "splash-code") === "fixed";
    splash.restart();
    play(0);
  };
  range.addEventListener("input", start);
  choose(root, "splash-code", start);
  $("[data-act=launch]", root).addEventListener("click", start);
  splash.callbackAt = Number(range.value);
  splash.fixed = chosen(root, "splash-code") === "fixed";
}
{
  const root = panel(1);
  const start = () => {
    gate.lookup = chosen(root, "lookup") === "failed" ? "failed" : "ok";
    gate.failOpen = chosen(root, "rule") === "open";
    gate.restart();
    play(1);
  };
  choose(root, "lookup", start);
  choose(root, "rule", start);
  gate.lookup = chosen(root, "lookup") === "failed" ? "failed" : "ok";
  gate.failOpen = chosen(root, "rule") === "open";
}

const sha256 = async (data: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", data));
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
{
  const root = panel(2);
  const built = $("[data-built]", root).textContent!;
  const field = $<HTMLInputElement>("input[type=text]", root);
  const update = async () => {
    const encode = new TextEncoder();
    [hash.built, hash.served] = await Promise.all([sha256(encode.encode(built)), sha256(encode.encode(field.value))]);
    play(2);
  };
  field.addEventListener("input", update);
  $("[data-act=same]", root).addEventListener("click", () => {
    field.value = built;
    update();
  });
  update();

  // The same check on this very site: the build wrote down the hash of every file it made (see astro.config.mjs).
  const button = $<HTMLButtonElement>("[data-act=site]", root);
  const result = $("[data-site]", root);
  button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "이 페이지의 파일을 다시 받아 비교하는 중입니다.";
    try {
      const get = async (path: string) => {
        const response = await fetch(path, { cache: "no-store" });
        if (!response.ok) throw new Error(`${path} ${response.status}`);
        return response;
      };
      const manifest: Record<string, string> = await (await get("/build-hashes.json")).json();
      const used = performance.getEntriesByType("resource").map((e) => new URL(e.name)).filter((u) => u.origin === location.origin).map((u) => u.pathname);
      const paths = [...new Set(["/", ...used])].filter((p) => manifest[p]);
      const wrong: string[] = [];
      for (const path of paths) if (hex(await sha256(await (await get(path)).arrayBuffer())) !== manifest[path]) wrong.push(path);
      result.textContent = wrong.length
        ? `파일 ${paths.length}개 중 ${wrong.length}개가 빌드할 때와 다릅니다: ${wrong.join(", ")}`
        : `이 페이지가 쓰는 파일 ${paths.length}개를 다시 받았고, 모두 빌드할 때 적어 둔 해시와 같습니다.`;
    } catch (error) {
      result.textContent = "비교하지 못했습니다. 파일을 다시 받다가 실패했습니다.";
      console.warn(error);
    }
    button.disabled = false;
  });
}
{
  const root = panel(3);
  const kill = (n: number) => {
    if (queue.queue.kill(n)) play(3);
  };
  root.querySelectorAll<HTMLElement>("[data-kill]").forEach((b) => b.addEventListener("click", () => kill(Number(b.dataset.kill))));
  $("[data-act=add]", root).addEventListener("click", () => {
    if (queue.queue.accepted >= 57) queue.restart();
    else queue.queue.add(9);
    play(3);
  });
  choose(root, "limit", (value) => {
    queue.restart(Number(value));
    play(3);
  });
  queue.restart(Number(chosen(root, "limit")));
}
{
  const root = panel(4);
  root.querySelectorAll<HTMLElement>("[data-run]").forEach((b) =>
    b.addEventListener("click", () => {
      sessions.run(b.dataset.run === "fixed");
      play(4);
    }),
  );
}

// ---------------------------------------------------------------- the big board

const root = document.documentElement;
const canvas = $<HTMLCanvasElement>("#board");
if (!calm) {
  root.classList.add("live");
  const seen = new Set<number>();
  stage = mountStage({
    canvas,
    hero: $("#hero"),
    face: $("#hero-face"),
    heroText: [...document.querySelectorAll<HTMLElement>(".hero-fade")],
    slot: $("#slot"),
    blocks,
    mail: $("#mail"),
    scenes,
    onScene(i) {
      // A scene starts over the first time it comes up; later visits keep what the visitor left.
      if (!seen.has(i)) {
        seen.add(i);
        if (i === 0) splash.restart();
        if (i === 1) gate.restart();
        if (i === 3) queue.restart();
        if (i === 4) sessions.run(false);
      }
      slotLabel(i);
      refresh(i);
    },
    onStep: refresh,
    onCell(i, x, y) {
      if (i !== 3) return;
      const n = queue.hit(x, y);
      if (n >= 0 && queue.queue.kill(n)) play(3);
    },
  });
  if (!stage) root.classList.remove("live");
}
function slotLabel(i: number) {
  $("#slot").classList.toggle("pressable", i === 3);
}
if (!stage) {
  for (const s of [splash, gate, sessions]) settle(s);
  scenes.forEach((_, i) => redraw(i));
}

// ---------------------------------------------------------------- contact

{
  const tools = $("#draw-tools");
  if (stage) tools.hidden = false;
  const [toggle, erase, copy] = ["draw", "erase", "copy"].map((a) => $<HTMLButtonElement>(`[data-act=${a}]`, tools));
  const note = $("[data-note]", tools);
  const start = (on: boolean) => {
    toggle!.setAttribute("aria-pressed", String(on));
    $("#mail").classList.toggle("drawing", on);
    erase!.hidden = copy!.hidden = !on;
    note.textContent = on ? "보드 위에서 끌면 그려집니다. 그린 그림은 글자로 복사해 메일에 붙일 수 있습니다." : "";
    stage?.draw(on);
  };
  toggle!.addEventListener("click", () => start(toggle!.getAttribute("aria-pressed") !== "true"));
  // A mouse can draw and scroll at once. A finger cannot, so touch screens keep the switch.
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    toggle!.hidden = true;
    start(true);
  }
  $("#contact .email").addEventListener("click", () => stage?.openMail());
  erase!.addEventListener("click", () => stage?.erase());
  copy!.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(stage!.picture());
      note.textContent = "그림을 글자로 복사했습니다. 메일이나 메신저에 붙여 넣으세요.";
    } catch {
      note.textContent = "복사하지 못했습니다. 브라우저가 클립보드를 막았습니다.";
    }
  });
}

// ---------------------------------------------------------------- small pictures

if (stage) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      const paths = target.querySelectorAll<SVGPathElement>(".turn");
      const wait = Math.min(28, 900 / paths.length);
      paths.forEach((path, i) => {
        path.style.transitionDelay = path.style.animationDelay = `${Math.round(i * wait)}ms`;
      });
      target.classList.add("seen");
      seen.unobserve(target);
    }
  }, { threshold: 0.4 });
  for (const svg of document.querySelectorAll("[data-dots]")) seen.observe(svg);
}
