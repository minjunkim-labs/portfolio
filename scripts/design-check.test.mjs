import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DESIGN_PATH, loadDesign, parseDesign, toCss } from "../design.mjs";
import { designErrors, ratio, sourceFiles } from "./design-check.mjs";
import { fontErrors, readFont } from "./font.mjs";
import { ogHtml, ogIsCurrent } from "./og.mjs";

const design = loadDesign();
const files = sourceFiles();
const withCss = (css) => designErrors(design, [...files, ["src/x.css", css]]);
const withAstro = (text) => designErrors(design, [...files, ["src/x.astro", text]]);

test("지금 문서와 코드는 통과한다", () => assert.deepEqual(designErrors(design, files), []));

test("명암비 계산이 WCAG 기준값과 같다", () => {
  assert.equal(ratio("#000000", "#ffffff"), 21);
  assert.equal(ratio("#767676", "#ffffff").toFixed(2), "4.54");
});

test("읽기 어려운 색으로 바꾸면 어느 화면의 무엇인지 알려 준다", () => {
  const tokens = new Map(design.tokens).set("--muted", { ...design.tokens.get("--muted"), light: "#4f9599" });
  const errors = designErrors({ ...design, tokens }, files);
  assert.ok(errors.some((e) => e.includes("밝은 화면에서 --muted와 --bg")), errors.join("\n"));
  assert.ok(!errors.some((e) => e.includes("어두운")));
});

for (const css of [
  "a { color: #ff0000; }",
  "a{color:#f00}",
  "a { color: #f00!important }",
  "a { color: rgb(1 2 3); }",
  "a { color: RGB(1 2 3); }",
  "a { color: hwb(0 0% 0%); }",
  "a { border: 1px solid red; }",
  "a { color : RED; }",
  "a { color: crimson; }",
  "a { background-image: linear-gradient(red, blue); }",
  "a { box-shadow: 0 0 4px black; }",
  "a { font-size: 13px; }",
  "a { font-size : 13px; }",
  "a { font: 13px Arial; }",
  "a { font-family: Arial; }",
  "a { border-radius: 8px; }",
  "a { border-top-left-radius: 8px; }",
  "a { border-radius: var(--radius) 8px; }",
  "a { color: var(--accnt); }",
  "a { --brand: red; }",
  "a { color: var(--text, red); }",
  "@media print { a:hover { color: red; } }",
]) {
  test(`막는다: ${css}`, () => assert.match(withCss(css).join("\n"), /^src\/x\.css:1: /m));
}

test("Astro 파일에서는 style 블록, style 속성, SVG 색 속성을 줄 번호와 함께 본다", () => {
  const errors = withAstro('---\n---\n<p style="color: red">x</p>\n<rect fill="gold" />\n<style>\n  a { color: tan; }\n</style>');
  assert.deepEqual(errors.map((e) => e.split(":")[1]).sort(), ["3", "4", "6"]);
});

for (const css of [
  "#add { margin: 0; }",
  "a:hover { color: var(--text); font: inherit; }",
  "a { background: url(/white.png); }",
  "a { border-radius: 0; font-size: inherit; }",
  "a { color: transparent; border-color: currentColor; }",
  "/* red #ff0000 */ a { margin: 0; }",
  'a::before { content: "red"; }',
]) {
  test(`막지 않는다: ${css}`, () => assert.deepEqual(withCss(css), []));
}

for (const tag of ['<b fill={"red"} />', "<b style={`color:red`} />", '<b style={{ color: "red" }} />', `<b style="background:url('x');color:red" />`, '<text font-size="12" />']) {
  test(`막는다: ${tag}`, () => assert.match(withAstro(tag).join("\n"), /^src\/x\.astro:1: /m));
}

test("스타일이 아닌 글은 보지 않는다", () => assert.deepEqual(withAstro('---\n// issue #123\n---\n<a href="#add">color: red;</a>'), []));

