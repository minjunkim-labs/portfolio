// The rules behind the scenes on the home page. The page's texts are built from these results, so they must hold.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { dots } from "../src/board/dots.ts";
import { BUILT, SERVED } from "../src/board/hash.ts";
import { ALERT, COUNT, Frame, OFF, ON } from "../src/board/frame.ts";
import { admit, GateScene, HashScene, launch, Queue, QueueScene, SessionsScene, settle, SplashScene, TASK_AT } from "../src/board/scenes.ts";

const run = (queue, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) queue.step(0.05);
};
const count = (frame, face) => frame.data.filter((d) => d === face).length;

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
    assert.equal(scene.kill(0), true);
    assert.equal(scene.queue.orphans.length, 1);
    settle(scene);
  }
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
  for (const scene of [new SplashScene(), new GateScene(), new QueueScene(), new SessionsScene()]) {
    let seconds = 0;
    while (scene.step(0.02)) assert.ok((seconds += 0.02) < 5, scene.constructor.name);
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
