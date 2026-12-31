// The rules behind the scenes on the home page. The page's texts are built from these results, so they must hold.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";
import { dots } from "../src/board/dots.ts";
import { BUILT, SERVED } from "../src/board/hash.ts";
import { ALERT, COLS, COUNT, Frame, OFF, ON, PAPER, ROWS } from "../src/board/frame.ts";
import { admit, GateScene, HashScene, launch, Queue, QueueScene, SessionsScene, settle, SplashScene, TASK_AT } from "../src/board/scenes.ts";
import { STOPS, REGIONS } from "../src/board/korea.ts";
import { LARGEST, PAD, reach, size, wide } from "../src/board/labels.ts";
import { answers, AnswerScene, AppScene, ashore, BorderScene, CHAPTERS, EXAM, EXAMPLES, IdScene, LocalScene, proves, regions, regionAt, stationFor, STEPS } from "../src/board/live.ts";
import { FIRST, heroScenes, heroView, OfferScene, RIGHT, yearsScene } from "../src/board/story.ts";
import { survives, TOKEN, secret, ROOM_LONG, CODE_LONG } from "../src/board/link.ts";
import { blank, fit, letters, onBoard, pack, PACKED, SMALLEST, stroke, unpack } from "../src/board/pad.ts";
import { IssueScene } from "../src/board/issue.ts";
import { codePlace, PassScene } from "../src/board/pass.ts";
import { qrCode } from "../src/board/qr.ts";
import { flights, places } from "../src/board/swarm.ts";
import { Waves } from "../src/board/waves.ts";
import { drawEnding, ENDING_ROWS, EndingScene, endingView, inField } from "../src/board/ending.ts";
import { MOST } from "../src/board/renderer.ts";
import { HOURS, WAITS } from "../src/board/revive.ts";
import { wireTouch } from "../src/board/touch.ts";
import { STARTS, TURN_UP } from "../src/board/solo.ts";
import { LISTED, MAIN, works } from "../src/data/works.ts";

const run = (queue, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) queue.step(0.05);
};
const count = (frame, face) => frame.data.filter((d) => d === face).length;

test("첫 화면의 그림은 글과 겹치지 않는 쪽에 있다", () => {
  for (const scene of heroScenes) {
    for (const [cols, rows, clear] of [[60, 40, (x) => x < 31], [40, 60, (_, y) => y < 6 || y > 30]]) {
      const frame = new Frame(cols, rows);
      scene.draw(frame);
      assert.ok(count(frame, ON) + count(frame, ALERT) > 20);
      for (let i = 0; i < frame.data.length; i += 1) if (clear(i % cols, Math.floor(i / cols))) assert.equal(frame.data[i], OFF);
    }
  }
});

test("넓은 보드의 그림은 창이 보여 주는 열 안에 있다", () => {
  const right = (scene, limit) => {
    const frame = new Frame();
    scene(frame);
    for (let i = 0; i < frame.data.length; i += 1) if (i % COLS >= COLS / 2 + limit) assert.equal(frame.data[i], OFF);
  };
  for (const scene of heroScenes) right((f) => scene.draw(f), RIGHT);
});

test("첫 화면의 넓은 보드는 창의 폭에 맞고, 모자란 높이는 빈 줄이 채운다", () => {
  // Window width, and height of the place of the board: 640x640, 700x700, 768x800, 1440x900, phones on their side, and 600x560.
  for (const [width, height] of [[640, 544], [700, 544], [753, 544], [1425, 900], [667, 640], [640, 640], [600, 544], [568, 640]]) {
    const { cell, y, rows } = heroView(width, height);
    assert.ok(width / 2 + RIGHT * cell <= width, `${width}: the picture is whole`);
    // Column 31 is the first one with a picture. In windows from 35rem the words end at half of the window at the latest (index.astro).
    assert.ok(width / 2 + (31 - COLS / 2) * cell > width / 2 + 8);
    assert.ok(y - (ROWS / 2) * cell <= 1e-6, `${width}: no gap above`);
    assert.ok(y + (ROWS / 2 + rows) * cell >= height - 1e-6, `${width}: no gap below`);
    assert.ok(rows * COLS <= COUNT);
  }
});

test("보드의 디스크는 2,400개다", () => assert.equal(COUNT, 2400));

test("스플래시: 확인이 늦으면 고치기 전 코드만 멈춘다", () => {
  assert.equal(launch(TASK_AT - 1, false).homeAt, TASK_AT);
  assert.equal(launch(TASK_AT + 3, false).homeAt, null);
  assert.equal(launch(TASK_AT + 3, true).homeAt, TASK_AT + 3);
});

test("강제 업데이트: 최소 버전보다 낮다고 확인될 때만 막는다", () => {
  assert.equal(admit("ok", false, true), true);
  assert.equal(admit("ok", true, true), false);
  assert.equal(admit("failed", true, true), true);
  assert.equal(admit("failed", false, false), false);
  const gate = new GateScene();
  const result = (lookup, failOpen) => {
    Object.assign(gate, { lookup, failOpen });
    gate.restart();
    settle(gate);
    return [gate.entered, gate.toStore, gate.held];
  };
  assert.deepEqual(result("ok", true), [12, 3, 0]);
  assert.deepEqual(result("failed", true), [15, 0, 0]);
  assert.deepEqual(result("failed", false), [0, 0, 15]);
});

test("해시: 같은 글이면 0비트, 처음 보이는 두 글은 다르다", () => {
  const digest = (text) => new Uint8Array(createHash("sha256").update(text).digest());
  const scene = new HashScene();
  scene.built = scene.served = digest(BUILT);
  assert.equal(scene.same, true);
  assert.equal(scene.distance, 0);
  scene.served = digest(SERVED);
  assert.equal(scene.same, false);
  assert.ok(scene.distance > 0);
});

