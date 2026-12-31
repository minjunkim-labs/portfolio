// The moment of each scene that its still picture shows. Runs at build time only.
import { createHash } from "node:crypto";
import { BUILT, SERVED } from "./hash.ts";
import { IssueScene } from "./issue.ts";
import { AnswerScene, AppScene, BorderScene, IdScene, LocalScene } from "./live.ts";
import { GateScene, HashScene, QueueScene, SessionsScene, settle, SplashScene, type Scene } from "./scenes.ts";

const digest = (text: string) => new Uint8Array(createHash("sha256").update(text).digest());

const splash = new SplashScene();
settle(splash);
const gate = new GateScene();
settle(gate);
const hash = new HashScene();
hash.built = digest(BUILT);
hash.served = digest(SERVED);
const queue = new QueueScene();
queue.queue.add(18);
for (let i = 0; i < 110; i += 1) queue.step(0.05);
queue.queue.kill(1);
// The interrupted job is on its way back to the line.
for (let i = 0; i < 25; i += 1) queue.step(0.05);
// A fixed sequence, so the same source always builds the same page.
let seed = 7;
const sessions = new SessionsScene(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
settle(sessions);

const ended = <T extends Scene>(scene: T) => {
  settle(scene);
  return scene;
};
const app = new AppScene();
app.connect([0, 1, 2, 3]);
export const stills: Record<string, Scene> = {
  "tbn-app": ended(new LocalScene()),
  "tbn-border": ended(new BorderScene()),
  "qr-session": ended(new IssueScene()),
  "qr-phone": ended(new IdScene()),
  "cs-answer": ended(new AnswerScene()),
  "myd-app": ended(app),
  "ios-26-4": splash,
  "tbn-force-update": gate,
  "web-deploy": hash,
  "queue-lab": queue,
  "sdk-flaky": sessions,
};
