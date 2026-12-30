// The name that a visitor wrote, as discs.
import { pack, textBits, unpack } from "./pad.ts";

/** Where the name of the visitor stays until the tab is closed. Only this browser has it. */
const NAME = "visitor-name";
export const visitor = () => {
  try {
    return unpack(sessionStorage.getItem(NAME));
  } catch {
    return null;
  }
};
export const remember = (name: Uint8Array) => {
  try {
    sessionStorage.setItem(NAME, pack(name));
  } catch {
    // A browser that keeps nothing. The name then lives as long as the page.
  }
  dispatchEvent(new Event("visitor"));
};
export const written = (text: string) =>
  textBits(text, (width, height) => Object.assign(document.createElement("canvas"), { width, height }), getComputedStyle(document.documentElement).getPropertyValue("--font-body"));
