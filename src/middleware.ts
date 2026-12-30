// Keeps the Korean middle dot from starting a line: "서울" / "·경기" reads as a list mark. U+2060 forbids the break.
// Keeps the two ends of a period together, too.
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (_, next) => {
  const response = await next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  const html = await response.text();
  const body = html.indexOf("<body");
  return new Response(html.slice(0, body) + html.slice(body).replace(/(?<=[\p{L}\p{N}])·(?=[\p{L}\p{N}])/gu, "\u2060·").replace(/(?<=\d) – (?=\d)/g, "\u00a0–\u00a0"), response);
});
