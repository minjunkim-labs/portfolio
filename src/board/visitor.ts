// The name that a visitor wrote, as discs.
import { pack, textBits, unpack } from "./pad.ts";

/** Where the name of the visitor stays until the tab is closed. Only this browser has it. */
const NAME = "visitor-name";
/** For a browser that keeps nothing: the name then lives as long as the page. */
let spoken: Uint8Array | null = null;
export const visitor = () => {
  try {
    return unpack(sessionStorage.getItem(NAME)) ?? spoken;
  } catch {
    return spoken;
  }
};
export const remember = (name: Uint8Array) => {
  spoken = null;
  try {
    sessionStorage.setItem(NAME, pack(name));
  } catch {
    spoken = name.slice();
  }
  dispatchEvent(new Event("visitor"));
};
/** The name is gone everywhere: from the store, and from every board that shows it. */
export const forget = () => {
  spoken = null;
  try {
    sessionStorage.removeItem(NAME);
  } catch {
    // Nothing was kept.
  }
  dispatchEvent(new Event("visitor"));
};
export const written = (text: string) =>
  textBits(
    text,
    (width, height) => Object.assign(document.createElement("canvas"), { width, height }),
    // The font of the site has only the letters of the site. A name in two fonts would be uneven, so it takes those of the device.
    getComputedStyle(document.documentElement).getPropertyValue("--font-body").replace(/^\s*"Minjun Sans",\s*/, ""),
  );
