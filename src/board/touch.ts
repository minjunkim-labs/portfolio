// Direct touch on a board: a press, or something that the visitor takes and drags.
export type Point = { x: number; y: number };
export type Grip = {
  /** Something at this place can be taken. A finger on it then drags it instead of scrolling the page. */
  grabs(x: number, y: number, finger: boolean): boolean;
  /** It is taken, or dragged on. In discs, with fractions, and it may be outside of the board. */
  drag(x: number, y: number, first: boolean): void;
  release?(): void;
};

/** `at` turns a place in the window into discs, or null while the board shows something else. */
export function wireTouch(el: HTMLElement, at: (clientX: number, clientY: number) => Point | null, grip: () => Grip | undefined, press: (x: number, y: number) => void) {
  /** The finger that holds something, and what it took. The board may show another scene before it lets go. */
  let held: { id: number; by: Grip } | null = null;
  let dragged = false;
  const free = (e: PointerEvent, x: number, y: number) => !!grip()?.grabs(x, y, e.pointerType === "touch");
  // Only here can the page be kept from scrolling, and only when the finger is on something that can be taken.
  el.addEventListener("touchstart", (e) => {
    const touch = e.touches[0]!;
    const p = e.touches.length === 1 && at(touch.clientX, touch.clientY);
    if (p && e.cancelable && grip()?.grabs(p.x, p.y, true)) e.preventDefault();
  }, { passive: false });
  el.addEventListener("pointerdown", (e) => {
    dragged = false;
    const p = e.isPrimary && e.button === 0 && at(e.clientX, e.clientY);
    const by = grip();
    if (!p || !by || !free(e, p.x, p.y)) return;
    [held, dragged] = [{ id: e.pointerId, by }, true];
    el.setPointerCapture(e.pointerId);
    el.classList.add("holding");
    by.drag(p.x, p.y, true);
  });
  el.addEventListener("pointermove", (e) => {
    if (held === null) {
      const p = e.pointerType === "mouse" && at(e.clientX, e.clientY);
      el.classList.toggle("grab", !!p && free(e, p.x, p.y));
      return;
    }
    if (e.pointerId !== held.id) return;
    // A fast stroke has more places than frames.
    const all = e.getCoalescedEvents?.() ?? [];
    for (const one of all.length ? all : [e]) {
      const p = at(one.clientX, one.clientY);
      if (p) held.by.drag(p.x, p.y, false);
    }
  });
  const drop = (e: PointerEvent) => {
    if (e.pointerId !== held?.id) return;
    const { by } = held;
    held = null;
    el.classList.remove("holding");
    by.release?.();
  };
  el.addEventListener("pointerup", drop);
  el.addEventListener("pointercancel", drop);
  el.addEventListener("click", (e) => {
    const p = !dragged && at(e.clientX, e.clientY);
    dragged = false;
    if (p) press(Math.floor(p.x), Math.floor(p.y));
  });
}
