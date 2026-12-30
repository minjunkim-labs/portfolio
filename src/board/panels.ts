// The controls and the result text of every scene, by the id of its case. The home page and the page of a case share them.
import { LANES, AnswerScene, AppScene, MapScene, QrScene, VERSIONS, type Chapter, type Links, type Question, type Rule } from "./live.ts";
import { PLACES, REGIONS } from "./korea.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, SplashScene, TASK_AT, launch, type Scene } from "./scenes.ts";
import { OfferScene } from "./story.ts";

export type Host = {
  /** Runs the scene from its current state. */
  play(): void;
  /** Draws it once more as it is. */
  refresh(): void;
};
export type Panel = {
  scene: Scene;
  /** What the board shows, in words. Made from the state of the scene. Only the four records of MyD are fixed sentences. */
  report?(): string;
  /** From the beginning, when it comes up for the first time. */
  start?(): void;
  /** Changes that keep their own time even with reduced motion. "" when there is none. */
  chapter?(): string;
  /** Its still picture shows the beginning, and the story runs only when the visitor starts it. */
  waits?: boolean;
  /** Numbers that change on their own move a little. */
  counts?: boolean;
  /** A disc of the board was pressed. */
  press?(x: number, y: number): boolean;
  wire(root: HTMLElement, host: Host): void;
};

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode) => root.querySelector<T>(selector)!;
const choose = (root: HTMLElement, name: string, pick: (value: string) => void) => {
  for (const input of root.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) input.addEventListener("change", () => pick(input.value));
};
// The browser may restore form values on reload, so scenes start from what the controls say.
const chosen = (root: HTMLElement, name: string) => $<HTMLInputElement>(`input[name="${name}"]:checked`, root).value;

function offer(): Panel {
  const scene = new OfferScene();
  return {
    scene,
    wire(root, host) {
      const items = [...root.querySelectorAll<HTMLElement>("li")];
      const show = (n: number) => scene.pick(n) && host.play();
      items.forEach((item, n) => {
        for (const type of ["pointerenter", "focusin"]) item.addEventListener(type, () => show(n));
      });
      // While none is pointed at or focused, the one in the middle of the window is being read.
      addEventListener("scroll", () => {
        if (root.querySelector("li:is(:hover, :focus-within)")) return;
        const box = root.getBoundingClientRect();
        if (box.bottom < 0 || box.top > innerHeight) return;
        const far = items.map((item) => {
          const at = item.getBoundingClientRect();
          return Math.abs((at.top + at.bottom) / 2 - innerHeight * 0.55);
        });
        show(far.indexOf(Math.min(...far)));
      }, { passive: true });
    },
  };
}

function region(): Panel {
  const scene = new MapScene();
  const spot = () => Object.entries(PLACES).find(([, at]) => at[0] === scene.me[0] && at[1] === scene.me[1])?.[0];
  let root: HTMLElement;
  return {
    scene,
    report() {
      const [real, heard] = [REGIONS[scene.home].name, REGIONS[scene.station].name];
      const where = spot();
      if (!scene.arrived) return "지금 있는 곳의 방송국을 찾는 중입니다.";
      if (scene.home === scene.station) return `${where ? `${where}에서` : `고른 곳은 ${real} 지역입니다. 여기서`} 앱을 켜면 ${heard} 방송이 나옵니다. 맞게 골랐습니다.`;
      return `${where ? `${where}은 ${real}인데,` : `고른 곳은 ${real} 지역인데,`} ${heard} 방송이 나옵니다. 직선거리로는 ${heard} 방송국이 더 가깝기 때문입니다.`;
    },
    start: () => scene.restart(),
    press(x, y) {
      if (!scene.go(x, y)) return false;
      for (const input of root.querySelectorAll<HTMLInputElement>("input[name=place]")) input.checked = input.value === spot();
      return true;
    },
    wire(element, host) {
      root = element;
      const read = () => {
        scene.rule = chosen(root, "rule") as Rule;
        const place = root.querySelector<HTMLInputElement>("input[name=place]:checked")?.value;
        if (place) scene.me = PLACES[place as keyof typeof PLACES];
      };
      const start = () => {
        read();
        scene.restart();
        host.play();
      };
      choose(root, "rule", start);
      choose(root, "place", start);
      read();
    },
  };
}

