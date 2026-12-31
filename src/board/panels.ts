// The controls and the result text of every scene, by the id of its case. The home page and the page of a case share them.
import { AnswerScene, AppScene, DATA, EXAM, IdScene, LANES, MapScene, regions, SCREENS, STEPS, type AnswerPart, type Chapter, type IdPart, type Links, type Question, type Rule, type Tuning } from "./live.ts";
import { PLACES, REGIONS, type Region } from "./korea.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, SplashScene, TASK_AT, launch, type Scene } from "./scenes.ts";
import { sha256, wireSiteCheck } from "./site.ts";
import { OfferScene } from "./story.ts";

export type Host = {
  /** Runs the scene from its current state. */
  play(): void;
  /** Draws it once more as it is. */
  refresh(): void;
};
export type Panel = {
  scene: Scene;
  /** What the board shows, in words. Made from the state of the scene. Only the records of MyD are fixed sentences. */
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
/** The part of the case that is chosen. Only its own controls are there. */
const part = (root: HTMLElement, name: string) => {
  const value = chosen(root, name);
  for (const group of root.querySelectorAll<HTMLElement>("[data-when]")) group.hidden = group.dataset.when !== value;
  return value;
};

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
      if (scene.opening) return `${regions.length}개 지역을 차례로 켜는 중입니다.`;
      if (scene.tuning === "pick") return scene.arrived ? `${heard} 방송이 나옵니다. 앱에서는 이렇게 ${regions.length}개 지역의 방송을 골라 듣습니다.` : `${heard} 방송을 켜는 중입니다.`;
      const where = spot();
      if (!scene.arrived) return "지금 있는 곳의 방송국을 찾는 중입니다.";
      if (scene.home === scene.station) return `${where ? `${where}에서` : `고른 곳은 ${real} 지역입니다. 여기서`} 앱을 켜면 ${heard} 방송이 나옵니다. 맞게 골랐습니다.`;
      return `${where ? `${where}은 ${real}인데,` : `고른 곳은 ${real} 지역인데,`} ${heard} 방송이 나옵니다. 직선거리로는 ${heard} 방송국이 더 가깝기 때문입니다.`;
    },
    start: () => scene.restart(),
    press(x, y) {
      if (!scene.go(x, y)) return false;
      const [name, value] = scene.tuning === "pick" ? ["region", scene.picked] : ["place", spot()];
      for (const input of root.querySelectorAll<HTMLInputElement>(`input[name=${name}]`)) input.checked = input.value === value;
      return true;
    },
    wire(element, host) {
      root = element;
      const read = () => {
        scene.tuning = part(root, "radio-part") as Tuning;
        scene.picked = chosen(root, "region") as Region;
        scene.rule = chosen(root, "rule") as Rule;
        const place = root.querySelector<HTMLInputElement>("input[name=place]:checked")?.value;
        if (place) scene.me = PLACES[place as keyof typeof PLACES];
      };
      for (const name of ["radio-part", "region", "rule", "place"]) choose(root, name, () => {
        read();
        // Only the first look and a return to the choice of regions show all of them once.
        scene.restart(name === "radio-part");
        host.play();
      });
      read();
    },
  };
}

function card(): Panel {
  const scene = new IdScene();
  const { live } = scene;
  let full = false;
  return {
    scene,
    report() {
      if (scene.part === "issue") {
        return scene.steps < STEPS ? `신분증을 발급하는 중입니다. ${STEPS}단계 중 ${scene.steps + 1}단계입니다.` : `${STEPS}단계를 모두 마쳐 신분증이 발급됐습니다. 이제 이 신분증으로 신분을 확인할 수 있습니다.`;
      }
      if (scene.part === "offline") {
        if (!scene.checked) return "신분증으로 증명을 만들어 QR에 담고, 상대 기기가 읽는 중입니다.";
        return scene.changed ? "확인에 실패했습니다. QR에 담긴 증명이 만든 그대로가 아니기 때문입니다." : "증명이 맞는 것을 확인했습니다. 상대 기기는 서버에 묻지 않고 QR에 담긴 증명을 검사했습니다.";
      }
      const { last, running, links } = live.checks;
      if (full && running) return links === "one" ? "연결이 하나뿐이라, 지금 확인이 끝나야 다시 스캔할 수 있습니다." : `이 그림에서는 한 번에 ${LANES}명까지 확인합니다.`;
      if (!last) return "";
      if (last.state === "cut") return "QR이 바뀌면서, 진행 중이던 확인이 끊겼습니다. 하나뿐인 연결을 새 QR이 차지했기 때문입니다.";
      if (running) return last.renewed ? "QR이 바뀌었지만, 먼저 시작한 확인은 기존 연결에서 계속됩니다." : `신분을 확인하는 중입니다${running > 1 ? `(${running}명)` : ""}. 끝나기 전에 QR을 바꿔 보세요.`;
      // Any of them, not only the last: one that began after the change says nothing about it.
      return live.checks.kept ? "QR이 중간에 바뀌었지만, 신분 확인은 정상으로 끝났습니다. 확인마다 연결이 따로 있기 때문입니다." : "QR이 바뀌기 전에 확인이 끝났습니다.";
    },
    start: () => scene.restart(),
    // A check takes its time even with reduced motion, or the QR could never change in the middle of it.
    chapter: () => (scene.part === "renew" && live.checks.running ? `${live.checks.qr}/${live.checks.running}` : ""),
    wire(root, host) {
      const act = (run: () => void) => () => {
        full = false;
        run();
        host.play();
      };
      const read = () => {
        scene.part = part(root, "id-part") as IdPart;
        scene.changed = chosen(root, "proof") === "changed";
        live.checks.links = chosen(root, "links") as Links;
      };
      for (const name of ["id-part", "proof", "links"]) choose(root, name, act(() => {
        read();
        scene.restart();
      }));
      $("[data-act=issue]", root).addEventListener("click", act(() => scene.restart()));
      $("[data-act=scan]", root).addEventListener("click", act(() => (full = !live.scan())));
      $("[data-act=renew]", root).addEventListener("click", act(() => live.renew()));
      read();
    },
  };
}

