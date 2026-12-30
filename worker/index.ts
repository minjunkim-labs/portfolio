// The only server part of the site: it joins the board of a visitor with the phone of the same visitor.
// Every board gets its own Durable Object. It passes messages on and stores nothing: codes live in the memory of the
// connection (its attachment), and a name is only passed on. When both sides are gone nothing is left.
import { DurableObject } from "cloudflare:workers";
import { unpack } from "../src/board/pad.ts";
import { CODE_LASTS, CODE_LONG, ENDS, ROOM_LONG, secret, survives, TOKEN, VISIT_LASTS, type Links, type ToBoard, type ToPhone } from "../src/board/link.ts";

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BOARD: DurableObjectNamespace<Board>;
}

/** The longest message that anyone may send, and how many in ten seconds. */
const LONG = 200;
const MANY = 200;
/** Wrong codes after which a board takes no phone any more. */
const TRIES = 10;
/** New codes that one board may ask for: about twenty minutes of QR codes. */
const CODES = 60;

type BoardNote = { room: string; links: Links; codes: { code: string; until: number }[]; made: number; wrong: number };
type PhoneNote = { code: string; until: number };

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
  private get phones() {
    return this.ctx.getWebSockets("phone");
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
    if (!board || !known) {
      if (board && note) board.serializeAttachment({ ...note, wrong: note.wrong + 1 });
      server.accept();
      server.close(ENDS.late);
      return new Response(null, { status: 101, webSocket: client });
    }
    // One phone at a time is on the board. A page that was loaded again takes over from itself.
    for (const phone of this.phones) end(phone, ENDS.busy);
    this.ctx.acceptWebSocket(server, ["phone"]);
    server.serializeAttachment({ code, until: now + VISIT_LASTS * 1000 } satisfies PhoneNote);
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
    board.serializeAttachment({ ...note, made: note.made + 1, codes: [...codes, { code, until: now + CODE_LASTS * 1000 }].slice(-4) } satisfies BoardNote);
    if (!survives(note.links)) for (const phone of this.phones) {
      say(board, { t: "cut" });
      end(phone, ENDS.cut);
    }
    say(board, { t: "qr", token: note.room + code });
  }

  override webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    const now = Date.now();
    const pace = this.pace.get(ws);
    if (!pace || now - pace.since > 10_000) this.pace.set(ws, { since: now, count: 1 });
    else if ((pace.count += 1) > MANY) return end(ws, ENDS.bad);
    if (typeof data !== "string" || data.length > LONG) return end(ws, ENDS.bad);
    let message: { t?: unknown; name?: unknown; links?: unknown } | null;
    try {
      message = JSON.parse(data);
    } catch {
      return end(ws, ENDS.bad);
    }
    const { board } = this;
    if (ws === board) {
      const note = ws.deserializeAttachment() as BoardNote;
      if (message?.t === "next") this.renew(ws, note);
      else if (message?.t === "links" && (message.links === "one" || message.links === "each")) ws.serializeAttachment({ ...note, links: message.links });
      else if (message?.t === "done") for (const phone of this.phones) say(phone, { t: "done" });
      else if (message?.t === "drop") for (const phone of this.phones) end(phone, ENDS.left);
      else end(ws, ENDS.bad);
      return;
    }
    if ((ws.deserializeAttachment() as PhoneNote).until < now) return end(ws, ENDS.time);
    // Only a picture of 40 x 20 discs gets through, never a text.
    if (!board || (message?.t !== "draw" && message?.t !== "check") || !unpack(message.name)) return end(ws, ENDS.bad);
    say(board, { t: message.t, name: message.name as string });
  }

  override webSocketClose(ws: WebSocket, code: number) {
    this.gone(ws, code);
  }
  override webSocketError(ws: WebSocket) {
    this.gone(ws, 0);
  }
  private gone(ws: WebSocket, code: number) {
    this.pace.delete(ws);
    if (this.ctx.getTags(ws).includes("board")) {
      for (const phone of this.phones) end(phone, ENDS.left);
      return;
    }
    // A phone that another one replaced, or that a new QR cut, is no news for the board.
    const { board } = this;
    if (board && code !== ENDS.busy && code !== ENDS.cut && !this.phones.some((phone) => phone !== ws)) say(board, { t: "out" });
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