function code(): Panel {
  const scene = new QrScene();
  let full = false;
  return {
    scene,
    report() {
      const { last, running, links } = scene.checks;
      if (full && running) return links === "one" ? "연결이 하나뿐이라, 지금 확인이 끝나야 다시 스캔할 수 있습니다." : `이 그림에서는 한 번에 ${LANES}명까지 확인합니다.`;
      if (!last) return "";
      if (last.state === "cut") return "QR이 바뀌면서, 진행 중이던 확인이 끊겼습니다. 하나뿐인 연결을 새 QR이 차지했기 때문입니다.";
      if (running) return last.renewed ? "QR이 바뀌었지만, 먼저 시작한 확인은 자기 연결에서 이어집니다." : `신분을 확인하는 중입니다${running > 1 ? `(${running}명)` : ""}. 끝나기 전에 QR을 바꿔 보세요.`;
      return last.renewed ? "QR이 중간에 바뀌었지만, 확인은 끝까지 끝났습니다. 확인마다 연결이 따로 있기 때문입니다." : "QR이 바뀌기 전에 확인이 끝났습니다.";
    },
    start: () => scene.restart(),
    // A check takes its time even with reduced motion, or the QR could never change in the middle of it.
    chapter: () => (scene.checks.running ? `${scene.checks.qr}/${scene.checks.running}` : ""),
    wire(root, host) {
      const act = (run: () => void) => () => {
        full = false;
        run();
        host.play();
      };
      const read = () => (scene.checks.links = chosen(root, "links") as Links);
      choose(root, "links", act(() => {
        read();
        scene.restart();
      }));
      $("[data-act=scan]", root).addEventListener("click", act(() => (full = !scene.scan())));
      $("[data-act=renew]", root).addEventListener("click", act(() => scene.renew()));
      read();
    },
  };
}

function reply(): Panel {
  const scene = new AnswerScene();
  return {
    scene,
    report() {
      if (!scene.over) return "문의에 맞는 근거를 FAQ에서 찾는 중입니다.";
      const { question, answered } = scene;
      if (answered && question === "unknown") return "FAQ에 거의 없는 내용인데도 답이 나갑니다. 기준이 너무 낮습니다.";
      if (answered) return "근거가 기준을 넘었습니다. 찾은 FAQ로 답합니다.";
      if (question === "known") return "FAQ에 답이 있는데도 사람에게 넘깁니다. 기준이 너무 높습니다.";
      return "근거가 기준에 못 미칩니다. 답하지 않고 운영자에게 넘깁니다.";
    },
    start: () => scene.restart(),
    wire(root, host) {
      const range = $<HTMLInputElement>("input[type=range]", root);
      const read = () => {
        scene.question = chosen(root, "question") as Question;
        scene.line = Number(range.value);
        range.setAttribute("aria-valuetext", `9단계 중 ${range.value}단계`);
      };
      choose(root, "question", () => {
        read();
        scene.restart();
        host.play();
      });
      range.addEventListener("input", () => {
        read();
        scene.finish();
        host.play();
      });
      read();
    },
  };
}

