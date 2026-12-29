// Small disc pictures for the works without a scene. Each one is drawn from the numbers or the structure in its own text.
import { Frame, ON, PAPER } from "./frame.ts";

type Dots = { cols: number; rows: number; caption: string; draw(f: Frame): void };

/** Fills cells left to right, top to bottom, inside a block `w` wide. */
function count(f: Frame, x: number, y: number, w: number, n: number, face: typeof ON | typeof PAPER = ON) {
  for (let i = 0; i < n; i += 1) f.set(x + (i % w), y + Math.floor(i / w), face);
}

export const dots: Record<string, Dots> = {
  imageio: {
    cols: 44,
    rows: 5,
    caption: "디스크 하나가 약 3MB입니다. 디코딩 크기가 218개에서 진한 하나로 줄었습니다(모두 계산값).",
    draw(f) {
      count(f, 0, 0, 44, Math.round(653 / 3), PAPER);
      f.set(0, 0, ON);
    },
  },
  "qr-session": {
    cols: 22,
    rows: 13,
    caption: "QR이 바뀌어도, 진행 중인 연결은 그대로 둡니다.",
    draw(f) {
      f.art(0, 0, ["#####.#.#####", "#...#..##...#", "#.#.#.#.#.#.#", "#...#.#.#...#", "#####..######", "......#......", "#.##.#.##.#.#", ".....##...##.", "#####.#.##..#", "#...#..#..##.", "#.#.#.##.#..#", "#...#..#.##..", "#####.#..#.##"], ON);
      for (const y of [4, 8]) f.rect(14, y, 5, 1, PAPER);
      f.box(18, 1, 4, 11, ON);
    },
  },
  "ios-sdk": {
    cols: 22,
    rows: 13,
    caption: "가운데가 Swift SDK, 둘러싼 선이 Objective-C facade입니다.",
    draw(f) {
      f.box(2, 1, 18, 11, PAPER);
      f.rect(6, 4, 10, 5, ON);
    },
  },
  "ci-disk": {
    cols: 22,
    rows: 13,
    caption: "점 하나가 1%입니다. 왼쪽이 치우기 전, 오른쪽이 뒤입니다.",
    draw(f) {
      count(f, 0, 1, 10, 100);
      count(f, 12, 1, 10, 43);
    },
  },
  smallnext: {
    cols: 22,
    rows: 13,
    caption: "디스크 하나가 약 1초입니다. 위가 줄이기 전, 아래가 뒤입니다.",
    draw(f) {
      f.rect(0, 2, 17, 3, PAPER);
      f.rect(0, 8, 14, 3, ON);
    },
  },
  runstir: {
    cols: 22,
    rows: 13,
    caption: "아래 서버도 응답은 했지만, 다른 프로젝트의 서버였습니다.",
    draw(f) {
      f.rect(0, 5, 3, 3, ON);
      f.box(14, 0, 8, 5, ON);
      f.rect(14, 8, 8, 5, PAPER);
      f.rect(4, 6, 4, 1, PAPER);
      f.rect(7, 6, 1, 5, PAPER);
      f.rect(7, 10, 6, 1, PAPER);
    },
  },
  "repo-office": {
    cols: 22,
    rows: 13,
    caption: "네모 하나가 PR 하나입니다. 23개 중 진한 20개를 사람이 병합했습니다.",
    draw(f) {
      for (let i = 0; i < 23; i += 1) f.rect((i % 7) * 3 + 1, Math.floor(i / 7) * 3 + 1, 2, 2, i < 20 ? ON : PAPER);
    },
  },
};
