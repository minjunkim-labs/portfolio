// The controls of the mobile ID: the visitor's own pass with a phone or on this screen, the issue, and the offline check.
import { survives, type Links, type ToBoard } from "./link.ts";
import { IdScene, STEP_NAMES, STEPS, type IdPart } from "./live.ts";
import { reach } from "./labels.ts";
import { GRACE, meet, type Meeting } from "./meet.ts";
import { PAD_COLS, PAD_ROWS, remark, stroke, unpack } from "./pad.ts";
import { $, choose, chosen, part, type Host, type Panel } from "./panel.ts";
import { CHECK_ENDS, FIELD } from "./pass.ts";
import { qrCode } from "./qr.ts";
import { forget, onForget, remember, written } from "./visitor.ts";

/** A phone, upright or on its side, but no tablet: it cannot scan its own screen. */
const PHONE = "(pointer: coarse) and (max-width: 47.99rem), (pointer: coarse) and (max-height: 30rem)";

export function card(): Panel {
  const scene = new IdScene();
  const { pass } = scene;
  let [root, host] = [null as unknown as HTMLElement, null as unknown as Host];
  let meeting: Meeting | null = null;
  /** The code that came while the board still showed how the last check ended. */
  let next: boolean[][] | null = null;
  let grace = 0;
  let guard = 0;
  /** This screen took over because no phone could be connected. */
  let alone = false;
  let missing = false;
  /** What the visitor has to know about the typed name. */
  let said = "";
  /** The other way was chosen while a phone was connected: its connection is over, and it has to scan again. */
  let switched = false;
  /** The visitor asked for a QR, and hears what comes of it. */
  let asked = false;
  let last: readonly [number, number] | null = null;

  const field = () => $<HTMLInputElement>("[data-name]", root);
  /** The board shows something new. It runs only while the visitor looks at it. */
  const mark = () => {
    for (const group of root.querySelectorAll<HTMLElement>("[data-on]")) group.hidden = group.dataset.on !== (pass.here ? "here" : "phone");
    $("[data-act=rejoin]", root).hidden = !alone;
  };
  const show = () => {
    mark();
    host.refresh();
  };
  /** The same for something that the phone did. */
  const tell = () => {
    if (scene.part !== "pass") return show();
    mark();
    host.news();
  };
  /** The same for a QR, or for the news that there is none. Nobody has to hear of one that came by itself. */
  const answer = () => {
    const now = asked;
    asked = false;
    if (now) tell();
    else show();
  };
  /** The board may be out of sight, or its tab asleep. The phone still gets the end of its check. */
  const conclude = () => {
    if (pass.here || pass.phase !== "check") return;
    while (pass.phase === "check") pass.step(0.1);
    tell();
  };
  const close = () => {
    meeting?.end();
    meeting = next = null;
  };
  const code = () => {
    pass.code = next;
    pass.show(next ? "qr" : "opening");
  };
  const hear = (message: ToBoard) => {
    switch (message.t) {
      case "qr":
        next = qrCode(`${location.origin}/P/${message.token}`.toUpperCase());
        if (!next) return alonely();
        if (pass.phase === "opening" || pass.phase === "qr") code();
        else pass.turn += 1;
        return answer();
      case "in":
        switched = false;
        pass.own();
        pass.show("write");
        break;
      case "draw":
      case "check":
        if (pass.phase !== "write") return;
        pass.own(unpack(message.name) ?? pass.name);
        // Wiped on the phone: the name of an earlier round goes as well.
        if (pass.empty) forget(pass);
        if (message.t !== "check") return show();
        pass.show("check");
        clearTimeout(guard);
        guard = window.setTimeout(conclude, (CHECK_ENDS + 2.5) * 1000);
        // Without a moving board nothing else would keep its time.
        if (!reach.hands) return host.play();
        break;
      case "cut":
        pass.show("cut");
        break;
      case "out":
        if (pass.phase !== "write" && pass.phase !== "check") return;
        meeting?.say({ t: "next" });
        pass.show("opening");
        break;
    }
    tell();
  };
  const alonely = () => {
    close();
    [alone, pass.here] = [true, true];
    $<HTMLInputElement>("input[name=pass-on][value=here]", root).checked = true;
    pass.begin();
    pass.show("write");
    answer();
  };
  const open = () => {
    if (meeting) return;
    pass.show("opening");
    meeting = meet(pass.links, {
      news: hear,
      lost(ready) {
        meeting = next = null;
        if (!ready) return alonely();
        // With a phone on it the end is news. A QR that nobody scanned goes in silence.
        const news = pass.phase === "write" || pass.phase === "check";
        if (pass.phase !== "done" && pass.phase !== "cut") pass.show("idle");
        if (news) tell();
        else show();
      },
    });
    show();
  };
  /** A new round: with a phone a new QR, on this screen the example. */
  const again = () => {
    missing = false;
    said = "";
    pass.begin();
    field().value = "";
    if (pass.here) {
      close();
      pass.show("write");
    } else if (meeting) {
      // The phone of the last round is told that it is over. Its place needs a new code.
      meeting.say({ t: "drop" });
      meeting.say({ t: "next" });
      next = null;
      code();
    } else open();
    show();
  };
  /** Back at a pass that rested. The name that the visitor wrote is still on it. */
  const resume = () => {
    if (pass.here && !pass.empty && !pass.example) pass.show("write");
    else again();
  };
  pass.onChange = () => {
    if (!pass.here) meeting?.say({ t: "next" });
    else if (!survives(pass.links)) pass.show("cut");
  };
  pass.onDone = () => {
    if (!pass.here) meeting?.say({ t: "done" });
    if (!pass.example && !pass.empty) remember(pass.name);
  };

  const texts = () => {
    switch (pass.phase) {
      case "idle":
        return pass.here ? `${reach.hands ? "보드를 누르거나 " : ""}이름 칸에 적어 보세요.` : "새 QR을 띄우면 휴대폰과 연결할 수 있습니다.";
      case "opening":
        return "QR을 만드는 중입니다.";
      case "qr":
        return switched ? "방식을 바꿔서 앞의 연결을 끝냈습니다. 휴대폰 카메라로 새 QR을 다시 찍어 주세요." : "휴대폰 카메라로 보드의 QR을 찍어 보세요. 찍은 휴대폰이 신분증이 됩니다.";
      case "write":
        if (missing) return "먼저 이름을 써 주세요.";
        if (said) return said;
        if (!pass.here) return "휴대폰이 연결됐습니다. 휴대폰에 이름을 쓰면 이 보드에 함께 나타납니다.";
        return `${alone ? "휴대폰을 연결할 수 없어 이 화면에서 합니다. " : ""}${pass.example ? "제 이름은 예시입니다. " : ""}${reach.hands ? "보드에 이름을 그리거나 " : ""}이름 칸에 적고, 확인 받기를 눌러 보세요.`;
      case "check":
        return pass.renewed ? "확인하는 도중에 QR이 바뀌었습니다." : "이름을 확인하는 중입니다. 도중에 QR이 바뀝니다.";
      case "done":
        return `확인이 끝났습니다. 확인마다 연결을 따로 만들어, 도중에 QR이 바뀌어도 이어졌습니다. 고치기 전 방식도 골라 비교해 보세요.${pass.here ? "" : " 새 QR을 한 번 더 찍으면 됩니다."}`;
      case "cut":
        return "QR이 바뀌자 확인이 끊겼습니다. 연결이 하나뿐이라 새 QR이 그 연결을 차지했기 때문입니다. 제가 Android에서 발견해 고친 문제입니다.";
    }
  };
  return {
    scene,
    report() {
      if (scene.part === "issue") {
        return scene.steps < STEPS ? `신분증을 발급하는 중입니다. ${STEPS}단계 중 ${scene.steps + 1}단계, ${STEP_NAMES[scene.steps]}입니다.` : `${STEP_NAMES.join(", ")}까지 ${STEPS}단계를 거쳐 신분증이 발급됐습니다.`;
      }
      if (scene.part === "offline") {
        if (!scene.checked) return "신분증으로 증명을 만들어 QR에 담고, 상대 기기가 읽는 중입니다.";
        return scene.changed ? "확인에 실패했습니다. QR에 담긴 증명이 만든 그대로가 아니기 때문입니다." : "증명이 맞는 것을 확인했습니다. 상대 기기는 서버에 묻지 않고 QR에 담긴 증명을 검사했습니다.";
      }
      return texts();
    },
    start: () => scene.part !== "pass" && scene.restart(),
    come() {
      clearTimeout(grace);
      if (scene.part !== "pass" || pass.phase !== "idle") return;
      if (!pass.here) open();
      else if (!matchMedia("(pointer: coarse)").matches) resume(), show();
    },
    leave() {
      clearTimeout(grace);
      // Behind another part of the case a phone may still be connected.
      if (scene.part !== "pass" && !meeting) return false;
      grace = window.setTimeout(() => {
        close();
        pass.armed = false;
        if (pass.phase !== "done") pass.show("idle");
        show();
      }, GRACE);
      return scene.part === "pass";
    },
    // A check keeps its time even with reduced motion, or the QR could not change in the middle of it.
    chapter: () => (scene.part === "pass" && pass.phase === "check" ? `check${pass.turn}` : ""),
    press() {
      if (scene.part !== "pass") return false;
      if (pass.phase === "idle") resume();
      else if (!pass.here || pass.phase !== "write" || pass.armed) return false;
      pass.armed = true;
      return true;
    },
    grip: {
      grabs: (x, y, finger) => scene.part === "pass" && pass.here && pass.phase === "write" && (pass.armed || !finger) && x >= FIELD.x && y >= FIELD.y && x < FIELD.x + PAD_COLS && y < FIELD.y + PAD_ROWS,
      drag(x, y, first) {
        const at = [x - FIELD.x, y - FIELD.y] as const;
        if (first) {
          missing = false;
          said = "";
          // A drawing begins on an empty field, not on typed letters.
          if (pass.example || field().value) pass.own();
          field().value = "";
        }
        stroke(pass.name, first || !last ? at : last, at);
        last = at;
      },
      release: () => (last = null),
    },
    wire(element, h) {
      [root, host] = [element, h];
      pass.finger = matchMedia("(pointer: coarse)").matches;
      if (matchMedia(PHONE).matches) {
        $<HTMLInputElement>("input[name=pass-on][value=here]", root).checked = true;
        $("[data-where]", root).hidden = true;
      }
      const read = () => {
        scene.part = part(root, "id-part") as IdPart;
        scene.changed = chosen(root, "proof") === "changed";
        pass.links = chosen(root, "links") as Links;
        pass.here = chosen(root, "pass-on") === "here";
      };
      choose(root, "id-part", () => {
        read();
        if (scene.part === "pass") {
          if (pass.phase === "idle" && reach.hands) again();
        } else scene.restart();
        show();
        host.play();
      });
      for (const [name, run] of [["proof", () => scene.restart()], ["links", () => {
        meeting?.say({ t: "links", links: pass.links });
        switched ||= !pass.here && ["write", "check", "done", "cut"].includes(pass.phase);
        if (!pass.here || pass.phase === "idle") return again();
        // The other rule for the same name.
        missing = false;
        pass.show("write");
      }], ["pass-on", () => ((alone = switched = false), pass.here || close(), again())]] as const) choose(root, name, () => {
        read();
        run();
        show();
        host.play();
      });
      $("[data-act=issue]", root).addEventListener("click", () => {
        scene.restart();
        host.play();
      });
      const act = (name: string, run: () => void) => $(`[data-act=${name}]`, root).addEventListener("click", () => {
        run();
        host.play();
      });
      act("qr", () => {
        asked = true;
        switched = false;
        again();
      });
      act("rejoin", () => {
        [alone, pass.here, asked] = [false, false, true];
        const phone = $<HTMLInputElement>("input[name=pass-on][value=phone]", root);
        phone.checked = true;
        again();
        // The button is gone now.
        phone.focus({ preventScroll: true });
      });
      act("clear", () => {
        again();
        pass.own();
        // Also on the last board, and in what this tab keeps.
        forget(pass);
        show();
      });
      act("check", () => {
        if (pass.phase === "check") return;
        if (pass.phase === "idle") resume();
        missing = pass.empty;
        pass.show(missing ? "write" : "check");
      });
      field().addEventListener("input", () => {
        if (pass.phase !== "write") pass.show("write");
        missing = false;
        const text = written(field().value);
        said = remark(field().value, text);
        pass.own(text.name);
        if (pass.empty) forget(pass);
        host.play();
      });
      field().addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && $("[data-act=check]", root).click());
      // Wiped off on the home page, and then back here.
      onForget(pass, () => {
        if (pass.example) return;
        [said, missing] = ["", false];
        field().value = "";
        pass.own();
        if (pass.here && pass.phase !== "idle") pass.show("write");
        show();
      });
      read();
      mark();
    },
  };
}
