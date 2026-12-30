// Controls of the home page. With reduced motion there is no big board: the picture beside each text is redrawn instead.
import { Frame, toPaths } from "./frame.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, settle, SplashScene, TASK_AT, launch, type Scene } from "./scenes.ts";
import { mountStage, type Stage } from "./stage.ts";

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let calm = reduced.matches;
const move = (el: Element, frames: Keyframe[], duration: number) => {
  if (!calm) el.animate(frames, { duration, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
};

const splash = new SplashScene();
const gate = new GateScene();
const hash = new HashScene();
const queue = new QueueScene();
const sessions = new SessionsScene();
const scenes: Scene[] = [splash, gate, hash, queue, sessions];
const blocks = [...document.querySelectorAll<HTMLElement>("[data-block]")];
const panel = (i: number) => blocks[i + 1]!;
const NUMBER = /(\d(?:[\d,.]*\d)?)/;
const words = new Map<number, string>();
/**
 * Writes a result. A new sentence lights up together with the board; when only its numbers move, only they do.
 * The session counter runs too fast for that.
 */
const say = (i: number, text: string) => {
  const out = $("output", panel(i));
  if (out.textContent === text) return;
  const parts = text.split(NUMBER);
  const sentence = parts.filter((_, n) => n % 2 === 0).join("#");
  const first = !words.has(i);
  if (words.get(i) !== sentence) {
    words.set(i, sentence);
    out.replaceChildren(...parts.map((part, n) => (n % 2 ? Object.assign(document.createElement("span"), { textContent: part }) : part)));
    if (!first) move(out, [{ boxShadow: "inset 100vw 0 0 var(--flash)" }, { boxShadow: "inset 0 0 0 var(--flash)" }], 650);
    return;
  }
  out.querySelectorAll("span").forEach((span, n) => {
    const value = parts[n * 2 + 1]!;
    if (span.textContent === value) return;
    span.textContent = value;
    if (scenes[i] === queue) move(span, [{ transform: "translateY(-0.35em)", opacity: 0.3 }, { transform: "none", opacity: 1 }], 220);
  });
};

let stage: Stage | null = null;

// ---------------------------------------------------------------- what each scene says

/** Follows the job that the last kill interrupted. */
function lastCut() {
  const { cut, limit } = queue.queue;
  if (!cut) return "워커를 하나 꺼 보세요. 처리하던 작업이 어디로 가는지 여기에 적습니다.";
  const { job, worker } = cut;
  const name = (n: number) => `워커 ${["1이", "2가", "3이"][n]}`;
  const added = queue.added ? `작업 ${queue.added}개를 새로 넣었습니다. ` : "";
  switch (queue.queue.where(job)) {
    case "returning":
      return `${added}${name(worker)} 작업 ${job.id}번을 처리하다 꺼졌습니다. 이 작업을 ${job.deliveries < limit ? "대기열" : "실패 큐"}로 옮깁니다.`;
    case "waiting":
      return `${added}작업 ${job.id}번이 대기열로 돌아와, 다음 워커를 기다립니다.`;
    case "running":
      return `${added}${name(job.worker)} 작업 ${job.id}번을 다시 받아 처리합니다(${job.deliveries}번째 전달).`;
    case "done":
      return `${added}작업 ${job.id}번은 워커가 ${job.cuts}번 꺼지는 바람에 끊겼지만, ${name(job.worker)} 다시 받아 끝냈습니다(전달 ${job.deliveries}번).`;
    case "failed":
      return `${added}작업 ${job.id}번은 전달 ${job.deliveries}번을 다 써서 실패 큐로 갔습니다. 작업에는 잘못이 없었고, 워커가 ${job.cuts}번 꺼졌을 뿐입니다.`;
  }
}

const report = [
  () => {
    if (splash.clock < Math.max(TASK_AT, launch(splash.callbackAt, splash.fixed).homeAt ?? 0)) return "앱을 켜는 중입니다.";
    if (splash.callbackAt <= TASK_AT) return "열렸습니다. 네트워크 신호가 먼저 와서 초기화가 제때 실행됐습니다.";
    return splash.fixed
      ? "열렸습니다. 신호가 늦게 왔지만, 온 뒤에 초기화를 다시 실행했습니다."
      : "멈췄습니다. 신호가 오기 전에 확인해서 초기화를 건너뛰었고, 신호가 온 뒤에도 다시 실행하지 않았습니다.";
  },
  () => {
    const { entered, toStore, held, walkers } = gate;
    if (gate.lookup === "ok") return `${walkers.length}명 중 ${entered}명이 들어갔고, 최소 버전보다 낮은 ${toStore}명은 스토어로 갔습니다.`;
    return gate.failOpen
      ? `조회는 실패했지만 ${walkers.length}명 중 ${entered}명이 들어갔습니다. 버전은 다음에 켤 때 다시 확인합니다.`
      : `조회가 실패했을 뿐인데 ${held}명이 막혔습니다. 최신 버전을 쓰는 사람도 들어가지 못합니다.`;
  },
  () =>
    hash.same
      ? "응답은 200이고, 해시도 같습니다. 배포 성공입니다."
      : `응답은 200이지만, 해시 256비트 중 ${hash.distance}비트가 다릅니다. 배포 실패입니다.`,
  () => {
    const { accepted, done, failed, lost, waiting, running, orphans } = queue.queue;
    return `접수 ${accepted}, 완료 ${done.length}, 처리 중 ${running}, 대기 ${waiting.length}, 되찾는\u00a0중\u00a0${orphans.length}, 실패\u00a0큐\u00a0${failed.length}, 유실\u00a0${lost}\n${lastCut()}`;
  },
  () => {
    const { finished, failures } = sessions;
    const count = `${finished.toLocaleString("ko-KR")}번 실행, 실패 ${failures}번`;
    if (sessions.clock < 1) return count;
    return `${count}. ${failures ? `실패율은 ${((failures / finished) * 100).toFixed(2)}%입니다.` : "모두 통과했습니다."}`;
  },
];
const refresh = (i: number) => say(i, report[i]!());

/** Scenes the visitor changed and that are still running. A screen reader hears only how they end. */
const touched = new Set<number>();
/** The scenes that have begun, by coming up on the board or by a press before that. */
const begun = new Set<number>();
const settled = (i: number) => {
  if (touched.delete(i)) $("[data-done]", panel(i)).textContent = report[i]!();
};

// ---------------------------------------------------------------- still pictures

const stills = new Map<number, { timer: number }>();
function redraw(i: number) {
  const svg = $<SVGSVGElement>("svg.still", panel(i));
  const frame = new Frame();
  scenes[i]!.draw(frame);
  const paths = toPaths(frame);
  for (const [face, d] of Object.entries({ ...paths, hole: paths.alert })) $(`.${face}`, svg).setAttribute("d", d);
  refresh(i);
}

/** Runs scene `i` from its current state, on the big board or in its own picture. */
function play(i: number) {
  touched.add(i);
  begun.add(i);
  if (stage) {
    stage.play();
    refresh(i);
    return;
  }
  clearInterval(stills.get(i)?.timer);
  // With reduced motion only the story of an interrupted job keeps time, and its picture changes only when the job moves on.
  const live = !calm || (scenes[i] === queue && queue.chapter !== "");
  if (!live) settle(scenes[i]!);
  redraw(i);
  if (!live) return settled(i);
  const every = 0.06;
  let shown = queue.chapter;
  const timer = window.setInterval(() => {
    const running = scenes[i]!.step(every);
    if (!calm || !running || queue.chapter !== shown) redraw(i);
    shown = queue.chapter;
    if (running) return;
    clearInterval(timer);
    settled(i);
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
  const read = () => {
    splash.callbackAt = Number(range.value);
    splash.fixed = chosen(root, "splash-code") === "fixed";
    range.setAttribute("aria-valuetext", splash.callbackAt <= TASK_AT ? "시작 화면이 확인하기 전" : "시작 화면이 확인한 뒤");
  };
  const start = () => {
    read();
    splash.restart();
    play(0);
  };
  range.addEventListener("input", () => {
    read();
    splash.finish();
    play(0);
  });
  choose(root, "splash-code", start);
  $("[data-act=launch]", root).addEventListener("click", start);
  read();
}
{
  const root = panel(1);
  const read = () => {
    gate.lookup = chosen(root, "lookup") === "failed" ? "failed" : "ok";
    gate.failOpen = chosen(root, "rule") === "open";
  };
  const start = () => {
    read();
    gate.restart();
    play(1);
  };
  choose(root, "lookup", start);
  choose(root, "rule", start);
  read();
}

const sha256 = async (data: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", data));
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
{
  const root = panel(2);
  const built = $("[data-built]", root).textContent!;
  const field = $<HTMLInputElement>("input[type=text]", root);
  const read = async () => {
    const encode = new TextEncoder();
    [hash.built, hash.served] = await Promise.all([sha256(encode.encode(built)), sha256(encode.encode(field.value))]);
  };
  const update = async () => {
    await read();
    play(2);
  };
  field.addEventListener("input", update);
  $("[data-act=same]", root).addEventListener("click", () => {
    field.value = built;
    update();
  });
  read().then(() => (stage ? refresh(2) : redraw(2)));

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
      // Cloudflare adds /cdn-cgi/ files itself. Any other file that the list lacks comes from another build, so it counts as wrong.
      const paths = [...new Set(["/", ...used])].filter((p) => p !== "/build-hashes.json" && !p.startsWith("/cdn-cgi/"));
      const wrong: string[] = [];
      for (const path of paths) if (!manifest[path] || hex(await sha256(await (await get(path)).arrayBuffer())) !== manifest[path]) wrong.push(path);
      result.textContent = wrong.length
        ? `파일 ${paths.length}개 중 ${wrong.length}개가 지금 배포된 빌드의 것이 아닙니다: ${wrong.join(", ")}`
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
    if (queue.kill(n)) play(3);
  };
  root.querySelectorAll<HTMLElement>("[data-kill]").forEach((b) => b.addEventListener("click", () => kill(Number(b.dataset.kill))));
  $("[data-act=add]", root).addEventListener("click", () => {
    queue.more();
    play(3);
  });
  $("[data-act=thrice]", root).addEventListener("click", () => {
    queue.cutThrice();
    play(3);
  });
  // Only later deliveries see a new limit. Nothing that was accepted is thrown away.
  choose(root, "limit", (value) => {
    queue.queue.limit = Number(value);
    if (stage) refresh(3);
    else redraw(3);
  });
  queue.queue.limit = Number(chosen(root, "limit"));
}
{
  const root = panel(4);
  const buttons = [...root.querySelectorAll<HTMLElement>("[data-run]")];
  for (const b of buttons)
    b.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
      sessions.run(b.dataset.run === "fixed");
      play(4);
    });
}

// ---------------------------------------------------------------- the big board

const root = document.documentElement;
const canvas = $<HTMLCanvasElement>("#board");
if (!calm) {
  root.classList.add("live");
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
      // A scene starts over the first time it comes up. Later visits keep what the visitor left, and so does a press that came first.
      if (!begun.has(i)) {
        begun.add(i);
        if (i === 0) splash.restart();
        if (i === 1) gate.restart();
        if (i === 3) queue.restart();
        if (i === 4) sessions.run(false);
      }
      slotLabel(i);
      refresh(i);
    },
    onStep(i, done) {
      refresh(i);
      if (done) settled(i);
    },
    onCell(i, x, y) {
      if (i !== 3) return;
      const n = queue.hit(x, y);
      if (n >= 0 && queue.kill(n)) play(3);
    },
  });
  if (!stage) root.classList.remove("live");
}
function slotLabel(i: number) {
  $("#slot").classList.toggle("pressable", i === 3);
}
function stillPictures() {
  for (const s of [splash, gate, sessions]) settle(s);
  scenes.forEach((_, i) => redraw(i));
}
if (!stage) stillPictures();

