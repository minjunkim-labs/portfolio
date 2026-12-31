// The controls and the result text of every scene, by the id of its case. The home page and the page of a case share them.
import { AnswerScene, AppScene, BorderScene, DATA, EXAM, EXAMPLES, LocalScene, regionAt, type AnswerPart, type Chapter, type Rule } from "./live.ts";
import { card } from "./card.ts";
import { issue } from "./issue.ts";
import { REGIONS, STOPS, type Region } from "./korea.ts";
import { $, choose, chosen, part, type Host, type Panel } from "./panel.ts";
import { HOURS } from "./revive.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, SplashScene, TASK_AT, launch } from "./scenes.ts";
import { sha256, wireSiteCheck } from "./site.ts";
import { OfferScene } from "./story.ts";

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

/** 「제주로」, 「충남으로」: the ending depends on the last letter of the name. */
const toward = (name: string) => `${name}${[0, 8].includes((name.charCodeAt(name.length - 1) - 0xac00) % 28) ? "로" : "으로"}`;

/** What both scenes with a car have in common: the regions to drive to, and a hand on the car. `report` tells where it stands. */
function drive(scene: LocalScene | BorderScene, report: () => string, wire: (root: HTMLElement, host: Host) => void = () => {}): Panel {
  let root: HTMLElement;
  /** The controls say where the car is, or where it is driving to. */
  const mark = () => {
    const region = regionAt(...scene.goal);
    for (const input of root.querySelectorAll<HTMLInputElement>("input[name=place]")) input.checked = input.value === region;
  };
  return {
    scene,
    report: () => (scene.drives ? `${toward(REGIONS[regionAt(...scene.goal)!].name)} 이동하는 중입니다.` : report()),
    start() {
      scene.restart();
      mark();
    },
    // The browser may have brought back an older choice.
    rest: mark,
    press(x, y) {
      if (!scene.go(x, y)) return false;
      mark();
      return true;
    },
    grip: {
      grabs: (x, y) => scene.grabs(x, y),
      drag(x, y) {
        scene.drag(x, y);
        mark();
      },
      release() {
        if (scene instanceof BorderScene) scene.release();
        // The map may have gone on under a hand that rested.
        mark();
      },
    },
    wire(element, host) {
      root = element;
      choose(root, "place", () => {
        scene.driven = true;
        scene.drive(STOPS[chosen(root, "place") as Region]);
        host.play();
      });
      wire(root, host);
    },
  };
}
function local(): Panel {
  const scene = new LocalScene();
  return drive(scene, () => `지금은 ${REGIONS[scene.region].name} 지역입니다. 기본 방송국, 푸시 알림, 제보 전화가 모두 ${REGIONS[scene.region].name}에 맞춰졌습니다.`);
}
function border(): Panel {
  const scene = new BorderScene();
  const report = () => {
    const [real, heard] = [REGIONS[scene.home].name, REGIONS[scene.station].name];
    const [x, y] = scene.me;
    // The one place that the page tells about.
    const cheonan = x === STOPS.C[0] && y === STOPS.C[1];
    if (scene.home !== scene.station) return `${cheonan ? "천안은 충남인데," : `지금 ${real} 지역인데,`} ${heard} 방송이 나옵니다. 직선거리로는 ${heard} 방송국이 더 가깝기 때문입니다.`;
    return `${cheonan ? "천안에서" : `지금 ${real} 지역입니다. 여기서`} 앱을 켜면 ${heard} 방송이 나옵니다. ${scene.rule === "border" ? "시·도 경계로 찾아 맞게 골랐습니다." : "여기서는 가장 가까운 방송국이 이 지역 방송국입니다."}`;
  };
  return drive(scene, report, (root, host) => {
    scene.rule = chosen(root, "rule") as Rule;
    choose(root, "rule", (value) => {
      scene.rule = value as Rule;
      scene.change();
      host.play();
    });
  });
}

function reply(): Panel {
  const scene = new AnswerScene();
  let root: HTMLElement;
  const mark = () => {
    const range = $<HTMLInputElement>("input[type=range]", root);
    range.value = String(scene.line);
    range.setAttribute("aria-valuetext", `10점 만점에 ${scene.line}점`);
  };
  return {
    scene,
    counts: true,
    report() {
      if (scene.part === "exam") {
        const { all, outside } = EXAM;
        return scene.tested < all ? `운영 전 시험 질문 ${all}개 중 ${scene.tested}개를 넣었습니다.` : `운영하기 전에 질문 ${all}개로 시험했습니다. FAQ에 답이 있는 ${all - outside}개는 맞는 FAQ를 찾았고, 답이 없는 ${outside}개에는 답하지 않았습니다.`;
      }
      const { answered, wrong, needless } = scene.split;
      if (!scene.over) return "예시 질문 30개가 들어오는 중입니다.";
      if (wrong) return `FAQ에 답이 없는 질문 ${wrong}개에도 AI가 답합니다. 기준이 너무 낮습니다.`;
      if (needless) return `FAQ에 답이 있는 질문 ${needless}개까지 사람에게 넘깁니다. 기준이 너무 높습니다.`;
      return `FAQ에 답이 있는 질문 ${answered.length}개에는 답하고, 답이 없는 ${EXAMPLES.length - answered.length}개는 사람에게 넘깁니다. 이 예시에서는 맞게 나눴습니다.`;
    },
    start: () => scene.restart(),
    grip: {
      grabs: (x, y) => scene.grabs(x, y),
      drag(_, y) {
        scene.drag(y);
        mark();
      },
    },
    wire(element, host) {
      root = element;
      const range = $<HTMLInputElement>("input[type=range]", root);
      const start = () => {
        scene.part = part(root, "ai-part") as AnswerPart;
        scene.restart();
        host.play();
      };
      choose(root, "ai-part", start);
      $("[data-act=exam]", root).addEventListener("click", start);
      range.addEventListener("input", () => {
        scene.put(Number(range.value));
        mark();
        host.play();
      });
      scene.part = part(root, "ai-part") as AnswerPart;
      mark();
    },
  };
}