test("큐: 워커를 계속 꺼도 접수한 작업은 모두 어딘가에 있다", () => {
  const queue = new Queue();
  queue.add(30);
  for (let i = 0; i < 200; i += 1) {
    queue.step(0.05);
    if (i % 9 === 0) queue.kill(i % 3);
    assert.equal(queue.lost, 0);
  }
  run(queue, 60);
  assert.equal(queue.done.length + queue.failed.length, 30);
  assert.equal(new Set([...queue.done, ...queue.failed].map((j) => j.id)).size, 30);
});

test("큐: 전달을 다 쓴 작업만 실패 큐로 간다", () => {
  const killWhenever = (limit) => {
    const queue = new Queue();
    queue.limit = limit;
    queue.add(1);
    for (let kills = 0; kills < 3; ) {
      queue.step(0.05);
      const busy = queue.workers.findIndex((w) => w.job);
      if (busy >= 0) kills += Number(queue.kill(busy));
    }
    run(queue, 20);
    return [queue.done.length, queue.failed.length];
  };
  assert.deepEqual(killWhenever(3), [0, 1]);
  assert.deepEqual(killWhenever(10), [1, 0]);
});

test("큐: 끊긴 작업은 대기열로 돌아와 다른 워커가 끝내고, 끝난 뒤에도 흔적이 보드에 남는다", () => {
  const scene = new QueueScene();
  scene.queue.step(0);
  assert.equal(scene.kill(0), true);
  const { cut } = scene.queue;
  const seen = [];
  const note = () => seen.at(-1) !== scene.queue.where(cut.job) && seen.push(scene.queue.where(cut.job));
  note();
  while (scene.step(0.02)) note();
  note();
  assert.deepEqual(seen.filter((s) => s !== "waiting"), ["returning", "running", "done"]);
  assert.deepEqual([cut.worker, cut.job.id, cut.job.deliveries], [0, 1, 2]);
  assert.notEqual(cut.job.worker, 0);
  const frame = new Frame();
  scene.draw(frame);
  // Four discs on the finished job, two on the worker that was killed.
  assert.equal(count(frame, ALERT), 6);
});

test("큐: 일이 끝난 뒤에 워커를 꺼도 끌 작업이 있다", () => {
  const scene = new QueueScene();
  settle(scene);
  assert.equal(scene.queue.waiting.length, 0);
  for (let i = 0; i < 12; i += 1) {
    const before = scene.queue.accepted;
    assert.equal(scene.kill(0), true);
    assert.equal(scene.queue.orphans.length, 1);
    // The added work is on the record, and nothing accepted before is dropped.
    assert.equal(scene.queue.accepted, before + scene.added);
    settle(scene);
    assert.equal(scene.queue.done.length, scene.queue.accepted);
  }
});

test("큐: 바쁜 워커를 끌 때는 작업을 넣지 않는다", () => {
  const scene = new QueueScene();
  scene.step(0.05);
  assert.equal(scene.kill(1), true);
  assert.deepEqual([scene.added, scene.queue.accepted], [0, 12]);
});

test("큐: 같은 작업을 세 번 끊으면 제한 3에서는 실패 큐로, 10에서는 완료로 간다", () => {
  const scene = new QueueScene();
  const result = (limit) => {
    scene.queue.limit = limit;
    scene.cutThrice();
    settle(scene);
    const { job } = scene.queue.cut;
    return [scene.queue.where(job), job.cuts, job.deliveries, scene.queue.lost];
  };
  assert.deepEqual(result(3), ["failed", 3, 3, 0]);
  assert.deepEqual(result(10), ["done", 3, 4, 0]);
});

test("큐: 끝난 작업이 많아져도 완료와 실패 큐의 디스크가 겹치지 않는다", () => {
  const scene = new QueueScene();
  scene.queue.limit = 3;
  for (let i = 0; i < 6; i += 1) {
    scene.more();
    scene.cutThrice();
    settle(scene);
  }
  assert.ok(scene.queue.done.length > 38);
  assert.equal(scene.queue.failed.length, 6);
  const frame = new Frame();
  scene.draw(frame);
  for (let y = 36; y < 40; y += 1) for (let x = 0; x < 60; x += 1) assert.notEqual(frame.get(x, y), ON);
});

test("테스트 2,400번: 고치기 전은 15번, 고친 뒤는 0번 실패한다", () => {
  const scene = new SessionsScene();
  for (const [fixed, failures] of [[false, 15], [true, 0]]) {
    scene.run(fixed);
    settle(scene);
    const frame = new Frame();
    scene.draw(frame);
    assert.equal(scene.finished, 2400);
    assert.equal(scene.failures, failures);
    assert.equal(count(frame, ALERT), failures);
    assert.equal(count(frame, OFF), 0);
  }
});

test("저절로 움직이는 장면은 5초 안에 멈춘다", () => {
  for (const scene of [new SplashScene(), new GateScene(), new QueueScene(), new SessionsScene(), new OfferScene(), ...[new LocalScene(), new BorderScene()].map((scene) => (scene.restart(), scene)), ...["qr", "write", "check", "done", "cut"].map((phase) => pass(phase)), issued("write"), issued("check"), new IdScene(), Object.assign(new IdScene(), { part: "offline" }), new AnswerScene(), Object.assign(new AnswerScene(), { part: "exam" }), ...CHAPTERS.map((chapter) => {
    const scene = Object.assign(new AppScene(), { chapter });
    scene.restart();
    return scene;
  })]) {
    let seconds = 0;
    // On the page of a work the scene starts while the picture is still turning up.
    const wait = (TURN_UP * STARTS) / 1000;
    while (scene.step(0.02)) assert.ok((seconds += 0.02) + wait < 5, scene.constructor.name);
  }
});

