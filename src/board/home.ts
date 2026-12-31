// The home page: one board that follows the scroll from the first screen to the letter at the end.
// With reduced motion there is no big board: the picture beside each text is redrawn instead.
import { makeDesk } from "./desk.ts";
import * as desks from "./desk.ts";
import { EndingScene } from "./ending.ts";
import { Frame } from "./frame.ts";
import { remark } from "./pad.ts";
import { wireSiteCheck } from "./site.ts";
import { mountStage } from "./stage.ts";
import { forget, remember, visitor, written } from "./visitor.ts";

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const root = document.documentElement;
const blocks = [...document.querySelectorAll<HTMLElement>("[data-block]")];
const desk = makeDesk(blocks.slice(1));
const captions = [...document.querySelectorAll<HTMLElement>("#years [data-from]")];
const slot = $("#slot");

let stage: ReturnType<typeof mountStage> = null;
/** The scene on the board, or -1. The background and the bar go with it. */
let shown = -1;
let follow = () => {};
if (!desks.calm) {
  root.classList.add("live");
  stage = mountStage({
    canvas: $<HTMLCanvasElement>("#board"),
    hero: $("#hero"),
    face: $("#hero-face"),
    heroText: [...document.querySelectorAll<HTMLElement>(".hero-fade")],
    poke: $("#hero .poke"),
    slot,
    blocks,
    years: $("#years"),
    mail: $("#mail"),
    names: $("#names"),
    mailText: [...document.querySelectorAll<HTMLElement>("#contact .contact > div:not(.draw)")],
    scenes: desk.scenes,
    stops: captions.map((c) => Number(c.dataset.from)),
    onScene(i) {
      shown = i;
      follow();
      if (i < 0) return desk.depart();
      slot.classList.toggle("pressable", desk.pressable(i));
      desk.arrive(i);
    },
    onStep: desk.stepped,
    onCell: desk.press,
    grip: desk.grip,
    onMonth(month) {
      const now = captions.filter((c) => Number(c.dataset.from) <= month).at(-1);
      for (const c of captions) c.classList.toggle("now", c === now);
    },
    onWrite: (name) => remember(name),
    onPicture(n, pressed) {
      const poke = $("#hero .poke");
      poke.classList.toggle("busy", n > 0);
      for (const line of document.querySelectorAll<HTMLElement>("#hero .proof li")) line.classList.toggle("now", line.dataset.picture === String(n));
      // What the ring brought, for those who only hear the page.
      if (pressed) $("[role=status]", poke).textContent = poke.dataset.names!.split(",")[n]!;
    },
  });
  if (!stage) root.classList.remove("live");
}
desk.use(stage);

const toStill: (() => void)[] = [];
desk.onCalm(() => {
  // The page gets shorter without the board. What the visitor was reading stays in the window.
  const reading = [...document.querySelectorAll<HTMLElement>("#hero, [data-block], #years, #career, .career li, .others li, #contact")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().top < innerHeight * 0.5).at(-1)!;
  const { top } = reading.getBoundingClientRect();
  stage?.stop();
  stage = null;
  root.classList.remove("live");
  desk.use(null);
  for (const run of toStill) run();
  if (reading.id === "years") $("#career").scrollIntoView();
  else if (reading.id !== "hero") {
    // At most its lower half is above the window: without the board it may be shorter than before.
    const now = reading.getBoundingClientRect();
    scrollBy({ top: now.top - Math.max(top, -now.height / 2), behavior: "instant" });
  }
});

// On the first screen a line about a product turns the board to its picture.
for (const line of document.querySelectorAll<HTMLElement>("#hero .proof li")) {
  line.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && stage?.peek(Number(line.dataset.picture)));
  line.addEventListener("pointerleave", () => stage?.peek(0));
}

// ---------------------------------------------------------------- the way through the page

