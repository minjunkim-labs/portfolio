// The few parts of the Workers runtime that worker/index.ts uses. The full types would be one more dependency.
declare module "cloudflare:workers" {
  export abstract class DurableObject<Env = unknown> {
    protected ctx: {
      acceptWebSocket(ws: WebSocket, tags?: string[]): void;
      getWebSockets(tag?: string): WebSocket[];
      getTags(ws: WebSocket): string[];
    };
    protected env: Env;
    constructor(ctx: unknown, env: Env);
    fetch?(request: Request): Response | Promise<Response>;
    webSocketMessage?(ws: WebSocket, message: string | ArrayBuffer): void | Promise<void>;
    webSocketClose?(ws: WebSocket, code: number, reason: string, wasClean: boolean): void | Promise<void>;
    webSocketError?(ws: WebSocket, error: unknown): void | Promise<void>;
  }
}
interface DurableObjectNamespace<_T> {
  getByName(name: string): { fetch(request: Request): Promise<Response> };
}
interface WebSocket {
  accept(): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}
interface ResponseInit {
  webSocket?: WebSocket;
}
declare class WebSocketPair {
  0: WebSocket;
  1: WebSocket;
}