function reply(): Panel {
  const scene = new AnswerScene();
  return {
    scene,
    counts: true,
    report() {
      if (scene.part === "exam") {
        const { all, outside } = EXAM;
        return scene.tested < all ? `시험 질문 ${all}개 중 ${scene.tested}개를 넣었습니다.` : `샘플 FAQ로 만든 시험 질문 ${all}개에서 모두 기대한 검색 결과가 나왔고, FAQ에 없는 ${outside}개에는 답하지 않았습니다.`;
      }
      if (!scene.over) return "문의에 맞는 근거를 FAQ에서 찾는 중입니다.";
      const { question, answered } = scene;
      if (answered && question === "unknown") return "FAQ에 거의 없는 내용인데도 답이 나갑니다. 기준이 너무 낮습니다.";
      if (answered) return "근거 점수가 기준을 넘었습니다. 찾은 FAQ로 답합니다.";
      if (question === "known") return "FAQ에 답이 있는데도 사람에게 넘깁니다. 기준이 너무 높습니다.";
      return "근거가 기준에 못 미칩니다. 답하지 않고 운영자에게 넘깁니다.";
    },
    start: () => scene.restart(),
    wire(root, host) {
      const range = $<HTMLInputElement>("input[type=range]", root);
      const read = () => {
        scene.part = part(root, "ai-part") as AnswerPart;
        scene.question = chosen(root, "question") as Question;
        scene.line = Number(range.value);
        range.setAttribute("aria-valuetext", `9단계 중 ${range.value}단계`);
      };
      const start = () => {
        read();
        scene.restart();
        host.play();
      };
      choose(root, "ai-part", start);
      choose(root, "question", start);
      $("[data-act=exam]", root).addEventListener("click", start);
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
    mix: () => "Swift 앱 안에 Flutter와 React Native 화면이 있습니다. Flutter 화면에서 돌아와 홈에서 뒤로 가기 스와이프를 하면 화면이 멈췄습니다. 돌아갈 화면이 있을 때만 받게 고쳤습니다.",
    screens: () => {
      const data = scene.source === null ? DATA.join(", ") : DATA[scene.source]!;
      if (scene.screens < SCREENS) return `${data} 데이터를 앱에 연결하는 중입니다.`;
      return `${data} 데이터를 앱에 연결했습니다. 데이터 거래 개편에서는 핵심 화면 ${SCREENS}개를 만들어 서버 API와 연결했습니다.`;
    },
    update: () => "새 iOS가 나온 뒤 실기기로 점검하다가 앱이 시작 화면에서 멈추는 것을 발견했습니다. 고친 버전을 긴급 심사에 제출한 지 8시간 만에 배포했습니다.",
    image: () => "테스트 중에 공지 이미지 한 장이 앱을 종료시키는 것을 발견했습니다. 화면에 맞춰 줄여 읽게 고쳤습니다. 필요한 메모리는 원본 크기면 약 653MB, 393pt·3배율 기기에 맞추면 약 3MB입니다(모두 계산값).",
  };
  return {
    scene,
    report: () => texts[scene.chapter](),
    start: () => scene.restart(),
    wire(root, host) {
      const read = () => {
        scene.chapter = part(root, "chapter") as Chapter;
        const data = Number(chosen(root, "data"));
        scene.source = data < 0 ? null : data;
      };
      for (const name of ["chapter", "data"]) choose(root, name, () => {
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

      wireSiteCheck($<HTMLButtonElement>("[data-act=site]", root), $("[data-site]", root));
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
  "qr-session": card,
  "cs-answer": reply,
  "myd-app": app,
  "ios-26-4": splash,
  "tbn-force-update": gate,
  "web-deploy": hash,
  "queue-lab": queue,
  "sdk-flaky": sessions,
};