test("작은 디스크 그림의 개수가 글의 숫자와 같다", () => {
  const picture = (id) => {
    const frame = new Frame(dots[id].cols, dots[id].rows);
    dots[id].draw(frame);
    return frame;
  };
  assert.equal(count(picture("imageio"), OFF), 44 * 5 - Math.round(653 / 3));
  assert.equal(count(picture("imageio"), ON), 1);
  assert.equal(count(picture("ci-disk"), ON), 100 + 43);
  assert.equal(count(picture("smallnext"), ON), Math.round(42.1));
  assert.equal(count(picture("smallnext"), OFF), 22 * 13 - Math.round(50.7) - Math.round(42.1));
  assert.equal(count(picture("repo-office"), ON), 20 * 4);
});

test("끊긴 적 없는 작업이 없으면, 3번 끊어 보기가 새 작업을 넣고 시작한다", () => {
  const scene = new QueueScene();
  while (scene.queue.done.length < 11) scene.step(0.05);
  while (!scene.kill(scene.queue.workers.findIndex((w) => w.job))) scene.step(0.05);
  while (!scene.queue.running) scene.step(0.05);
  scene.cutThrice();
  assert.equal(scene.added, 9);
  for (let i = 0; i < 1200; i += 1) scene.step(0.05);
  assert.equal(Math.max(...[...scene.queue.done, ...scene.queue.failed].map((job) => job.cuts)), 3);
});

test("교통방송: 천안에서는 가까운 방송국과 사는 지역이 다르고, 경계로 고르면 어디서나 자기 지역이 나온다", () => {
  const name = (place, rule) => REGIONS[stationFor(...STOPS[place], rule)].name;
  assert.equal(name("C", "near"), "충북");
  assert.notEqual(name("C", "border"), "충북");
  // The car stops inside every region. Only in 천안 does the old rule find the neighbours.
  for (const region of regions) {
    assert.equal(stationFor(...STOPS[region], "border"), region);
    assert.equal(stationFor(...STOPS[region], "near"), region === "C" ? "B" : region);
  }
  assert.equal(Object.keys(REGIONS).length, 13);
});

test("교통방송: 자동차가 어느 지역에 있든 그 지역만 켜지고, 세 가지가 모두 그 지역으로 바뀐다", () => {
  assert.equal(regions.length, 13);
  const names = new Set();
  for (const region of regions) {
    const scene = new LocalScene();
    settle(scene);
    // A hand takes the car to the place in the region that is nearest to its station.
    const land = Array.from({ length: 23 * 38 }, (_, i) => [i % 23, Math.floor(i / 23)]).filter((at) => regionAt(...at) === region);
    const far = ([x, y]) => Math.hypot(x - REGIONS[region].at[0], y - REGIONS[region].at[1]);
    const [x, y] = land.sort((a, b) => far(a) - far(b))[0];
    scene.drag(x + 1.5, y + 1.5);
    assert.equal(scene.region, region);
    settle(scene);
    const frame = new Frame();
    scene.draw(frame);
    const [country, name] = frame.fine;
    assert.ok(count(country, ON) > 0, region);
    for (let r = 0; r < country.rows; r += 1) for (let c = 0; c < country.cols; c += 1) if (country.data[r * country.cols + c] === ON && Math.hypot(c - 2 * x - 1, r - 2 * y - 1) > 9) assert.equal(regionAt(Math.floor(c / 2), Math.floor(r / 2)), region);
    names.add(name.data.join(""));
    // The three signs are all lit.
    for (const at of [34, 43, 52]) assert.ok(Array.from({ length: 64 }, (_, i) => frame.get(at - 4 + (i % 8), 23 + Math.floor(i / 8))).every((face) => face === ON || face === OFF), region);
    assert.equal(scene.grabs(x + 1.5, y + 1.5), true);
  }
  // Every region has its own name in the phone.
  assert.equal(names.size, 13);
});

test("교통방송: 자동차가 가는 동안에도 어디에서 멈출지 말할 수 있다", () => {
  for (const scene of [new LocalScene(), new BorderScene()]) {
    scene.restart();
    scene.step(0.1);
    const here = () => [...(scene.here ?? scene.me)];
    assert.deepEqual([...scene.goal], [...STOPS.C]);
    assert.notDeepEqual(here(), [...scene.goal]);
    settle(scene);
    assert.deepEqual(here(), [...scene.goal]);
  }
});

test("이름: 읽을 수 있는 크기로 한 줄이나 두 줄에 놓이고, 넘치는 것은 줄이지 않고 남긴다", () => {
  // About as wide as the letters of the font.
  const width = (text) => [...text].reduce((sum, c) => sum + (c === " " ? 0.23 : /[가-힣ㄱ-ㅎ]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.68 : 0.56), 0);
  for (const [name, lines] of [["김", 1], ["홍길동", 1], ["남궁민수", 1], ["채용담당자", 1], ["하이헬로우 안녕?", 2], ["Alexander Kim", 2], ["채용담당자입니다반가워요", 2]]) {
    const set = fit(name, width);
    assert.deepEqual([set.shown, set.lines.length], [name, lines]);
    assert.ok(set.size >= SMALLEST, name);
    // Only the blank where the line breaks is gone.
    assert.equal(set.lines.join(""), lines > 1 ? name.replace(" ", "") : name);
  }
  // Words stay whole where that costs little.
  assert.deepEqual(fit("하이헬로우 안녕?", width).lines, ["하이헬로우", "안녕?"]);
  const long = fit("가나다라마바사아자차카타파하", width);
  assert.ok(long.size >= SMALLEST && long.shown.length < 14 && "가나다라마바사아자차카타파하".startsWith(long.shown));
  assert.equal(fit("Alexander Kim Montgomery Fitzgerald", width).shown.endsWith(" "), false);
  assert.equal(letters("  민준 😀 👨‍👩‍👧 ❤️  Kim  "), "민준 Kim");
  assert.equal(letters("민준".normalize("NFD")), "민준");
  assert.equal(letters("🇰🇷👍🏽"), "");
  assert.equal(letters("7번 #1"), "7번 #1");
});

