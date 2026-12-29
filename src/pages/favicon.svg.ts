import md from "../../DESIGN.md?raw";
import { parseDesign } from "../../design.mjs";

// Built from DESIGN.md so the tab icon follows the brand color.
export function GET() {
  const { tokens } = parseDesign(md);
  const color = (name: string) => tokens.get(name)!.light;
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="${color("--text")}"/><text x="32" y="44" text-anchor="middle" font-family="system-ui,sans-serif" font-size="34" font-weight="700" fill="${color("--brand")}">민</text></svg>\n`,
    { headers: { "Content-Type": "image/svg+xml" } },
  );
}
