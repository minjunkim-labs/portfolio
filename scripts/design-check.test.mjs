import assert from "node:assert/strict";
import test from "node:test";
import { loadDesign, parseDesign, toCss } from "../design.mjs";
import { designErrors, ratio, sourceFiles } from "./design-check.mjs";

const design = loadDesign();
const files = sourceFiles();
const withLine = (css) => designErrors(design, [...files, ["src/x.astro", css]]);

test("지금 문서와 코드는 통과한다", () => assert.deepEqual(designErrors(design, files), []));

test("명암비 계산이 WCAG 기준값과 같다", () => {
  assert.equal(ratio("#000000", "#ffffff"), 21);
  assert.equal(ratio("#767676", "#ffffff").toFixed(2), "4.54");
});

test("읽기 어려운 색으로 바꾸면 어느 화면의 무엇인지 알려 준다", () => {
  const tokens = new Map(design.tokens).set("--accent", { ...design.tokens.get("--accent"), light: "#85ced1" });
  const errors = designErrors({ ...design, tokens }, files);
  assert.ok(errors.some((e) => e.includes("밝은 화면에서 --bg와 --accent")), errors.join("\n"));
  assert.ok(!errors.some((e) => e.includes("어두운")));
});

for (const [name, css] of [
  ["색 값", "a { color: #ff0000; }"],
  ["색 함수", "a { color: rgb(1 2 3); }"],
  ["색 이름", "a { border: 1px solid red; }"],
  ["글자 크기", "a { font-size: 13px; }"],
  ["글꼴", "a { font-family: Arial; }"],
  ["모서리", "a { border-radius: 8px; }"],
  ["없는 이름", "a { color: var(--accnt); }"],
  ["코드에서 정한 변수", "  --accent: 1px;"],
]) {
  test(`코드에 직접 적은 ${name}을 막는다`, () => assert.match(withLine(css).join("\n"), /^src\/x\.astro:1: /m));
}

test("앵커 링크와 변수는 막지 않는다", () => assert.deepEqual(withLine('<a href="#add">x</a> a { color: var(--text); font: inherit; }'), []));

test("쓰지 않는 값을 알려 준다", () => {
  const tokens = new Map(design.tokens).set("--old", { light: "#000000", dark: "#000000", line: 1 });
  assert.match(designErrors({ ...design, tokens }, files).join("\n"), /--old을 쓰는 곳이 없다/);
});

test("표의 색 오타는 줄 번호와 함께 멈춘다", () => {
  const md = "## 색\n| `--bg` | #fff | #000000 | x |\n## 대비\n## 글자\n## 모양\n";
  assert.throws(() => parseDesign(md), /DESIGN\.md:2: --bg의 색 "#fff"/);
});

test("CSS에 두 화면의 값이 모두 들어간다", () => {
  const css = toCss(design);
  assert.match(css, /--accent: #0b6b70;/);
  assert.match(css, /prefers-color-scheme: dark[\s\S]*--accent: #85ced1;/);
});