function app(): Panel {
  const scene = new AppScene();
  const texts: Record<Chapter, () => string> = {
    mix: () => "Swift 앱 안에 Flutter와 React Native 화면이 함께 있습니다. 홈에서 뒤로 가기를 밀면 화면이 멈추던 문제는, 돌아갈 화면이 있을 때만 허용하게 고쳤습니다.",
    versions: () => (scene.shipped < VERSIONS ? `${scene.shipped}번째 버전까지 왔습니다.` : `2022년 6월부터 팀에서 iOS ${VERSIONS}개 버전을 출시했습니다. 심사 제출은 대부분 제가 했습니다.`),
    update: () => "새 iOS가 나온 뒤 실기기로 점검하다, 앱이 시작 화면에서 멈추는 것을 발견했습니다. 고친 버전을 긴급 심사에 제출해 8시간 만에 배포했습니다.",
    image: () => "테스트 중에 공지 이미지 한 장이 계산상 653MB로 풀려, 앱이 종료되는 것을 발견했습니다. 화면에 맞게 줄여 풀게 고쳐, 계산상 약 3MB가 됐습니다.",
  };
  return {
    scene,
    report: () => texts[scene.chapter](),
    start: () => scene.restart(),
    wire(root, host) {
      const read = () => (scene.chapter = chosen(root, "chapter") as Chapter);
      choose(root, "chapter", () => {
        read();
        scene.restart();
        host.play();
      });
      read();
    },
  };
}

function splash(): Panel {
  const scene = new SplashScene();
  return {
    scene,
    report() {
      if (scene.clock < Math.max(TASK_AT, launch(scene.callbackAt, scene.fixed).homeAt ?? 0)) return "앱을 켜는 중입니다.";
      if (scene.callbackAt <= TASK_AT) return "열렸습니다. 네트워크 신호가 먼저 와서 초기화가 제때 실행됐습니다.";
      return scene.fixed
        ? "열렸습니다. 신호가 늦게 왔지만, 온 뒤에 초기화를 다시 실행했습니다."
        : "멈췄습니다. 신호가 오기 전에 확인해서 초기화를 건너뛰었고, 신호가 온 뒤에도 다시 실행하지 않았습니다.";
    },
    start: () => scene.restart(),
    wire(root, host) {
      const range = $<HTMLInputElement>("input[type=range]", root);
      const read = () => {
        scene.callbackAt = Number(range.value);
        scene.fixed = chosen(root, "splash-code") === "fixed";
        range.setAttribute("aria-valuetext", scene.callbackAt <= TASK_AT ? "시작 화면이 확인하기 전" : "시작 화면이 확인한 뒤");
      };
      const start = () => {
        read();
        scene.restart();
        host.play();
      };
      range.addEventListener("input", () => {
        read();
        scene.finish();
        host.play();
      });
      choose(root, "splash-code", start);
      $("[data-act=launch]", root).addEventListener("click", start);
      read();
    },
  };
}

function gate(): Panel {
  const scene = new GateScene();
  return {
    scene,
    report() {
      const { entered, toStore, held, walkers } = scene;
      if (scene.lookup === "ok") return `${walkers.length}명 중 ${entered}명이 들어갔고, 최소 버전보다 낮은 ${toStore}명은 스토어로 갔습니다.`;
      return scene.failOpen
        ? `조회는 실패했지만 ${walkers.length}명 중 ${entered}명이 들어갔습니다. 버전은 다음에 켤 때 다시 확인합니다.`
        : `조회가 실패했을 뿐인데 ${held}명이 막혔습니다. 최신 버전을 쓰는 사람도 들어가지 못합니다.`;
    },
    start: () => scene.restart(),
    wire(root, host) {
      const read = () => {
        scene.lookup = chosen(root, "lookup") === "failed" ? "failed" : "ok";
        scene.failOpen = chosen(root, "rule") === "open";
      };
      const start = () => {
        read();
        scene.restart();
        host.play();
      };
      choose(root, "lookup", start);
      choose(root, "rule", start);
      read();
    },
  };
}

