// The name that a visitor wrote, as discs.
import { pack, textBits, unpack } from "./pad.ts";

/** Where the name of the visitor stays until the tab is closed. Only this browser has it. */
const NAME = "visitor-name";
/** For a browser that keeps nothing: the name then lives as long as the page. */
let spoken: Uint8Array | null = null;
/** What this page last knew of the store. */
let known: string | null = null;
const kept = () => {
  try {
    return sessionStorage.getItem(NAME);
  } catch {
    return null;
  }
};
export const visitor = () => unpack(kept()) ?? spoken;
/** Tells everything that shows the name. `by` is the one that changed it. */
const tell = (by?: object) => {
  known = kept();
  dispatchEvent(new CustomEvent("visitor", { detail: by }));
};
export const remember = (name: Uint8Array) => {
  spoken = null;
  try {
    sessionStorage.setItem(NAME, pack(name));
  } catch {
    spoken = name.slice();
  }
  tell();
};
/** The name is gone everywhere: from the store, and from every board that shows it. */
export const forget = (by?: object) => {
  spoken = null;
  try {
    sessionStorage.removeItem(NAME);
  } catch {
    // Nothing was kept.
  }
  tell(by);
};
/** Runs when the name was wiped off somewhere else. A field that is being written in stays as it is. */
export const onForget = (self: object, run: () => void) => addEventListener("visitor", (e) => (e as CustomEvent).detail !== self && !visitor() && run());
if (typeof addEventListener === "function") {
  known = kept();
  // Back on a page that the browser had put aside: the name may have changed on another page meanwhile.
  addEventListener("pageshow", (e) => e.persisted && kept() !== known && tell());
}
export const written = (text: string) =>
  textBits(
    text,
    (width, height) => Object.assign(document.createElement("canvas"), { width, height }),
    // The font of the site has only the letters of the site. A name in two fonts would be uneven, so it takes those of the device.
    getComputedStyle(document.documentElement).getPropertyValue("--font-body").replace(/^\s*"Minjun Sans",\s*/, ""),
  );