// Turned on while the page is open: the board stops at once and the pictures take over where it was.
// Turned off again, the still page stays until the next visit.
reduced.addEventListener("change", () => {
  if (!reduced.matches || calm) return;
  calm = true;
  stage?.stop();
  stage = null;
  root.classList.remove("live");
  $("#draw-tools").hidden = true;
  if (queue.queue.running) settle(queue);
  stillPictures();
});

// ---------------------------------------------------------------- contact

{
  const tools = $("#draw-tools");
  if (stage) tools.hidden = false;
  const [toggle, erase, copy] = ["draw", "erase", "copy"].map((a) => $<HTMLButtonElement>(`[data-act=${a}]`, tools));
  const note = $("[data-note]", tools);
  // A mouse or a keyboard can always draw. A finger needs the switch, or it could not scroll past the board.
  toggle!.hidden = !matchMedia("(any-pointer: coarse)").matches;
  toggle!.addEventListener("click", () => {
    const on = toggle!.getAttribute("aria-pressed") !== "true";
    toggle!.setAttribute("aria-pressed", String(on));
    toggle!.textContent = on ? "그리기 끝내기" : "손가락으로 그리기";
    $("#mail").classList.toggle("drawing", on);
    stage?.touchDraws(on);
  });
  $("#contact .email").addEventListener("click", () => stage?.openMail());
  erase!.addEventListener("click", () => stage?.erase());
  copy!.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(stage!.picture());
      note.textContent = "그림을 글자로 복사했습니다. 메일이나 메신저에 붙여 넣으세요.";
      move(copy!, [{ transform: "scale(0.92)" }, { transform: "scale(1.05)" }, { transform: "none" }], 320);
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