test("교통방송: 자동차를 끄는 동안 경계를 넘는 그 자리에서 방송이 바뀌고, 바다로 끌어도 땅에 남는다", () => {
  const scene = new BorderScene();
  scene.restart();
  settle(scene);
  assert.deepEqual([...scene.me], [...STOPS.C]);
  // Down through the country and out to the sea, half a disc at a time. The map goes on under the hand.
  const drive = (rule) => {
    scene.restart();
    settle(scene);
    scene.rule = rule;
    let wrong = 0;
    for (let i = 0; i <= 160; i += 1) {
      scene.drag(12 + i * 0.17, Math.min(39, 14 + i * 0.4));
      scene.step(0.05);
      assert.ok(scene.home, "on land");
      assert.equal(scene.station, stationFor(...scene.me, rule));
      const frame = new Frame();
      scene.draw(frame);
      if (scene.station !== scene.home) {
        wrong += 1;
        assert.ok(count(frame, ALERT) > 0);
      }
      if (rule === "border") assert.equal(count(frame, ALERT), 0);
      const [x, y] = scene.car;
      assert.ok(x >= 0 && x < 46 && y >= -1 && y <= 41, `${x},${y}`);
    }
    scene.release();
    settle(scene);
    return wrong;
  };
  assert.ok(drive("near") > 5);
  assert.equal(drive("border"), 0);
  assert.equal(scene.driven, true);
  assert.ok(ashore(100, 100) && ashore(-9, -9));
  assert.equal(scene.grabs(...scene.car), true);
  assert.equal(scene.grabs(52, 20), false);
});

/** The pass of the home page in one phase, drawn by hand or with my name on it. */
const issued = (phase, name) => {
  const scene = new IssueScene();
  if (name) scene.own(name);
  if (phase !== "write") scene.check();
  if (phase === "done") settle(scene);
  return scene;
};

test("신분증: 이름을 쓰면 6단계로 발급되고, 확인은 그 이름으로 끝까지 간다", () => {
  const scene = new IssueScene();
  scene.own(blank());
  settle(scene);
  assert.deepEqual([scene.steps, scene.empty], [0, true]);
  const name = blank();
  name[100] = 1;
  scene.own(name);
  assert.equal(scene.steps, 0);
  settle(scene);
  assert.equal(scene.steps, STEPS);
  let ended = 0;
  scene.onDone = () => (ended += 1);
  scene.check();
  settle(scene);
  assert.deepEqual([scene.phase, ended], ["done", 1]);
  // Another stroke issues a new pass, a second one goes on with it.
  scene.own(name);
  assert.deepEqual([scene.phase, scene.steps], ["write", 0]);
  settle(scene);
  scene.own(name.slice());
  assert.equal(scene.steps, STEPS);
});

test("신분증: 6단계를 거쳐 발급되고, 값이 바뀐 증명은 통과하지 못한다", () => {
  const scene = new IdScene();
  assert.equal(scene.steps, 0);
  settle(scene);
  assert.equal(scene.steps, STEPS);
  assert.equal(proves(false), true);
  assert.equal(proves(true), false);
  scene.part = "offline";
  for (const changed of [false, true]) {
    scene.changed = changed;
    scene.restart();
    settle(scene);
    const frame = new Frame();
    scene.draw(frame);
    assert.equal(count(frame, ALERT) > 0, changed);
  }
});

test("답변: 시험 질문의 그림에서 27개는 근거를 찾은 쪽에, 3개는 사람 쪽에 있다", () => {
  const scene = Object.assign(new AnswerScene(), { part: "exam" });
  settle(scene);
  assert.equal(scene.tested, EXAM.all);
  const frame = new Frame();
  scene.draw(frame);
  // Inside the box at the upper right, and nowhere else. The others are rings beside the person below it.
  const lit = (x0, x1, y0, y1, face) => Array.from({ length: (x1 - x0) * (y1 - y0) }, (_, i) => frame.get(x0 + (i % (x1 - x0)), y0 + Math.floor(i / (x1 - x0)))).filter((f) => f === face).length;
  assert.equal(lit(35, 59, 2, 23, ON), (EXAM.all - EXAM.outside) * 9);
  assert.equal(count(frame, ON), (EXAM.all - EXAM.outside) * 9);
  assert.equal(lit(47, 60, 24, 40, PAPER), EXAM.outside * 8);
});

/** Which pictures of the data are lit in the app and at the company, and how many bars of points the app shows. */
const trade = (scene) => {
  const frame = new Frame();
  scene.draw(frame);
  const lit = (x, y) => Array.from({ length: 64 }, (_, n) => frame.get(x + (n % 8), y + Math.floor(n / 8))).filter((d) => d === ON).length > 20;
  return {
    app: [0, 1, 2].filter((i) => lit(i % 2 ? 18 : 4, i < 2 ? 6 : 22)),
    company: [0, 1, 2].filter((i) => lit(48, 6 + i * 10)),
    bars: [0, 1, 2].filter((n) => frame.get(24, 28 - n * 3) === ON).length,
  };
};
test("MyD: 고른 데이터만 기업으로 가고, 포인트는 그 수만큼 쌓인다", () => {
  const scene = new AppScene();
  for (const list of [[0, 1, 2], [2], [], [0, 1]]) {
    scene.give(list);
    settle(scene);
    assert.deepEqual(trade(scene), { app: list, company: list, bars: list.length });
  }
  // The points come after the data has arrived, not before.
  scene.give([1]);
  assert.deepEqual(trade(scene), { app: [1], company: [1], bars: 0 });
});

