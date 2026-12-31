// The only server part of the site: it joins the board of a visitor with the phone of the same visitor.
// Every board gets its own Durable Object. It passes messages on and stores nothing: codes live in the memory of the
// connection (its attachment), and a name is only passed on. When both sides are gone nothing is left.
import { DurableObject } from "cloudflare:workers";
import { PACKED, unpack } from "../src/board/pad.ts";
import { CODE_LASTS, CODE_LONG, ENDS, ROOM_LONG, secret, survives, TOKEN, VISIT_LASTS, type Links, type ToBoard, type ToPhone } from "../src/board/link.ts";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BOARD: DurableObjectNamespace<Board>;
}

/** The longest message that anyone may send: a picture of a name and a little more. And how many in ten seconds. */
const LONG = PACKED + 66;
const MANY = 200;
/** Wrong codes after which a board takes no phone any more. */
const TRIES = 10;
/** New codes that one board may ask for: about twenty minutes of QR codes. */
const CODES = 60;

type BoardNote = { room: string; links: Links; codes: { code: string; until: number }[]; made: number; wrong: number };
/** `over`: this phone was sent away. It may still be closing, and nothing that it says counts any more. */
type PhoneNote = { until: number; over?: boolean };

const say = (ws: WebSocket, message: ToBoard | ToPhone) => {
  try {
    ws.send(JSON.stringify(message));
  } catch {
    // It has just gone. Its close event tells the rest.
  }
};
const end = (ws: WebSocket, code: number) => {
  try {
    ws.close(code);
  } catch {
    // Closed already.
  }
};

export class Board extends DurableObject<Env> {
  /** Messages in the last ten seconds. Lost when the object sleeps, and it sleeps only when nobody sends. */
  private pace = new Map<WebSocket, { since: number; count: number }>();

  private get board() {
    return this.ctx.getWebSockets("board")[0];
  }
  /** The phones that belong to the board now: one, or none. */
  private get phones() {
    return this.ctx.getWebSockets("phone").filter((phone) => !(phone.deserializeAttachment() as PhoneNote).over);
  }
  /** Sends a phone away. Its close event is no news then, so who does it tells the board. */
  private dismiss(phone: WebSocket, code: number) {
    phone.serializeAttachment({ ...(phone.deserializeAttachment() as PhoneNote), over: true } satisfies PhoneNote);
    end(phone, code);
  }
  /** The phone has gone, or did something that it must not do. The board needs another QR. */
  private lose(phone: WebSocket, code: number) {
    this.dismiss(phone, code);
    const { board } = this;
    if (board) say(board, { t: "out" });
  }

  override async fetch(request: Request) {
    const token = new URL(request.url).pathname.split("/")[2] ?? "";
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    const now = Date.now();
    if (request.headers.get("X-Side") === "board") {
      this.ctx.acceptWebSocket(server, ["board"]);
      const note: BoardNote = { room: token, links: "each", codes: [], made: 0, wrong: 0 };
      this.renew(server, note);
      return new Response(null, { status: 101, webSocket: client });
    }
    const { board } = this;
    const note = board?.deserializeAttachment() as BoardNote | undefined;
    const code = token.slice(ROOM_LONG);
    const known = note && note.wrong < TRIES && note.codes.find((c) => c.code === code && c.until > now);
    if (!board || !known || this.phones.length) {
      if (board && note) board.serializeAttachment({ ...note, wrong: note.wrong + 1 });
      // Accepted like the others, so that the object can sleep even if the other side never answers the close.
      this.ctx.acceptWebSocket(server, ["late"]);
      end(server, ENDS.late);
      return new Response(null, { status: 101, webSocket: client });
    }
    // A code works once, and the codes before it are over as well. So nobody who sees the same QR can push this phone out.
    board.serializeAttachment({ ...note, codes: [] } satisfies BoardNote);
    this.ctx.acceptWebSocket(server, ["phone"]);
    server.serializeAttachment({ until: now + VISIT_LASTS * 1000 } satisfies PhoneNote);
    say(server, { t: "in" });
    say(board, { t: "in" });
    return new Response(null, { status: 101, webSocket: client });
  }