test("색이 아닌 값이나 없는 이름을 대비 줄에 쓰면 실패한다", () => {
  for (const back of ["--width", "--nope"]) {
    const errors = designErrors({ ...design, contrast: [{ line: 9, front: "--text", back, min: 4.5 }] }, files);
    assert.match(errors.join("\n"), /^DESIGN\.md:9: /m);
  }
});

test("읽지 못하는 줄과 빈 표는 건너뛰지 않고 멈춘다", () => {
  const md = readFileSync(DESIGN_PATH, "utf8");
  assert.throws(() => parseDesign(md.replace("| `--disc-alert` | `--disc-off` | 3 |", "| --disc-alert | --disc-off | 3 |")), /첫 칸은/);
  const row = "| `--disc-alert` | `--disc-off` | 3 |";
  assert.throws(() => parseDesign(md.replace(row, row.slice(2))), /표의 줄은/);
  assert.throws(() => parseDesign(md.replace(row, `\n${row}`)), /표의 줄은/);
  assert.throws(() => parseDesign(md.replace(/(## 대비[\s\S]*?)\|.*\|\n(\| ---)/, "$1$2")), /둘째 줄은/);
  assert.throws(() => parseDesign(md.replace(/(## 대비[\s\S]*?\| --- \| --- \| --- \|\n)(?:\|.*\n)+/, "$1")), /「대비」 표가 비어 있다/);
});

test("공유 이미지는 제목이나 쓰는 색이 바뀌면 달라진다", () => {
  const page = '<p class="motto">제목</p>';
  const before = ogHtml(design, page);
  assert.notEqual(ogHtml(design, '<p class="motto">새 제목</p>'), before);
  const tokens = new Map(design.tokens).set("--board", { light: "#fff3d6", dark: "#000000", line: 1 });
  assert.notEqual(ogHtml({ ...design, tokens }, page), before);
  assert.ok(ogIsCurrent());
});

test("글꼴 파일에 없는 글자, 원래 이름, 빠진 굵기 정보를 알려 준다", () => {
  const font = readFont();
  assert.ok(font.names.some((n) => n.text === "Minjun Sans"));
  assert.deepEqual(fontErrors(font, "김민준"), []);
  assert.match(fontErrors(font, "김鷹").join("\n"), /없는 글자가 있다\(鷹\)/);
  assert.match(fontErrors({ ...font, names: [{ id: 1, text: "Pretendard Variable" }] }, "김").join("\n"), /Pretendard가 남아/);
  assert.match(fontErrors({ ...font, styled: false }, "김").join("\n"), /STAT 표가 없다/);
});

test("쓰지 않는 값을 알려 준다", () => {
  const tokens = new Map(design.tokens).set("--old", { light: "#000000", dark: "#000000", line: 1 });
  assert.match(designErrors({ ...design, tokens }, files).join("\n"), /--old을 쓰는 곳이 없다/);
});

test("작업이 쓰는 바탕이 표에 없으면 알려 준다", () => {
  assert.match(designErrors(design, [...files, ["src/data/x.ts", 'tone: "gold"']]).join("\n"), /--tone-gold은 DESIGN\.md에 없다/);
});

test("표의 색 오타는 줄 번호와 함께 멈춘다", () => {
  const md = "## 색\n| 이름 | 밝은 | 어두운 | 곳 |\n| --- | --- | --- | --- |\n| `--bg` | #fff | #000000 | x |\n";
  assert.throws(() => parseDesign(md), /DESIGN\.md:4: --bg의 색 "#fff"/);
});

test("CSS에 두 화면의 값이 모두 들어간다", () => {
  const css = toCss(design);
  assert.match(css, /--bg: #85ced1;/);
  assert.match(css, /prefers-color-scheme: dark[\s\S]*--bg: #12292c;/);
  assert.match(css, /\[data-tone="tbn"\] \{ --bg: var\(--tone-tbn\); --bg-hover: var\(--tone-tbn-hover\); \}/);
  assert.doesNotMatch(css, /data-tone="tbn-hover"/);
});