test("MyD: 데이터 그림을 기업으로 끌거나 누르면 제공되고, 다른 곳에 놓으면 돌아간다", () => {
  const scene = new AppScene();
  scene.restart();
  settle(scene);
  assert.deepEqual(scene.given, [0]);
  const carry = (from, to) => {
    assert.equal(scene.grabs(...from), true);
    scene.drag(...from, true);
    scene.drag(...to, false);
    scene.release();
    settle(scene);
    return scene.given;
  };
  assert.deepEqual(carry([8, 26], [30, 20]), [0]);
  assert.deepEqual(carry([8, 26], [51, 20]), [0, 2]);
  // A finger takes only the picture, not its name, so that the page can still be scrolled there.
  assert.deepEqual([scene.grabs(22, 10, true), scene.grabs(22, 16, true), scene.grabs(22, 16)], [true, false, true]);
  assert.deepEqual(carry([22, 16], [22.4, 16.2]), [0, 1, 2]);
  assert.deepEqual(trade(scene), { app: [0, 1, 2], company: [0, 1, 2], bars: 3 });
  // What was provided cannot be dragged away by accident. A press takes the choice back, on its card or at the company.
  for (const [x, y] of [[8, 10], [22, 10], [8, 26], [52, 10], [52, 30]]) assert.equal(scene.grabs(x, y), false);
  for (const [x, y, left] of [[8, 10, [1, 2]], [52, 30, [1]]]) {
    assert.equal(scene.press(x, y), true);
    settle(scene);
    assert.deepEqual(scene.given, left);
  }
  // An empty place at the company can be pressed as well. The points and the arrows are nothing to press.
  assert.equal(scene.press(52, 30), true);
  settle(scene);
  assert.deepEqual(scene.given, [1, 2]);
  for (const [x, y] of [[22, 26], [36, 12], [36, 26]]) assert.equal(scene.press(x, y), false);
});

test("MyD: 선택 칸은 하나씩 켜고 끄며, 날아가는 도중에 다시 눌러도 어긋나지 않는다", () => {
  const scene = new AppScene();
  for (const i of [0, 1, 2]) {
    scene.toggle(i);
    assert.equal(scene.has(i), true);
  }
  settle(scene);
  assert.deepEqual(trade(scene).company, [0, 1, 2]);
  scene.toggle(2);
  assert.equal(scene.has(2), false);
  scene.toggle(2);
  scene.toggle(2);
  settle(scene);
  assert.deepEqual(scene.given, [0, 1]);
  assert.equal(trade(scene).bars, 2);
});

test("MyD: 저절로 날아가는 그림을 잡으면 손에 있고, 다른 그림을 잡으면 앞의 그림은 기업에 도착한다", () => {
  for (const [from, to, given] of [[[8, 10], [30, 20], []], [[8, 10], [51, 20], [0]], [[22, 10], [30, 20], [0]], [[22, 10], [51, 20], [0, 1]]]) {
    const scene = new AppScene();
    scene.restart();
    scene.step(0.6);
    scene.drag(...from, true);
    scene.drag(...to, false);
    scene.release();
    settle(scene);
    assert.deepEqual(scene.given, given);
  }
});

test("MyD: 시간이 저절로 가는 동안 옮기면, 옮긴 자리에서 멈춘다", () => {
  const scene = Object.assign(new AppScene(), { chapter: "update" });
  for (const hour of [1, 6, 8]) {
    scene.restart();
    scene.step(0.5);
    scene.revive.put(hour);
    settle(scene);
    assert.equal(scene.revive.hour, hour);
  }
});

test("MyD: 시간은 3시간까지만 저절로 가고, 앱은 8시간이 되어야 열린다", () => {
  const scene = Object.assign(new AppScene(), { chapter: "update" });
  scene.restart();
  assert.equal(scene.revive.hour, 0);
  settle(scene);
  assert.deepEqual([scene.revive.hour, scene.revive.open], [WAITS, false]);
  const seen = new Set();
  for (let x = 0; x < 60; x += 1) {
    scene.drag(x, 34, false);
    settle(scene);
    const { hour, open } = scene.revive;
    seen.add(hour);
    assert.equal(open, hour === HOURS);
    const frame = new Frame();
    scene.draw(frame);
    assert.equal(count(frame, ALERT) > 0, !open);
    assert.equal(scene.grabs(Math.min(54, Math.max(5, x)), 34), true);
  }
  assert.equal(seen.size, HOURS + 1);
});

/** The visitor's pass in one phase of its story. */
const pass = (phase, links = "each", here = false) => {
  const scene = Object.assign(new IdScene(), { part: "pass" });
  Object.assign(scene.pass, { links, here });
  if (phase === "qr") scene.pass.code = qrCode("HTTPS://PORTFOLIO.MINJUNKIM-DEV.WORKERS.DEV/P/0123456789ABCDE");
  scene.pass.show(phase);
  return scene;
};

test("신분증: 연결이 하나면 QR이 바뀔 때 끊기고, 확인마다 따로면 끝까지 간다", () => {
  assert.deepEqual([survives("one"), survives("each")], [false, true]);
  for (const [links, phase] of [["one", "cut"], ["each", "done"]]) for (const here of [false, true]) {
    const scene = pass("check", links, here).pass;
    let [changes, ends] = [0, 0];
    scene.onChange = () => {
      changes += 1;
      if (here && !survives(links)) scene.show("cut");
    };
    scene.onDone = () => (ends += 1);
    settle(scene);
    // The QR changes in the middle of every check. Only the rule decides how it ends.
    assert.deepEqual([scene.phase, changes, ends], [phase, 1, links === "each" ? 1 : 0]);
  }
});

