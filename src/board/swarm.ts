// The discs of one picture leave their places and land as another one. How far they are is up to the scroll, so it runs both ways.
import { OFF, ON, type Frame } from "./frame.ts";

type Place = { x: number; y: number; face: number };
/** Places in the order in which a hand of a clock meets them, so that neighbours fly together. */
function around(places: Place[]) {
  const [mx, my] = [places.reduce((s, p) => s + p.x, 0) / places.length, places.reduce((s, p) => s + p.y, 0) / places.length];
  return places.map((p) => ({ ...p, a: Math.atan2(p.y - my, p.x - mx) })).sort((a, b) => a.a - b.a);
}
/** Every place of a picture whose disc shows something. */
export const places = (f: Frame): Place[] =>
  [...f.data].flatMap((face, i) => (face === OFF ? [] : [{ x: i % f.cols, y: Math.floor(i / f.cols), face }]));

export function flights(from: Place[], to: Place[]) {
  const [a, b] = [around(from), around(to)];
  const count = Math.max(a.length, b.length);
  const all = Array.from({ length: count }, (_, i) => {
    const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
    return { from: a[Math.floor((i * a.length) / count)]!, to: b[Math.floor((i * b.length) / count)]!, wait: noise * 0.35, high: 4 + noise * 9, bend: (noise - 0.5) * 14, turns: 1 + Math.floor(noise * 3) };
  });
  /** Where all of them are, 0..1 on the way. */
  return (t: number) =>
    all.map(({ from, to, wait, high, bend, turns }) => {
      const p = Math.min(1, Math.max(0, (t - wait) / 0.65));
      const ease = p * p * (3 - 2 * p);
      const arc = Math.sin(p * Math.PI);
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const far = Math.hypot(dx, dy) || 1;
      return { x: from.x + dx * ease - (dy / far) * arc * bend, y: from.y + dy * ease + (dx / far) * arc * bend, lift: arc * high, face: ease < 0.5 ? ON : to.face, angle: ease * turns * Math.PI * 2 };
    });
}
