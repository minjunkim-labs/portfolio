// The name that a visitor wrote, as discs.
import { pack, textBits, unpack } from "./pad.ts";

/** Where the name of the visitor stays until the tab is closed. Only this browser has it. */
const NAME = "visitor-name";
/** How often a name was wiped off in this tab, without the name. The browser may bring back a page as it was left, and that page learns from this number that its name is gone, also when another one was written since. */
const WIPES = "visitor-wipes";
/** For a browser that keeps nothing: the name then lives as long as the page. */
let spoken: Uint8Array | null = null;
/** Null: nothing is there. Undefined: this browser lets nobody look. */
const look = (key: string) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return undefined;
  }
};
/** What this page last knew of the store. */
let known = { name: look(NAME), wipes: look(WIPES) };
export const visitor = () => unpack(look(NAME)) ?? spoken;
/** Tells everything that shows the name. */
const tell = () => {
  known = { name: look(NAME), wipes: look(WIPES) };
  dispatchEvent(new CustomEvent("visitor"));
};
/** The name that this page had is gone from every board of the page. `by` is the one that wiped it off. */
const wiped = (by?: object) => {
  spoken = null;
  dispatchEvent(new CustomEvent("visitor-wiped", { detail: by }));
  tell();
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
  try {
    sessionStorage.removeItem(NAME);
    sessionStorage.setItem(WIPES, String(Number(look(WIPES)) + 1));
  } catch {
    // Nothing was kept.
  }
  wiped(by);
};
/** Runs when the name was wiped off somewhere else. A field that is being written in stays as it is. */
export const onForget = (self: object, run: () => void) => addEventListener("visitor-wiped", (e) => (e as CustomEvent).detail !== self && run());
if (typeof addEventListener === "function") {
  // Back on a page that the browser had put aside: another page may have wiped the name off meanwhile, or changed it. Where nobody can look, the old name goes to be safe.
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    const wipes = look(WIPES);
    if (wipes === undefined || wipes !== known.wipes) wiped();
    else if (look(NAME) !== known.name) tell();
  });
}
export const written = (text: string) =>
  textBits(
    text,
    (width, height) => Object.assign(document.createElement("canvas"), { width, height }),
    // The font of the site has only the letters of the site. A name in two fonts would be uneven, so it takes those of the device.
    getComputedStyle(document.documentElement).getPropertyValue("--font-body").replace(/^\s*"Minjun Sans",\s*/, ""),
  );
