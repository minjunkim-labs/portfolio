// The board's side of the connection with a phone: asks for a QR code, renews it, and passes on what the phone sends.
import { CODE_LASTS, QR_LASTS, type FromBoard, type Links, type ToBoard } from "./link.ts";

/** A connection that takes longer than this is no fun any more. */
const PATIENCE = 5000;
/** QR codes that nobody scans, after which the board stops asking for more: about four minutes. */
const UNSEEN = 8;

export type Meeting = { say(message: FromBoard): void; end(): void };

/** `lost` is called once when it ends for any reason but `end`. `ready` says whether it ever had a code. */
export function meet(links: Links, on: { news(message: ToBoard): void; lost(ready: boolean): void }): Meeting {
  const ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/live`);
  let [ready, over] = [false, false];
  let unseen = 0;
  let renewal = 0;
  let patience = 0;
  /** A code was asked for. A connection that is half dead never answers, and nothing else would tell. */
  const wait = () => {
    clearTimeout(patience);
    patience = window.setTimeout(lost, PATIENCE);
  };
  const say = (message: FromBoard) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(message));
    if (message.t === "next") wait();
  };
  const stop = () => {
    over = true;
    clearTimeout(renewal);
    clearTimeout(patience);
    ws.close();
  };
  const lost = () => {
    if (over) return;
    stop();
    on.lost(ready);
  };
  wait();
  const renewLater = () => {
    clearTimeout(renewal);
    renewal = window.setTimeout(() => ((unseen += 1) > UNSEEN ? lost() : say({ t: "next" })), QR_LASTS * 1000);
  };
  ws.addEventListener("open", () => say({ t: "links", links }));
  ws.addEventListener("message", (e) => {
    if (over) return;
    const message = JSON.parse(e.data) as ToBoard;
    if (message.t === "qr") {
      ready = true;
      clearTimeout(patience);
    }
    // A phone that has just come gets the whole time of a QR.
    if (message.t === "qr" || message.t === "in") renewLater();
    if (message.t === "in") unseen = 0;
    on.news(message);
  });
  ws.addEventListener("close", lost);
  ws.addEventListener("error", lost);
  return { say, end: stop };
}
/** How long a board keeps its phone when the visitor reads on, in milliseconds. */
export const GRACE = CODE_LASTS * 1000;