{
  const rail = $("#rail");
  const marks = [...rail.querySelectorAll<HTMLAnchorElement>("a[href^='#']")].map((link) => ({ link, target: $(link.getAttribute("href")!) }));
  const [hero, contact] = [$("#hero"), $("#contact")];
  // With the big board the career begins in the months that it shows.
  const career = marks.find(({ link }) => link.hash === "#career")!;
  const tones = blocks.filter((block) => block.dataset.tone);
  toStill.push(() => delete root.dataset.tone);
  const begin = () => (career.target = $(stage ? "#years" : "#career"));
  begin();
  toStill.push(begin);
  // A pointer goes to the months. The keyboard and screen readers go on to the text, because the months are only for the eye.
  career.link.addEventListener("click", (e) => {
    if (!stage || !e.detail) return;
    e.preventDefault();
    career.target.scrollIntoView();
  });
  let queued = 0;
  /** Whether the bar would lie on something to press, on its result, on what I did, or on the link to the whole story. */
  const covers = () => {
    const bar = innerHeight - rail.offsetHeight - 24;
    return [...document.querySelectorAll("#work .offer a, #work .controls, #work .role, #work .more")].some((e) => {
      const box = e.getBoundingClientRect();
      return box.top < innerHeight && box.bottom > bar;
    });
  };
  /** Where the page was when it last turned round. On a phone the bar makes room for the words while the page goes down. */
  let turned = scrollY;
  let down = false;
  /** A jump to a part of the page has just been asked for. The bar then goes out of the way, or it would lie on the controls there. */
  let jumped = !!location.hash;
  const update = () => {
    queued = 0;
    if (jumped) [turned, down, jumped] = [scrollY, true, false];
    if (down ? scrollY > turned : scrollY < turned) turned = scrollY;
    else if (Math.abs(scrollY - turned) > 24) [turned, down] = [scrollY, !down];
    rail.classList.toggle("tucked", down || covers());
    const between = hero.getBoundingClientRect().bottom < innerHeight * 0.6 && contact.getBoundingClientRect().top > innerHeight * 0.7;
    rail.classList.toggle("on", between);
    rail.inert = !between;
    const passed = <T>(list: T[], box: (item: T) => Element) => list.filter((item) => box(item).getBoundingClientRect().top < innerHeight * 0.5).at(-1);
    const later = marks.slice(marks.indexOf(career)).some(({ target }) => target.getBoundingClientRect().top < innerHeight * 0.5);
    // The case that is on the board, which a press can bring up before the scroll does.
    const block = stage && shown >= 0 && !later ? blocks[shown + 1] : undefined;
    // The page keeps the background of the last case until the months have covered it.
    const tone = stage && (block ?? passed(tones, (e) => e))?.dataset.tone;
    if (tone) root.dataset.tone = tone;
    else delete root.dataset.tone;
    const here = block ? marks.find(({ target }) => target === block) : passed(marks, ({ target }) => target);
    for (const mark of marks) {
      if (mark === here) mark.link.setAttribute("aria-current", "true");
      else mark.link.removeAttribute("aria-current");
    }
  };
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest?.("a[href^='#']")) return;
    jumped = true;
    queued ||= requestAnimationFrame(update);
  });
  addEventListener("scroll", () => (queued ||= requestAnimationFrame(update)), { passive: true });
  addEventListener("resize", update);
  follow = () => (queued ||= requestAnimationFrame(update));
  // Another part of a case brings other controls, and the bar may then lie on them although nobody scrolled.
  const sizes = new ResizeObserver(follow);
  for (const e of document.querySelectorAll("#work .controls")) sizes.observe(e);
  rail.hidden = false;
  update();
}

// ---------------------------------------------------------------- contact

{
  const tools = $("#guest");
  const field = $<HTMLInputElement>("input", tools);
  const erase = $<HTMLButtonElement>("button", tools);
  const note = $(".note", tools);
  const usual = note.textContent!;
  const picture = new EndingScene();
  /** Shows the name on the moving board, and in the picture that stands for it. */
  const show = () => {
    const name = visitor();
    const some = name?.includes(1) ? name : null;
    stage?.welcome(some);
    picture.name = some;
    const frame = new Frame();
    picture.draw(frame);
    desks.repaint($<SVGSVGElement>("#contact .still"), frame);
    erase.disabled = !some;
  };
  let own = false;
  // From the scene of the mobile ID, or from a hand on this board.
  addEventListener("visitor", () => {
    if (!own) [field.value, note.textContent] = ["", usual];
    show();
  });
  field.addEventListener("input", () => {
    own = true;
    const text = written(field.value);
    if (text.shown) remember(text.name);
    else forget();
    const said = remark(field.value, text) || usual;
    if (note.textContent !== said) note.textContent = said;
    own = false;
  });
  // The keyboard of a phone goes, and the names are in sight.
  field.addEventListener("keydown", (e) => e.key === "Enter" && !e.isComposing && field.blur());
  erase.addEventListener("click", () => {
    forget();
    field.focus();
  });
  tools.hidden = false;
  show();
  toStill.push(show);
  wireSiteCheck($<HTMLButtonElement>("#check-site button"), $("#check-site [data-site]"));
  $("#check-site").hidden = false;
  $("#contact .email").addEventListener("click", () => stage?.cheer());
}