test("신분증: 쓴 이름은 두 화면 사이를 그대로 오가고, 다른 글은 받지 않는다", () => {
  const name = blank();
  stroke(name, [3, 4], [37.2, 16.8]);
  stroke(name, [-5, 10], [60, 10]);
  assert.ok(name.includes(1));
  assert.equal(pack(name).length, PACKED);
  assert.deepEqual(unpack(pack(name)), name);
  assert.equal(count(onBoard(name, 0, 0, ON)[0], ON), name.filter(Boolean).length);
  assert.deepEqual(onBoard(blank(), 0, 0, ON), []);
  for (const bad of ["", null, 7, "A".repeat(PACKED - 1), "A".repeat(PACKED + 1), "<".repeat(PACKED)]) assert.equal(unpack(bad), null);
});

test("신분증: 보드의 QR은 공개 주소와 미리보기 주소를 담고, 보드 안에 밝은 여백과 함께 들어간다", () => {
  const token = secret(ROOM_LONG + CODE_LONG);
  assert.match(token, TOKEN);
  // The public address, the address of one deployment, and the address of a branch.
  for (const [host, size] of [["portfolio", 29], ["abcdef12-portfolio", 29], ["claude-portfolio-touch-scenes-54tw32-portfolio", 33]]) {
    const code = qrCode(`HTTPS://${host}.MINJUNKIM-DEV.WORKERS.DEV/P/${token}`.toUpperCase());
    assert.equal(code.length, size, host);
    const place = codePlace(size);
    assert.ok(place.margin >= 3 && place.y >= 0 && place.y + place.size <= ROWS && place.x + place.size <= COLS);
    // The three corners that a camera looks for.
    for (const [r, c] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      for (let i = 0; i < 7; i += 1) assert.ok(code[r][c + i] && code[r + 6][c + i] && code[r + i][c] && code[r + i][c + 6] && code[r + 3][c + 3]);
      for (let i = 1; i < 6; i += 1) assert.ok(!code[r + 1][c + i] && !code[r + 5][c + i]);
    }
    const frame = new Frame();
    const scene = pass("qr").pass;
    scene.code = code;
    scene.draw(frame);
    code.forEach((row, r) => row.forEach((dark, c) => assert.equal(frame.get(place.x + place.margin + c, place.y + place.margin + r), dark ? OFF : PAPER)));
  }
  assert.equal(qrCode(`HTTPS://${"A".repeat(200)}`), null);
});

test("첫 화면: 물결은 누른 곳에서 퍼지고 저절로 잦아든다", () => {
  const waves = new Waves();
  waves.size(COLS, ROWS);
  assert.equal(waves.still, true);
  waves.push(45, 19, 0.9, 2);
  const far = 19 * COLS + 36;
  let [seconds, highest] = [0, 0];
  while (!waves.still) {
    waves.step(1 / 60);
    highest = Math.max(highest, waves.height[far]);
    assert.ok((seconds += 1 / 60) < 5, "rests within five seconds");
  }
  assert.ok(highest > 0.1, String(highest));
  assert.ok(waves.height.every((h) => h === 0));
});

test("첫 화면: 보드 밖이나 멈춘 손은 보드를 깨우지 않는다", () => {
  const waves = new Waves();
  waves.size(COLS, ROWS);
  for (const [x, y, force] of [[-20, 10, 0.3], [30, ROWS + 9, 0.3], [30, 20, 0]]) {
    waves.push(x, y, force, 1.5);
    assert.equal(waves.still, true, `${x},${y}`);
  }
});

test("끌던 것은 도중에 장면이 바뀌어도 원래 장면에 놓인다", () => {
  const el = Object.assign(new EventTarget(), { classList: { add() {}, remove() {}, toggle() {} }, setPointerCapture() {} });
  const seen = [];
  const grip = (name) => ({ grabs: () => true, drag: () => seen.push(`${name} drag`), release: () => seen.push(`${name} release`) });
  const [first, second] = [grip("first"), grip("second")];
  let now = first;
  wireTouch(el, (x, y) => ({ x, y }), () => now, () => seen.push("press"));
  const send = (type) => el.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse", clientX: 5, clientY: 5 }));
  send("pointerdown");
  now = second;
  send("pointermove");
  send("pointerup");
  assert.deepEqual(seen, ["first drag", "first drag", "first release"]);
});