const sha256 = async (data: BufferSource) => new Uint8Array(await crypto.subtle.digest("SHA-256", data));
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
function hash(): Panel {
  const scene = new HashScene();
  let ready = false;
  return {
    scene,
    report: () =>
      !ready
        ? ""
        : scene.same
        ? "응답은 200이고, 해시도 같습니다. 배포 성공입니다."
        : `응답은 200이지만, 해시 256비트 중 ${scene.distance}비트가 다릅니다. 배포 실패입니다.`,
    wire(root, host) {
      const built = $("[data-built]", root).textContent!;
      const field = $<HTMLInputElement>("input[type=text]", root);
      const read = async () => {
        const encode = new TextEncoder();
        [scene.built, scene.served] = await Promise.all([sha256(encode.encode(built)), sha256(encode.encode(field.value))]);
        ready = true;
      };
      const update = async () => {
        await read();
        host.play();
      };
      field.addEventListener("input", update);
      $("[data-act=same]", root).addEventListener("click", () => {
        field.value = built;
        update();
      });
      read().then(() => host.refresh());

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
          const paths = [...new Set([location.pathname, ...used])].filter((p) => p !== "/build-hashes.json" && !p.startsWith("/cdn-cgi/"));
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
    },
  };
}

function queue(): Panel {
  const scene = new QueueScene();
  /** Follows the job that the last kill interrupted. */
  const lastCut = () => {
    const { cut, limit } = scene.queue;
    if (!cut) return "워커를 하나 꺼 보세요. 처리하던 작업이 어디로 가는지 여기에 적습니다.";
    const { job, worker } = cut;
    const name = (n: number) => `워커 ${["1이", "2가", "3이"][n]}`;
    const added = scene.added ? `작업 ${scene.added}개를 새로 넣었습니다. ` : "";
    switch (scene.queue.where(job)) {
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
  };
  return {
    scene,
    counts: true,
    waits: true,
    report() {
      const { accepted, done, failed, lost, waiting, running, orphans } = scene.queue;
      return `접수 ${accepted}, 완료 ${done.length}, 처리 중 ${running}, 대기 ${waiting.length}, 되찾는\u00a0중\u00a0${orphans.length}, 실패\u00a0큐\u00a0${failed.length}, 유실\u00a0${lost}\n${lastCut()}`;
    },
    start: () => scene.restart(),
    chapter: () => scene.chapter,
    press(x, y) {
      const n = scene.hit(x, y);
      return n >= 0 && scene.kill(n);
    },
    wire(root, host) {
      root.querySelectorAll<HTMLElement>("[data-kill]").forEach((b) => b.addEventListener("click", () => scene.kill(Number(b.dataset.kill)) && host.play()));
      $("[data-act=add]", root).addEventListener("click", () => {
        scene.more();
        host.play();
      });
      $("[data-act=thrice]", root).addEventListener("click", () => {
        scene.cutThrice();
        host.play();
      });
      // Only later deliveries see a new limit. Nothing that was accepted is thrown away.
      choose(root, "limit", (value) => {
        scene.queue.limit = Number(value);
        host.refresh();
      });
      scene.queue.limit = Number(chosen(root, "limit"));
    },
  };
}

function sessions(): Panel {
  const scene = new SessionsScene();
  return {
    scene,
    report() {
      const { finished, failures } = scene;
      const count = `${finished.toLocaleString("ko-KR")}번 실행, 실패 ${failures}번`;
      if (scene.clock < 1) return count;
      return `${count}. ${failures ? `실패율은 ${((failures / finished) * 100).toFixed(2)}%입니다.` : "모두 통과했습니다."}`;
    },
    start: () => scene.run(false),
    wire(root, host) {
      const buttons = [...root.querySelectorAll<HTMLElement>("[data-run]")];
      for (const b of buttons)
        b.addEventListener("click", () => {
          for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
          scene.run(b.dataset.run === "fixed");
          host.play();
        });
    },
  };
}

export const panels: Record<string, () => Panel> = {
  offer,
  "tbn-app": region,
  "qr-session": code,
  "cs-answer": reply,
  "myd-app": app,
  "ios-26-4": splash,
  "tbn-force-update": gate,
  "web-deploy": hash,
  "queue-lab": queue,
  "sdk-flaky": sessions,
};