function app(): Panel {
  const scene = new AppScene();
  let root: HTMLElement;
  /** The controls say what the board shows. */
  const mark = () => {
    const { revive } = scene;
    for (const input of root.querySelectorAll<HTMLInputElement>("input[name=data]")) input.checked = scene.has(Number(input.value));
    const range = $<HTMLInputElement>("input[type=range]", root);
    range.value = String(revive.hour);
    range.setAttribute("aria-valuetext", `${revive.hour}시간, ${revive.open ? "앱이 열림" : "앱이 멈춰 있음"}`);
  };
  const texts: Record<Chapter, () => string> = {
    trade: () => {
      if (scene.sent !== null) return `${DATA[scene.sent]} 데이터를 기업에 보내는 중입니다.`;
      const names = scene.given.map((i) => DATA[i]).join(", ");
      const left = DATA.length - scene.given.length;
      if (!names) return "아직 제공한 데이터가 없습니다. 제공할 데이터를 골라 보세요.";
      // The points are still on their way.
      if (scene.paid < scene.given.length) return `${names} 데이터를 기업에 제공했습니다. 포인트가 들어오는 중입니다.`;
      if (left) return `${names} 데이터를 기업에 제공하고 포인트를 받았습니다. 남은 ${left}종도 골라 보세요.`;
      return `${names} 데이터를 모두 제공하고 포인트를 받았습니다. 실제 앱에서는 이 거래의 핵심 화면 6개를 만들고 서버 API와 연결했습니다.`;
    },
    update: () => {
      const { hour, open } = scene.revive;
      if (open) return `긴급 심사에 제출한 지 ${HOURS}시간 만에 고친 버전을 배포했습니다. 네트워크 신호가 늦게 오면 멈추던 앱을, 신호가 온 뒤에 이어서 시작하게 고쳤습니다.`;
      const since = hour ? `고친 버전을 긴급 심사에 제출하고 ${hour}시간이 지났습니다.` : "고친 버전을 긴급 심사에 막 제출했습니다.";
      return `iOS 26.4가 나온 뒤 앱이 시작 화면에서 멈췄습니다. ${since} 배포될 때까지 시간을 옮겨 보세요.`;
    },
    image: () => "크기가 너무 큰 공지 이미지 한 장이 앱을 강제 종료시켰습니다. 원본 그대로 읽으면 메모리가 약 653MB 필요했습니다. 화면에 맞춰 줄여 읽게 고쳐, 이제 약 3MB면 됩니다.",
  };
  return {
    scene,
    report: () => texts[scene.chapter](),
    start() {
      scene.restart();
      mark();
    },
    // Without motion the visitor starts from the same picture: one kind of data was provided, the others wait.
    rest() {
      if (scene.chapter !== "trade") return;
      scene.give([0]);
      mark();
    },
    press(x, y) {
      if (!scene.press(x, y)) return false;
      mark();
      return true;
    },
    grip: {
      grabs: (x, y, finger) => scene.grabs(x, y, finger),
      drag(x, y, first) {
        scene.drag(x, y, first);
        mark();
      },
      release() {
        scene.release();
        mark();
      },
    },
    wire(element, host) {
      root = element;
      choose(root, "chapter", () => {
        scene.chapter = part(root, "chapter") as Chapter;
        scene.restart();
        mark();
        host.play();
      });
      choose(root, "data", (value) => {
        scene.toggle(Number(value));
        mark();
        host.play();
      });
      $<HTMLInputElement>("input[type=range]", root).addEventListener("input", (e) => {
        scene.revive.put(Number((e.target as HTMLInputElement).value));
        mark();
        host.play();
      });
      scene.chapter = part(root, "chapter") as Chapter;
      scene.onLand = scene.revive.onHour = mark;
      mark();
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
  "tbn-app": local,
  "tbn-border": border,
  "qr-session": issue,
  "qr-phone": card,
  "cs-answer": reply,
  "myd-app": app,
  "ios-26-4": splash,
  "tbn-force-update": gate,
  "web-deploy": hash,
  "queue-lab": queue,
  "sdk-flaky": sessions,
};