  /** A new QR. With a single connection it takes the place of the phone that is there; otherwise that phone keeps its own. */
  private renew(board: WebSocket, note: BoardNote) {
    if (note.made >= CODES) return end(board, ENDS.time);
    const now = Date.now();
    const code = secret(CODE_LONG);
    const codes = survives(note.links) ? note.codes.filter((c) => c.until > now) : [];
    board.serializeAttachment({ ...note, made: note.made + 1, wrong: 0, codes: [...codes, { code, until: now + CODE_LASTS * 1000 }].slice(-4) } satisfies BoardNote);
    if (!survives(note.links)) for (const phone of this.phones) {
      say(board, { t: "cut" });
      this.dismiss(phone, ENDS.cut);
    }
    say(board, { t: "qr", token: note.room + code });
  }

  override webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const [side] = this.ctx.getTags(ws);
    if (side === "late" || (side === "phone" && (ws.deserializeAttachment() as PhoneNote).over)) return;
    const refused = (code: number) => (side === "phone" ? this.lose(ws, code) : end(ws, code));
    const now = Date.now();
    const pace = this.pace.get(ws);
    if (!pace || now - pace.since > 10_000) this.pace.set(ws, { since: now, count: 1 });
    else if ((pace.count += 1) > MANY) return refused(ENDS.bad);
    if (typeof data !== "string" || data.length > LONG) return refused(ENDS.bad);
    let message: { t?: unknown; name?: unknown; links?: unknown } | null;
    try {
      message = JSON.parse(data);
    } catch {
      return refused(ENDS.bad);
    }
    const { board } = this;
    if (side === "board") {
      const note = ws.deserializeAttachment() as BoardNote;
      if (message?.t === "next") this.renew(ws, note);
      else if (message?.t === "links" && (message.links === "one" || message.links === "each")) ws.serializeAttachment({ ...note, links: message.links });
      else if (message?.t === "done") for (const phone of this.phones) say(phone, { t: "done" });
      else if (message?.t === "drop") for (const phone of this.phones) this.dismiss(phone, ENDS.left);
      else end(ws, ENDS.bad);
      return;
    }
    if ((ws.deserializeAttachment() as PhoneNote).until < now) return refused(ENDS.time);
    // Only a picture of 80 x 40 discs gets through, never a text.
    if (!board || (message?.t !== "draw" && message?.t !== "check") || !unpack(message.name)) return refused(ENDS.bad);
    say(board, { t: message.t, name: message.name as string });
  }

  override webSocketClose(ws: WebSocket) {
    this.gone(ws);
  }
  override webSocketError(ws: WebSocket) {
    this.gone(ws);
  }
  private gone(ws: WebSocket) {
    this.pace.delete(ws);
    const [side] = this.ctx.getTags(ws);
    if (side === "board") for (const phone of this.phones) this.dismiss(phone, ENDS.left);
    else if (side === "phone" && !(ws.deserializeAttachment() as PhoneNote).over && this.board && !this.phones.some((phone) => phone !== ws)) say(this.board, { t: "out" });
  }
}

const refuse = (status: number) => new Response(null, { status });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const [, part, token = ""] = url.pathname.split("/");
    // The address in the QR code. Its page is static and reads the code from the address.
    if (part === "P") {
      const page = await env.ASSETS.fetch(new Request(new URL("/pass/", url)));
      const headers = new Headers(page.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Robots-Tag", "noindex");
      headers.set("Referrer-Policy", "no-referrer");
      // public/_headers is only certain to cover files that Cloudflare serves without the script.
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      return new Response(page.body, { status: page.status, headers });
    }
    if (part !== "live") return env.ASSETS.fetch(request);
    if (request.headers.get("Upgrade") !== "websocket") return refuse(426);
    // Only the pages of this site may connect.
    if (request.headers.get("Origin") !== url.origin) return refuse(403);
    const phone = TOKEN.test(token);
    if (token && !phone) return refuse(404);
    const room = phone ? token.slice(0, ROOM_LONG) : secret(ROOM_LONG);
    const headers = new Headers({ Upgrade: "websocket", "X-Side": phone ? "phone" : "board" });
    return env.BOARD.getByName(room).fetch(new Request(new URL(`/live/${phone ? token : room}`, url), { headers }));
  },
};
