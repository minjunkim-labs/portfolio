// Small disc pictures for the works without a scene. Each one is drawn from the numbers or the structure in its own text.
import { COLS, COUNT, Frame, ON, PAPER, ROWS } from "./frame.ts";
import type { Scene } from "./scenes.ts";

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
  startup: {
    cols: 22,
    rows: 13,
    caption: "세 곳에서 온 요청이 실행 중인 작업 하나를 함께 씁니다.",
    draw(f) {
      for (const y of [0, 5, 10]) f.rect(0, y, 4, 3, PAPER);
      for (let i = 0; i < 6; i += 1) {
        f.set(5 + i, 1 + Math.floor((i * 5) / 6), PAPER);
        f.set(5 + i, 6, PAPER);
        f.set(5 + i, 11 - Math.floor((i * 5) / 6), PAPER);
      }
      f.rect(12, 3, 7, 7, ON);
    },
  },
  "ios-26-4": {
    cols: 22,
    rows: 13,
    caption: "멈춘 시작 화면(왼쪽)과 고친 뒤 열린 화면입니다.",
    draw(f) {
      f.box(1, 0, 9, 13, PAPER);
      for (const [x, y] of [[5, 4], [7, 5], [7, 7], [5, 8], [3, 7], [3, 5]] as const) f.set(x, y, PAPER);
      f.box(12, 0, 9, 13, ON);
      f.rect(14, 3, 5, 3, ON);
      for (const x of [14, 17]) f.rect(x, 7, 2, 3, ON);
    },
  },
  "web-deploy": {
    cols: 22,
    rows: 13,
    caption: "두 파일의 무늬가 똑같을 때만 배포 성공입니다.",
    draw(f) {
      const pattern = ["##.#..##.", "#..##.#.#", ".#.#..##.", "###..#..#", "..#.###..", "#.##..#.#", ".#..#.##.", "##.#.#..#", ".#.##..#."];
      f.art(0, 2, pattern, ON);
      f.art(13, 2, pattern, PAPER);
      f.rect(10, 5, 2, 1, ON);
      f.rect(10, 7, 2, 1, ON);
    },
  },
  "tbn-force-update": {
    cols: 22,
    rows: 13,
    caption: "버전 조회가 실패해도 문은 열려 있습니다.",
    draw(f) {
      for (let i = 0; i < 4; i += 1) f.art(i * 5, 5, [".#.", "###", ".#.", "#.#"], i < 2 ? PAPER : ON);
      f.rect(9, 0, 1, 4, PAPER);
      f.rect(9, 10, 1, 3, PAPER);
      f.rect(9, 0, 13, 1, PAPER);
      f.rect(9, 12, 13, 1, PAPER);
    },
  },
  "queue-lab": {
    cols: 50,
    rows: 20,
    caption: "디스크 하나가 접수한 작업 하나입니다. 1,000개가 모두 남았습니다.",
    draw: (f) => count(f, 0, 0, 50, 1000),
  },
  "sdk-flaky": {
    cols: COLS,
    rows: ROWS,
    caption: "디스크 하나가 테스트 한 번입니다. 2,400번 중 빈 곳 15개가 실패입니다(자리는 임의).",
    draw(f) {
      count(f, 0, 0, COLS, COUNT);
      for (let i = 0; i < 15; i += 1) f.data[(i * 1607 + 311) % COUNT] = 0;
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

/** The same picture as large as it fits on the board, for the page of a work that has no scene. */
export function dotsScene(id: string): Scene {
  const { cols, rows, draw } = dots[id]!;
  const small = new Frame(cols, rows);
  draw(small);
  const scale = Math.max(1, Math.floor(Math.min((COLS - 4) / cols, (ROWS - 4) / rows)));
  const [x, y] = [Math.floor((COLS - cols * scale) / 2), Math.floor((ROWS - rows * scale) / 2)];
  return {
    step: () => false,
    draw(f) {
      for (let i = 0; i < small.data.length; i += 1) {
        const face = small.data[i] as typeof ON;
        if (face) f.rect(x + (i % cols) * scale, y + Math.floor(i / cols) * scale, scale, scale, face);
      }
    },
  };
}