test("첫 화면: 이름의 디스크가 모두 날아올라 휴대폰 그림의 자리를 하나도 빠짐없이 채운다", () => {
  const [name, phone] = [new Frame(), new Frame()];
  heroScenes[0].draw(name);
  new OfferScene().draw(phone);
  const at = flights(places(name), places(phone));
  const taken = (t) => new Set(at(t).map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`));
  const spots = (frame) => new Set(places(frame).map(({ x, y }) => `${x},${y}`));
  assert.deepEqual(taken(0), spots(name));
  assert.deepEqual(taken(1), spots(phone));
  assert.ok(at(0).concat(at(1)).every(({ lift }) => Math.abs(lift) < 1e-9));
});

test("답변: 근거 점수가 기준에 닿을 때만 답하고, 기준을 옮기면 예시 질문 30개가 그 자리에서 갈린다", () => {
  assert.equal(answers(0.6, 0.6), true);
  assert.equal(answers(0.59, 0.6), false);
  assert.deepEqual([EXAMPLES.length, EXAMPLES.filter((q) => !q.known).length], [30, 3]);
  const scene = new AnswerScene();
  settle(scene);
  // It begins with something to put right.
  assert.ok(scene.split.wrong > 0);
  let last = 31;
  let good = 0;
  for (let y = 38; y > 2; y -= 0.5) {
    scene.drag(y);
    const { answered, passed, wrong, needless } = scene.split;
    assert.equal(answered.length + passed.length, 30);
    assert.ok(answered.length <= last);
    last = answered.length;
    assert.ok(!wrong || !needless);
    good += Number(!wrong && !needless);
    const frame = new Frame();
    scene.draw(frame);
    assert.equal(count(frame, ALERT) > 0, wrong > 0);
    assert.equal(scene.grabs(20, 38.5 - scene.line * 3.6), true);
  }
  assert.ok(good >= 2);
  assert.equal(scene.grabs(50, 20), false);
});

test("연락: 두 이름은 어떤 창에서도 보드 안에 온전히 있고, 글이 있는 쪽을 비워 둔다", () => {
  // Window width and height, height of the section, and whether the names stand between the words and the field instead of beside them.
  for (const [width, height, section, stacked] of [[390, 844, 844, true], [390, 664, 780, true], [360, 640, 770, true], [375, 553, 780, true], [320, 568, 760, true], [820, 1180, 1180, true], [1024, 1366, 1366, true], [844, 390, 560, false], [667, 375, 560, false], [640, 640, 660, false], [820, 844, 844, false], [1024, 768, 768, false], [1440, 813, 813, false], [1440, 900, 900, false], [2560, 1080, 1080, false], [3440, 1440, 1440, false], [5120, 1440, 1440, false]]) {
    // The widths of #names in index.astro.
    const wide = stacked ? Math.min(width * 0.92, 640, Math.max(192, height * 1.33 - 397)) : Math.min(width / 2 - 48, height * 0.8);
    for (const bottom of [section - 24, section - 180]) {
      const slot = { left: width * (stacked ? 0.5 : 0.75) - wide / 2, top: bottom - wide * 0.75, width: wide, height: wide * 0.75 };
      const { cell, layout, place } = endingView(width, section, slot, MOST);
      const at = `${width}x${height} ${bottom}`;
      const off = (layout.cols * cell - width) / 2;
      const box = { left: place.x * cell - off, top: place.y * cell, right: (place.x + 40) * cell - off, bottom: (place.y + ENDING_ROWS) * cell };
      // In their place, or a little above it where the discs do not get smaller. Never on the words below.
      assert.ok(box.bottom <= bottom + 1e-6 && box.bottom > bottom - cell, at);
      assert.ok(box.top > slot.top - cell - (ENDING_ROWS * cell - slot.height), at);
      assert.ok(Math.abs(box.left + box.right - 2 * slot.left - slot.width) <= cell + 1e-6 && box.left > -1 && box.right < width + 1, at);
      // With the field and what follows it, both names have room in the window.
      assert.ok(ENDING_ROWS * cell <= height - (stacked ? 280 : 101), `${at} ${ENDING_ROWS * cell}`);
      assert.ok(layout.cols * layout.rows <= MOST, at);
      assert.ok(layout.cols * cell >= width - 1e-6 && layout.rows * cell >= section - 1e-6, `${at} ${layout.cols}x${layout.rows}`);
      const frame = new Frame(layout.cols, layout.rows);
      drawEnding(frame, place, blank().fill(1));
      const lit = [...frame.data].flatMap((face, i) => (face === OFF ? [] : [[i % layout.cols, Math.floor(i / layout.cols)]]));
      // The whole field and both signs: nothing was cut off.
      assert.deepEqual([frame.fine[0].x, frame.fine[0].y, count(frame.fine[0], PAPER)], [place.x, place.y, 3200], at);
      assert.ok(Math.max(...lit.map(([x]) => x)) < layout.cols && place.x >= 0 && place.x + 40 <= layout.cols, at);
      assert.equal(inField(place, { x: place.x + 1, y: place.y + 1 }), true);
      assert.equal(inField(place, { x: place.x - 1, y: place.y + 1 }), false);
    }
  }
  const frame = new Frame();
  new EndingScene().draw(frame);
  assert.ok(count(frame, ON) > 50 && count(frame, PAPER) > 10);
});

test("경력: 마지막 달에는 제품마다 한 줄이 있고, 첫 줄은 전체 기간이다", () => {
  const frame = new Frame();
  yearsScene.draw(frame);
  for (const y of [23, 26, 29, 32]) assert.ok(Array.from({ length: 53 }, (_, i) => frame.get(FIRST + i, y)).some((face) => face !== OFF), String(y));
  for (let i = 0; i < 53; i += 1) assert.notEqual(frame.get(FIRST + i, 23), OFF);
});

test("작업: 메인 사례에는 장면이 있고, 나머지에는 목록에 쓸 그림이 있다", () => {
  for (const id of MAIN) assert.ok(works.find((w) => w.id === id && w.home)?.scene, id);
  for (const work of works) if (!MAIN.includes(work.id)) assert.ok(dots[work.id], work.id);
  for (const id of LISTED) assert.ok(works.some((w) => w.id === id) && !MAIN.includes(id), id);
});

test("이름표: 어느 장면에서도 보드 밖으로 나가거나 서로 겹치지 않는다", () => {
  // The places below hold for the largest size, and no board shows them larger than that.
  for (let cell = 2; cell < 24; cell += 0.1) assert.ok(size(cell) <= cell * LARGEST);
  assert.equal(size(3.4), 0);
  const all = [];
  const add = (name, make) => all.push([name, make()]);
  for (const make of [LocalScene, BorderScene]) {
    add(make.name, () => new make());
    for (let y = 0; y < 40; y += 2) for (let x = 0; x < 45; x += 2) add(`${make.name} ${x},${y}`, () => {
      const scene = new make();
      scene.drag(x, y);
      return scene;
    });
  }
  // The car drives on, or rests anywhere, before a hand has touched it.
  for (const region of regions) add(`교통방송 ${region}`, () => {
    const scene = new LocalScene();
    scene.drag(REGIONS[region].at[0] + 1.5, REGIONS[region].at[1] + 1.5);
    return Object.assign(scene, { driven: false });
  });
  for (const phase of ["write", "check", "done"]) for (const name of [null, blank(), blank().fill(1)]) add(`신분증 만들기 ${phase}`, () => issued(phase, name));
  for (const part of ["issue", "offline"]) for (const changed of [false, true]) add(`신분증 ${part} ${changed}`, () => Object.assign(new IdScene(), { part, changed }));
  for (const phase of ["idle", "qr", "write", "check"]) for (const links of ["one", "each"]) for (const here of [false, true]) add(`신분증 ${phase} ${links} ${here}`, () => pass(phase, links, here));
  add("답변", () => new AnswerScene());
  for (let line = 1; line <= 9; line += 0.5) add(`답변 ${line}`, () => {
    const scene = new AnswerScene();
    scene.put(line);
    return scene;
  });
  add("시험", () => Object.assign(new AnswerScene(), { part: "exam" }));
  for (const chapter of CHAPTERS) for (const list of [[], [2], [0, 1], [0, 1, 2]]) add(`MyD ${chapter} ${list}`, () => {
    const scene = Object.assign(new AppScene(), { chapter, carried: list.length === 2 });
    scene.give(list);
    return scene;
  });
  for (let hour = 0; hour <= HOURS; hour += 1) for (const moved of [false, true]) add(`멈춘 앱 ${hour}`, () => {
    const scene = Object.assign(new AppScene(), { chapter: "update" });
    Object.assign(scene.revive, { hour, moved });
    return scene;
  });
  for (let callbackAt = 1; callbackAt <= 9; callbackAt += 1) add(`시작 화면 ${callbackAt}`, () => Object.assign(new SplashScene(), { callbackAt }));
  // On a moving board, and in a still picture, which asks nobody to drag something.
  for (const hands of [true, false]) for (const [name, scene] of all) {
    reach.hands = hands;
    settle(scene);
    if (!hands) assert.ok(!scene.labels().some(({ text }) => /끌|눌러|쓰세요|띄우기/.test(text)), name);
    const boxes = scene.labels().map(({ x, y, text }) => ({ text, x, y, w: (wide(text) / 2 + PAD.x) * LARGEST, h: PAD.y * LARGEST }));
    assert.ok(boxes.length > 0, name);
    boxes.forEach((a, i) => {
      assert.ok(a.x - a.w >= -1.2 && a.x + a.w <= COLS + 0.2 && a.y - a.h >= -1.2 && a.y + a.h <= 40.7, `${name}: ${a.text}`);
      for (const b of boxes.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.y - b.y) >= a.h + b.h, `${name}: ${a.text}, ${b.text}`);
    });
  }
});

/** The server of one board (worker/index.ts) with plain objects for its connections. As in the runtime, one that was closed stays in the list until the other side answers. */
async function server() {
  registerHooks({ resolve: (name, context, next) => (name === "cloudflare:workers" ? { url: "data:text/javascript,export class DurableObject{constructor(ctx){this.ctx=ctx}}", shortCircuit: true } : next(name, context)) });
  let made;
  class Side {
    sent = [];
    note = null;
    ended = 0;
    serializeAttachment(value) { this.note = structuredClone(value); }
    deserializeAttachment() { return structuredClone(this.note); }
    send(text) { this.sent.push(JSON.parse(text)); }
    close(code) { this.ended ||= code; }
  }
  globalThis.WebSocketPair = class {
    0 = new Side();
    1 = (made = new Side());
  };
  const Plain = globalThis.Response;
  // Only the runtime of Cloudflare knows the status of an upgrade.
  globalThis.Response = class extends Plain {
    constructor(body, init) { super(body, init?.status === 101 ? {} : init); }
  };
  const { Board } = await import("../worker/index.ts");
  const list = [];
  const board = new Board({ acceptWebSocket: (ws, tags) => list.push(Object.assign(ws, { tags })), getWebSockets: (tag) => list.filter((ws) => ws.tags.includes(tag)), getTags: (ws) => ws.tags });
  return {
    async join(side, token) {
      await board.fetch(new Request(`https://site/live/${token}`, { headers: { "X-Side": side } }));
      return made;
    },
    say: (ws, message) => board.webSocketMessage(ws, JSON.stringify(message)),
    leave(ws) {
      board.webSocketClose(ws);
      list.splice(list.indexOf(ws), 1);
    },
  };
}
const news = (ws) => ws.sent.splice(0).map(({ t }) => t);

test("서버: QR은 한 번만 쓸 수 있어 먼저 연결한 휴대폰이 밀려나지 않고, 나가면 보드에 알린다", async () => {
  const { join, say, leave } = await server();
  const board = await join("board", "012345678");
  // Two codes hold at the same time while a QR changes. The first phone uses up both.
  say(board, { t: "next" });
  const [older, token] = board.sent.map((message) => message.token);
  const first = await join("phone", token);
  for (const code of [token, older]) assert.equal((await join("phone", code)).ended, 4001);
  assert.equal(first.ended, 0);
  assert.deepEqual(news(board), ["qr", "qr", "in"]);
  const name = pack(blank().fill(1));
  say(first, { t: "draw", name });
  assert.deepEqual(news(board), ["draw"]);
  // Not even a code that was made for the next round lets another one in while the phone is there.
  say(board, { t: "next" });
  assert.equal((await join("phone", board.sent[0].token)).ended, 4001);
  assert.equal(first.ended, 0);
  news(board);
  leave(first);
  assert.deepEqual(news(board), ["out"]);
});

test("서버: 틀린 코드가 많아도 새 QR은 쓸 수 있고, 하나뿐인 연결은 새 QR이 끊는다", async () => {
  const { join, say } = await server();
  const board = await join("board", "012345678");
  const { token } = board.sent[0];
  for (let i = 0; i < 10; i += 1) assert.equal((await join("phone", "012345678ZZZZZZ")).ended, 4001);
  assert.equal((await join("phone", token)).ended, 4001);
  say(board, { t: "links", links: "one" });
  news(board);
  say(board, { t: "next" });
  const phone = await join("phone", board.sent[0].token);
  assert.equal(phone.ended, 0);
  assert.deepEqual(news(board), ["qr", "in"]);
  say(board, { t: "next" });
  assert.equal(phone.ended, 4002);
  assert.deepEqual(news(board), ["cut", "qr"]);
});
