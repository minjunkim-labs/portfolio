import { readFileSync } from "node:fs";
import { chromium, expect, test, type Locator, type Page } from "@playwright/test";
import { loadDesign } from "../design.mjs";
import { works } from "../src/data/works.ts";

test("PC 너비에서도 제목이 글자 하나씩 세로로 꺾이지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const h1 = await page.locator("h1").boundingBox();
  expect(h1!.width).toBeGreaterThan(400);
  expect(h1!.height).toBeLessThan(250);
});

test("공유 카드·canonical·파비콘이 한 번의 슬래시로 나온다", async ({ page, request }) => {
  await page.goto("/");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toBe("https://portfolio.minjunkim-dev.workers.dev/og.png");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://portfolio.minjunkim-dev.workers.dev/");
  expect((await request.get("/og.png")).status()).toBe(200);
  expect((await request.get("/favicon.svg")).status()).toBe(200);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg");
});

test("404는 noindex이고 canonical·공유 카드가 없다", async ({ page }) => {
  await page.goto("/404.html");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[property="og:url"]')).toHaveCount(0);
});

test("따로 놓인 링크와 버튼의 누르는 영역이 44px 이상이다", async ({ page }) => {
  for (const [path, count] of [["/", 25], ["/about/", 8], ["/writing/", 7], ["/work/ios-26-4/", 6], ["/none", 5]] as const) {
    await page.goto(path);
    const targets = await page.locator(".site-nav a, .button:visible, .choice label:visible, .range input:visible, .file input:visible, #guest input, .more, .list-links a, .out, .next a, #rail a:visible, .offer a, h2 > a, h3 > a").all();
    expect(targets.length, path).toBeGreaterThanOrEqual(count);
    for (const target of targets) {
      const box = await target.boundingBox();
      expect(box!.height + 0.5, `${path} ${await target.textContent()}`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("작업 15개가 첫 화면에서 모두 이어지고, 저마다 역할을 적은 페이지가 있다", async ({ page }) => {
  await page.goto("/");
  const links = await page.locator('main a[href^="/work/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
  expect(new Set(links).size).toBe(15);
  // The order the owner chose: the widest responsibility first.
  expect(await page.locator(".scene[id]").evaluateAll((els) => els.map((e) => e.id))).toEqual(["tbn-app", "qr-session", "cs-answer", "myd-app"]);
  const roles = page.locator(".scene[id] .role");
  await expect(roles).toHaveCount(4);
  for (const role of await roles.all()) await expect(role).not.toBeEmpty();
  // Five of the other works are in sight, the rest one press away.
  await expect(page.locator(".others li:visible")).toHaveCount(5);
  await page.getByText("다른 작업 6개 더 보기").click();
  await expect(page.getByText("다른 작업 6개 접기")).toBeVisible();
  await expect(page.locator(".others li:visible")).toHaveCount(11);
  for (const link of links) {
    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("header").getByText("맡은 일.")).toBeVisible();
    await expect(page.locator(".bench.moving canvas")).toBeVisible();
  }
});

/** Brings a scene to the reading position and returns its part of the page. */
async function scene(page: Page, id: string) {
  const root = page.locator(`#${id}`);
  await root.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY + 40));
  return { root, output: root.locator("output") };
}

/** Up into the words above the button and the controls. The bar stays away while it would lie on one of them. */
const upToWords = (page: Page) =>
  page.evaluate(() => {
    // The last button that has come into the window belongs to the case that is being read.
    const tops = [...document.querySelectorAll("#work .detail")].map((e) => e.getBoundingClientRect().top);
    scrollBy(0, tops.filter((top) => top < innerHeight).at(-1)! - innerHeight - 20);
  });

/** The controls of the four cases on the home page, with the big board and with the still pictures. */
async function tryMainScenes(page: Page) {
  const radio = await scene(page, "tbn-app");
  // The car has driven over the first border by itself, and all three went along.
  await expect(radio.output).toContainText("지금은 충남 지역입니다. 기본 방송국, 푸시 알림, 제보 전화가 모두 충남에 맞춰졌습니다.", { timeout: 10_000 });
  // The words say 13 regions, and every one of them can be chosen.
  const names = await radio.root.locator(".choice label").allTextContents();
  expect(names.map((name) => name.trim())).toEqual(["경인", "강원", "충북", "충남", "대전", "전북", "광주", "대구", "경북", "울산", "부산", "경남", "제주"]);
  for (const name of [...names.slice(4), ...names.slice(0, 4)]) {
    await radio.root.getByRole("radio", { name: name.trim() }).check();
    await expect(radio.output).toContainText(`모두 ${name.trim()}에 맞춰졌습니다`);
  }

  const qr = await scene(page, "qr-session");
  // My name is the example, until the visitor writes over it or wipes it off.
  await expect(qr.output).toContainText("제 이름은 예시입니다");
  await qr.root.getByRole("button", { name: "지우기" }).click();
  await qr.root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect(qr.output).toContainText("먼저 이름을 써 주세요");
  await qr.root.getByRole("textbox", { name: "이름" }).fill("민준");
  await expect(qr.output).toContainText("신분증이 발급됐습니다");
  await qr.root.getByRole("textbox", { name: "이름" }).press("Enter");
  await expect(qr.output).toContainText("인터넷 없이, QR에 담긴 증명을 검사했습니다", { timeout: 10_000 });

  const answer = await scene(page, "cs-answer");
  await expect(answer.output).toContainText("FAQ에 답이 없는 질문 2개에도 AI가 답합니다", { timeout: 10_000 });
  await answer.root.getByRole("slider").fill("9");
  await expect(answer.output).toContainText("까지 사람에게 넘깁니다. 기준이 너무 높습니다");
  await answer.root.getByRole("slider").fill("5");
  await expect(answer.output).toContainText("질문 27개에는 답하고, 답이 없는 3개는 사람에게 넘깁니다");
  await answer.root.getByRole("radio", { name: "운영 전 시험 결과" }).check();
  await expect(answer.output).toContainText("답이 있는 27개는 맞는 FAQ를 찾았고, 답이 없는 3개에는 답하지 않았습니다", { timeout: 10_000 });

  const myd = await scene(page, "myd-app");
  // The first kind of data goes by itself, or is there from the start without motion. The visitor adds the others.
  await expect(myd.output).toContainText("쇼핑 데이터를 기업에 제공하고 포인트를 받았습니다. 남은 2종", { timeout: 10_000 });
  for (const name of ["건강검진", "진료기록"]) await myd.root.getByRole("checkbox", { name }).check();
  await expect(myd.output).toContainText("쇼핑, 건강검진, 진료기록 데이터를 모두 제공하고 포인트를 받았습니다", { timeout: 10_000 });
  await myd.root.getByRole("checkbox", { name: "진료기록" }).uncheck();
  await expect(myd.output).toContainText("쇼핑, 건강검진 데이터를 기업에 제공하고 포인트를 받았습니다. 남은 1종", { timeout: 10_000 });
  await release(myd);
  // The two smaller stories are on the page of the case only.
  await expect(myd.root.locator("input[name=chapter]")).toHaveCount(2);
  await expect(myd.root).not.toContainText("653MB");
}

/** The hours from the urgent review to the release, on the home page and on the page of the case. */
async function release({ root, output }: { root: Locator; output: Locator }) {
  await root.getByRole("radio", { name: "멈춘 앱 긴급 배포" }).check();
  await expect(output).toContainText("3시간이 지났습니다", { timeout: 10_000 });
  await expect(root.getByRole("slider")).toHaveValue("3");
  await root.getByRole("slider").press("ArrowRight");
  await expect(output).toContainText("4시간이 지났습니다");
  await root.getByRole("slider").press("End");
  await expect(output).toContainText("8시간 만에 고친 버전을 배포했습니다", { timeout: 10_000 });
}

/** Opens the page of a work and returns its board and controls. */
async function work(page: Page, id: string) {
  await page.goto(`/work/${id}/`);
  const root = page.locator("[data-bench]");
  return { root, output: root.locator("output") };
}

/** The scenes that live on the pages of the other works. */
async function tryOtherScenes(page: Page, moving: boolean) {
  // The old rule plays the station of the neighbours. Its story is on the page of the work.
  const border = await work(page, "tbn-app");
  await expect(border.output).toContainText("천안은 충남인데, 충북 방송이 나옵니다", { timeout: 10_000 });
  await border.root.getByRole("radio", { name: /도 경계/ }).check();
  await expect(border.output).toContainText("시·도 경계로 찾아 맞게 골랐습니다");
  await expect(border.root.locator("input[name=place]")).toHaveCount(13);
  await border.root.getByRole("radio", { name: "강원" }).check();
  await expect(border.output).toContainText("앱을 켜면 강원 방송");

  const phone = await work(page, "qr-session");
  // The tests serve plain files. No phone can be connected here, so the scene goes on by itself on this screen.
  const here = phone.root.getByRole("radio", { name: "이 화면" });
  if (moving) await expect(here).toBeChecked({ timeout: 15_000 });
  else await here.check();
  await expect(phone.output).toContainText("이름 칸에 적고, 확인 받기를");
  // My name is the example, until the visitor writes over it or wipes it off.
  await expect(phone.output).toContainText("제 이름은 예시입니다");
  await phone.root.getByRole("button", { name: "지우기" }).click();
  await phone.root.getByRole("button", { name: "확인 받기" }).click();
  await expect(phone.output).toContainText("먼저 이름을 써 주세요");
  await phone.root.getByRole("textbox", { name: "이름" }).fill("민준");
  await phone.root.getByRole("button", { name: "확인 받기" }).click();
  await expect(phone.output).toContainText("도중에 QR이 바뀌어도 이어졌습니다", { timeout: 15_000 });
  // The other rule for the same name, which nobody has to write again.
  await phone.root.getByRole("radio", { name: /끊김/ }).check();
  await expect(phone.root.getByRole("textbox", { name: "이름" })).toHaveValue("민준");
  await phone.root.getByRole("textbox", { name: "이름" }).press("Enter");
  await expect(phone.output).toContainText("QR이 바뀌자 확인이 끊겼습니다", { timeout: 15_000 });
  await phone.root.getByRole("radio", { name: /발급/ }).check();
  await expect(phone.output).toContainText("신분증이 발급됐습니다", { timeout: 10_000 });
  await phone.root.getByRole("button", { name: "처음부터 발급하기" }).click();
  await expect(phone.output).toContainText("신분증이 발급됐습니다", { timeout: 10_000 });
  await phone.root.getByRole("radio", { name: "오프라인 확인" }).check();
  await expect(phone.output).toContainText("증명이 맞는 것을 확인했습니다", { timeout: 10_000 });
  await phone.root.getByRole("radio", { name: "도중에 바뀐 것" }).check();
  await expect(phone.output).toContainText("확인에 실패했습니다", { timeout: 10_000 });

  const myd = await work(page, "myd-app");
  await expect(myd.output).toContainText("남은 2종", { timeout: 10_000 });
  await release(myd);
  // What is said about the size of the picture belongs to that picture only.
  const size = myd.root.getByText("이미지의 크기로 계산한 값입니다");
  await expect(size).toBeHidden();
  await myd.root.getByRole("radio", { name: "공지 이미지 한 장" }).check();
  await expect(size).toBeVisible();
  for (const [name, text] of [["공지 이미지 한 장", "653MB"], ["데이터 거래", "포인트를 받았습니다"]] as const) {
    await myd.root.getByRole("radio", { name }).check();
    await expect(myd.output).toContainText(text, { timeout: 10_000 });
  }

  const splash = await work(page, "ios-26-4");
  await expect(splash.output).toContainText("멈췄습니다");
  await splash.root.getByRole("radio", { name: "고친 뒤" }).check();
  await expect(splash.output).toContainText("초기화를 다시 실행했습니다");
  await splash.root.getByRole("radio", { name: "고치기 전" }).check();
  await splash.root.getByRole("slider").fill("2");
  await expect(splash.output).toContainText("제때 실행됐습니다");

  const gate = await work(page, "tbn-force-update");
  await expect(gate.output).toContainText("12명이 들어갔고");
  await gate.root.getByRole("radio", { name: "실패", exact: true }).check();
  await expect(gate.output).toContainText("15명 중 15명이 들어갔습니다");
  await gate.root.getByRole("radio", { name: "앱 막기" }).check();
  await expect(gate.output).toContainText("15명이 막혔습니다");

  const hash = await work(page, "web-deploy");
  await expect(hash.output).toContainText("배포 실패입니다");
  await hash.root.getByRole("button", { name: "빌드한 파일과 같게 하기" }).click();
  await expect(hash.output).toContainText("배포 성공입니다");
  await hash.root.getByRole("textbox").fill("other");
  await expect(hash.output).toContainText("배포 실패입니다");
  await hash.root.getByRole("button", { name: "지금 보는 이 사이트 검사하기" }).click();
  await expect(hash.root.locator("[data-site]")).toContainText("모두 빌드할 때 적어 둔 해시와 같습니다");

  const queue = await work(page, "queue-lab");
  // The big board starts the queue when it comes into view. The still picture waits for the visitor.
  await expect(queue.output).toContainText(moving ? "접수 12, 완료 12" : "접수 12, 완료 0", { timeout: 15_000 });
  await queue.root.getByRole("button", { name: "워커 1 끄기" }).click();
  await expect(queue.output).toContainText(/워커 1이 작업 \d+번을 처리하다 꺼졌습니다/);
  // An idle worker gets new work first, and the text says so. A busy one is just stopped.
  await expect(queue.output).toContainText(moving ? "작업 9개를 새로 넣었습니다" : "접수 12");
  await expect(queue.output).toContainText(/1번 꺼지는 바람에 끊겼지만, 워커 \d[이가] 다시 받아 끝냈습니다/, { timeout: 20_000 });
  await expect(queue.output).toContainText(moving ? "접수 21, 완료 21" : "접수 12, 완료 12", { timeout: 20_000 });
  await expect(queue.output).toContainText(/유실\s0/);
  const thrice = queue.root.getByRole("button", { name: "작업 하나를 3번 끊어 보기" });
  await thrice.click();
  await expect(queue.output).toContainText("전달 3번을 다 써서 실패 큐로 갔습니다", { timeout: 25_000 });
  await queue.root.getByRole("radio", { name: "10번" }).check();
  // The text tells what the job used, not what the control says now.
  await expect(queue.output).toContainText("전달 3번을 다 써서");
  await thrice.click();
  await expect(queue.output).toContainText(/3번 꺼지는 바람에 끊겼지만, 워커 \d[이가] 다시 받아 끝냈습니다\(전달 4번\)/, { timeout: 25_000 });

  const sessions = await work(page, "sdk-flaky");
  await sessions.root.getByRole("button", { name: "고친 뒤 2,400번" }).click();
  await expect(sessions.output).toContainText("2,400번 실행, 실패 0번");
  await sessions.root.getByRole("button", { name: "고치기 전 2,400번" }).click();
  await expect(sessions.output).toContainText("2,400번 실행, 실패 15번");
}

test("보드에서 장면의 조작이 결과 글로 이어진다", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/live/);
  await expect(page.locator("#board")).toBeVisible();
  await tryMainScenes(page);
  expect(errors).toEqual([]);
});

test("보드에 손으로 이름을 쓰면 그 획이 보드에 남고, 확인까지 간다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const { root, output } = await scene(page, "qr-session");
  await expect(output).toContainText("보드에 이름을 그리거나", { timeout: 15_000 });
  await root.getByRole("button", { name: "지우기" }).click();
  await expect(output).toContainText("이름을 쓰면 신분증이 나옵니다");
  const slot = (await page.locator("#slot").boundingBox())!;
  const at = (x: number, y: number) => [slot.x + (slot.width * (x + 0.7)) / 61.4, slot.y + (slot.height * (y + 0.7)) / 41.4] as const;
  await page.waitForTimeout(1500);
  const before = await lit(page);
  await page.mouse.move(...at(14, 15));
  await page.mouse.down();
  await page.mouse.move(...at(44, 26), { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  expect(await lit(page)).toBeGreaterThan(before);
  await expect(output).toContainText("신분증이 발급됐습니다");
  await root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect(output).toContainText("확인이 끝났습니다", { timeout: 10_000 });
});

test("자동차와 기준선을 끌면 결과 글이 바로 따라오고, 그동안 페이지는 움직이지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const drag = async (from: [number, number], to: [number, number]) => {
    const slot = (await page.locator("#slot").boundingBox())!;
    const at = ([x, y]: [number, number]) => [slot.x + (slot.width * (x + 0.7)) / 61.4, slot.y + (slot.height * (y + 0.7)) / 41.4] as const;
    await page.mouse.move(...at(from));
    await expect(page.locator("#slot")).toHaveClass(/grab/);
    await page.mouse.down();
    await page.mouse.move(...at(to), { steps: 12 });
  };
  const radio = await scene(page, "tbn-app");
  await expect(radio.output).toContainText("지금은 충남 지역입니다", { timeout: 10_000 });
  await page.waitForTimeout(2500);
  const top = await page.evaluate(() => scrollY);
  // From Cheonan over the border to the north-east.
  await drag([7.5, 15.5], [15.5, 9]);
  await expect(radio.output).toContainText("지금은 강원 지역입니다");
  await page.mouse.up();
  expect(await page.evaluate(() => scrollY)).toBe(top);

  const answer = await scene(page, "cs-answer");
  await expect(answer.output).toContainText("기준이 너무 낮습니다", { timeout: 10_000 });
  await page.waitForTimeout(1200);
  await drag([20, 27.5], [20, 6]);
  await expect(answer.output).toContainText("기준이 너무 높습니다");
  await page.mouse.up();
  expect(Number(await answer.root.getByRole("slider").inputValue())).toBeGreaterThan(8);
});

test("손가락으로도 자동차를 끌고, 보드를 한 번 누른 뒤에는 이름을 쓴다", async ({ browser }) => {
  // A tablet: the main pointer is a finger, and the board stands beside the words.
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto("/");
  const touch = await context.newCDPSession(page);
  const place = async (x: number, y: number) => {
    const slot = (await page.locator("#slot").boundingBox())!;
    return { x: slot.x + (slot.width * (x + 0.7)) / 61.4, y: slot.y + (slot.height * (y + 0.7)) / 41.4 };
  };
  const swipe = async (from: [number, number], to: [number, number]) => {
    const [a, b] = [await place(...from), await place(...to)];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
    for (let i = 1; i <= 10; i += 1) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 10, y: a.y + ((b.y - a.y) * i) / 10 }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const top = () => page.evaluate(() => scrollY);
  const radio = await scene(page, "tbn-app");
  await expect(radio.output).toContainText("지금은 충남 지역입니다", { timeout: 10_000 });
  await expect(radio.root.getByRole("radio", { name: "충남" })).toBeChecked();
  await page.waitForTimeout(2500);
  let before = await top();
  await swipe([7.5, 15.5], [15.5, 9]);
  await expect(radio.output).toContainText("지금은 강원 지역입니다");
  expect(await top()).toBe(before);
  // The control goes along with the car, and brings it back.
  await expect(radio.root.getByRole("radio", { name: "강원" })).toBeChecked();
  await radio.root.getByRole("radio", { name: "충남" }).check();
  await expect(radio.output).toContainText("지금은 충남 지역입니다", { timeout: 10_000 });

  const qr = await scene(page, "qr-session");
  await expect(qr.output).toContainText("예시");
  await page.waitForTimeout(2500);
  const tap = await place(30, 5);
  await page.touchscreen.tap(tap.x, tap.y);
  before = await top();
  await swipe([14, 15], [44, 26]);
  expect(await top()).toBe(before);
  // The first stroke wipes the example off.
  await expect(qr.output).not.toContainText("예시");
  await qr.root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect(qr.output).toContainText("확인이 끝났습니다", { timeout: 10_000 });
  await context.close();
});

test("MyD의 데이터를 보드에서 누르거나 끌면 기업에 제공되고, 시간도 보드에서 끌 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const { root, output } = await scene(page, "myd-app");
  await expect(output).toContainText("남은 2종", { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const slot = (await page.locator("#slot").boundingBox())!;
  const at = (x: number, y: number) => [slot.x + (slot.width * (x + 0.7)) / 61.4, slot.y + (slot.height * (y + 0.7)) / 41.4] as const;
  const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
    await page.mouse.move(...at(...from));
    await expect(page.locator("#slot")).toHaveClass(/grab/);
    await page.mouse.down();
    await page.mouse.move(...at(...to), { steps: 12 });
    await page.mouse.up();
  };
  await page.mouse.click(...at(22, 10));
  await expect(output).toContainText("쇼핑, 건강검진 데이터를 기업에 제공하고 포인트를 받았습니다");
  await drag([8, 26], [51, 30]);
  await expect(output).toContainText("쇼핑, 건강검진, 진료기록 데이터를 모두 제공하고 포인트를 받았습니다");
  await expect(root.getByRole("checkbox", { name: "진료기록" })).toBeChecked();
  await root.getByRole("radio", { name: "멈춘 앱 긴급 배포" }).check();
  await expect(output).toContainText("3시간이 지났습니다", { timeout: 10_000 });
  await page.waitForTimeout(800);
  const line = (await page.locator("#slot").boundingBox())!;
  Object.assign(slot, line);
  await drag([23, 34], [56, 34]);
  await expect(output).toContainText("8시간 만에 고친 버전을 배포했습니다");
  await expect(root.getByRole("slider")).toHaveValue("8");
});

test("첫 화면을 누르면 다음 그림이 나오고, 조금 내리면 이름으로 돌아온다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.mouse.move(1000, 300);
  await page.waitForTimeout(6500);
  const name = await lit(page);
  await page.mouse.click(1000, 300);
  await page.waitForTimeout(3500);
  expect(Math.abs((await lit(page)) - name) / name).toBeGreaterThan(0.1);
  await page.evaluate(() => scrollTo(0, 6));
  await page.waitForTimeout(1200);
  expect(Math.abs((await lit(page)) - name) / name).toBeLessThan(0.05);
});

test("첫 화면의 안내는 한 번 보이고, 키보드로도 그림을 넘기며 어느 앱인지 알려 준다", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[1440, 900], [390, 844], [820, 1180], [1024, 768], [360, 640], [375, 667], [390, 664], [320, 568], [320, 380]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const poke = page.getByRole("button", { name: "보드를 눌러 보세요" });
    // After the opening show, when the name is back.
    await page.waitForTimeout(5500);
    await expect(poke).toHaveCSS("opacity", "1");
    const box = (await poke.boundingBox())!;
    for (const words of await page.locator("#hero h1, #hero .motto, #hero .proof li, #hero .act a").all()) {
      const at = (await words.boundingBox())!;
      const apart = box.x >= at.x + at.width || at.x >= box.x + box.width || box.y >= at.y + at.height || at.y >= box.y + box.height;
      expect(apart, `${width}x${height} ${await words.textContent()}`).toBe(true);
    }
    // A window as low as that shows it after a little scroll.
    if (height > 400) expect(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${width}x${height}`).toBe(true);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const poke = page.getByRole("button", { name: "보드를 눌러 보세요" });
  await page.waitForTimeout(5500);
  await poke.press("Enter");
  await expect(page.locator("#hero .poke [role=status]")).toHaveText("교통방송 앱");
  await expect(page.locator("#hero .proof .now")).toContainText("tbn교통방송");
  await poke.press("Enter");
  await expect(page.locator("#hero .proof .now")).toContainText("장병e음");
  // Once pressed by hand it goes, but the board still answers.
  await page.mouse.click(1000, 300);
  await expect(page.locator("#hero .poke [role=status]")).toHaveText("AI 답변");
  await expect(poke).toHaveCSS("opacity", "0");
  // Pointing at the name of an app and leaving it brings that picture back, but nobody has to hear of it again.
  await page.evaluate(() => new MutationObserver(() => document.body.setAttribute("data-told", "again")).observe(document.querySelector("#hero .poke [role=status]")!, { childList: true, characterData: true, subtree: true }));
  await page.locator("#hero [data-picture='1']").hover();
  await expect(page.locator("#hero .proof .now")).toContainText("tbn교통방송");
  await page.mouse.move(1000, 200);
  await expect(page.locator("#hero .proof .now")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveAttribute("data-told");
  await poke.focus();
  await page.keyboard.press("Enter");
  await expect(poke).toHaveCSS("opacity", "1");
  // A phone on its side has to scroll to the button first. It works there as well.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await page.waitForTimeout(5500);
  await poke.scrollIntoViewIfNeeded();
  await poke.click();
  await expect(page.locator("#hero .poke [role=status]")).toHaveText("교통방송 앱");
});

test("작업 페이지의 보드에서도 조작이 결과 글로 이어진다", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await tryOtherScenes(page, true);
  expect(errors).toEqual([]);
});

test("바로 가기로 온 사례의 보드에 앞 사례의 그림이 남지 않는다", async ({ page }) => {
  for (const [width, height] of [[820, 1180], [390, 844], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => {
      location.hash = "#myd-app";
    });
    await expect(page.locator("#myd-app output")).toContainText("남은 2종", { timeout: 10_000 });
    const board = async () => {
      await page.waitForTimeout(1200);
      return page.locator("#slot").screenshot();
    };
    const stopped = await board();
    // Further down the case is surely alone on the board. It must have been so at the stop already.
    await page.mouse.wheel(0, height * 0.15);
    expect(stopped.equals(await board()), `${width}x${height}`).toBe(true);
  }
});

/** How much of the canvas is lit, in pixels. */
const lit = (page: Page) => page.evaluate(() => {
  const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
  const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > 120) n += 1;
  return n;
});

test("첫 화면을 조금 내린 뒤 아래로 가는 안내를 눌러도 사례로 간다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("html.live")).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, innerHeight * 0.14));
  await page.waitForTimeout(400);
  const box = (await page.getByRole("link", { name: "아래로 내려 네 가지 사례를 직접 해 보세요" }).boundingBox())!;
  // The bare mouse: it neither scrolls to the link first nor waits for it to stand still.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(80);
  await page.mouse.up();
  await expect(page).toHaveURL(/#work$/);
});

test("메뉴의 작업으로 와도 보드에 두 그림이 섞이지 않고, 거기서 첫 사례로 바로 간다", async ({ page }) => {
  for (const [width, height] of [[820, 1180], [390, 844], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => {
      location.hash = "#work";
    });
    await page.waitForTimeout(1500);
    // Keeps the list on its first picture, whatever the scroll position is.
    await page.locator(".offer a").first().evaluate((e) => (e as HTMLElement).focus({ preventScroll: true }));
    const board = async () => {
      await page.waitForTimeout(900);
      return lit(page);
    };
    const stopped = await board();
    expect(stopped).toBeGreaterThan(0);
    // While one picture turns into another, every few pixels of the scroll change what is lit.
    await page.mouse.wheel(0, 16);
    expect(Math.abs((await board()) - stopped) / stopped, `${width}x${height}`).toBeLessThan(0.02);
    await page.evaluate(() => {
      (document.activeElement as HTMLElement).blur();
      location.hash = "#tbn-app";
    });
    await expect(page.locator("#tbn-app output"), `${width}x${height}`).toContainText("지금은 충남 지역입니다", { timeout: 10_000 });
  }
});

test("첫 화면의 앱 이름을 가리키면 보드가 그 앱의 그림으로 바뀌고, 떠나면 돌아온다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/live/);
  // The mouse itself: hover() scrolls to an element of the pinned screen first, and the board leaves.
  const point = async (target: Locator) => {
    const box = (await target.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  };
  const away = page.locator("#hero .button").first();
  // The opening show ends on the name. The light follows the pointer, so both looks at the name have it in one place.
  await point(away);
  await page.waitForTimeout(8000);
  const seen = [await lit(page)];
  for (const line of await page.locator("[data-picture]").all()) {
    await point(line);
    await page.waitForTimeout(1500);
    seen.push(await lit(page));
  }
  expect(new Set(seen).size, seen.join()).toBe(4);
  await point(away);
  await expect.poll(async () => Math.abs((await lit(page)) - seen[0]!) / seen[0]!, { message: seen.join(), timeout: 8000 }).toBeLessThan(0.03);
});

// Where the case before is still on the board, and where the board has come halfway to the pressed one.
for (const part of [0.6, 0.42]) test(`보드가 사례로 넘어가는 중에 눌러도 그 사례만 올라와 끝까지 움직인다(${part})`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await scene(page, "tbn-app");
  await expect(page.locator("#tbn-app output")).toContainText("지금은 충남 지역입니다");
  const qr = page.locator("#qr-session");
  await qr.evaluate((e, part) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - innerHeight * part), part);
  const at = await page.evaluate(() => scrollY);
  await qr.locator("[data-act=check]").dispatchEvent("click");
  await expect(qr.locator("output")).toContainText("상대 기기가 QR에 담긴 증명을 읽는 중입니다");
  await expect(qr.locator("output")).toContainText("확인이 끝났습니다", { timeout: 10_000 });
  expect(await page.evaluate(() => scrollY)).toBe(at);
  // Scrolling on to the case leaves its picture alone. It must not turn back on the way.
  const middle = () => page.evaluate(() => {
    const [canvas, slot] = [document.querySelector<HTMLCanvasElement>("#board")!, document.querySelector("#slot")!.getBoundingClientRect()];
    const ratio = canvas.width / canvas.clientWidth;
    // The map of the case before has many more white discs on the left half than the finished card.
    const { data } = canvas.getContext("2d")!.getImageData(slot.left * ratio, slot.top * ratio, (slot.width / 2) * ratio, slot.height * ratio);
    let white = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! > 200 && data[i + 1]! > 200) white += 1;
    return white / (data.length / 4);
  });
  // The last discs of the card still turn when the text is there.
  await page.waitForTimeout(1200);
  const card = await middle();
  expect(card, "before the scroll").toBeLessThan(0.04);
  for (let i = 0; i < 6; i += 1) {
    await page.mouse.wheel(0, 50);
    await page.waitForTimeout(500);
    expect(Math.abs((await middle()) - card), `step ${i}`).toBeLessThan(0.008);
  }
});

test("어떤 창에서도 이름을 쓰는 칸과 두 이름이 함께 보이고, 끝까지 내려도 잘리지 않는다", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[390, 844], [430, 932], [820, 1180], [390, 664], [360, 640], [375, 553], [320, 568], [844, 390], [667, 375], [640, 640], [1024, 768], [1440, 813]] as const) {
    const at = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const field = page.locator("#guest-name");
    await field.fill("민준");
    // As on a phone when its keyboard goes: the page stays where the field was brought into sight, or goes on to its end.
    await field.press("Enter");
    await expect(field, at).not.toBeFocused();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(2600);
    await expect(field, at).toBeInViewport({ ratio: 1 });
    const seen = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
      const ratio = canvas.width / canvas.clientWidth;
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      let [top, bottom, left, right] = [Infinity, 0, Infinity, 0];
      for (let y = 0; y < canvas.height; y += 1) for (let x = 0; x < canvas.width; x += 1) {
        if (data[(y * canvas.width + x) * 4 + 1]! <= 150) continue;
        [top, bottom, left, right] = [Math.min(top, y), y, Math.min(left, x), Math.max(right, x)];
      }
      const { left: x, right: end, top: y, bottom: low } = document.querySelector("#names")!.getBoundingClientRect();
      return { top: top / ratio, bottom: bottom / ratio, left: left / ratio, right: right / ratio, names: { x, end, y, low } };
    });
    // The drawn name nearly fills its field, so where its light begins tells whether something is missing.
    const disc = seen.names.end > seen.names.x ? (seen.names.end - seen.names.x) / 40 : 0;
    expect(seen.top, `${at} ${JSON.stringify(seen)}`).toBeGreaterThan(1);
    expect(seen.bottom - seen.top, `${at} ${JSON.stringify(seen)}`).toBeGreaterThan(disc * 24);
    expect(seen.bottom, `${at} ${JSON.stringify(seen)}`).toBeLessThanOrEqual(seen.names.low + 1);
    expect(Math.min(seen.left, width - seen.right), `${at} ${JSON.stringify(seen)}`).toBeGreaterThan(1);
  }
});

test("연락 화면에서 이름과 물결이 글 뒤로 지나가지 않는다", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[390, 844], [360, 640], [430, 932], [820, 1180], [820, 844], [1024, 768], [1280, 720], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.querySelector("#contact")!.scrollIntoView());
    for (const open of [false, true]) {
      if (open) await page.getByRole("button", { name: "이메일 주소 보기" }).click();
      await page.waitForTimeout(1600);
      const lit = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
        const ratio = canvas.width / canvas.clientWidth;
        const count = (box: { left: number; top: number; width: number; height: number }) => {
          const { data } = canvas.getContext("2d")!.getImageData(box.left * ratio, box.top * ratio, box.width * ratio, box.height * ratio);
          let n = 0;
          for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > 120) n += 1;
          return n;
        };
        const inside = (box: DOMRect) => box.top >= 0 && box.bottom <= innerHeight;
        const words = [...document.querySelectorAll("#contact :is(h2, .lead, .note)")].map((e) => e.getBoundingClientRect()).filter(inside);
        return { words: Math.max(...words.map(count)), seen: words.length, all: count({ left: 0, top: 0, width: innerWidth, height: innerHeight }) };
      });
      expect(lit.words, `${width}x${height} ${open}`).toBe(0);
      expect(lit.seen, `${width}x${height} ${open}`).toBeGreaterThan(0);
      expect(lit.all, `${width}x${height} ${open}`).toBeGreaterThan(0);
    }
  }
});

test("휴대폰에서 아래로 읽는 동안 길잡이가 비키고, 위로 올리면 돌아온다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await scene(page, "qr-session");
  await expect(page.locator("#rail")).toHaveClass(/tucked/);
  await expect(page.locator("#rail")).not.toBeInViewport();
  await upToWords(page);
  await expect(page.locator("#rail")).toBeInViewport({ ratio: 1 });
});

test("휴대폰에서 길잡이로 사례에 오면 길잡이가 비켜, 조작 칸을 그대로 누를 수 있다", async ({ page }) => {
  for (const [width, height] of [[390, 844], [820, 1180]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await scene(page, "qr-session");
    const rail = page.locator("#rail");
    await expect(rail).toHaveClass(/tucked/);
    for (const id of ["cs-answer", "tbn-app", "myd-app"]) {
      await upToWords(page);
      await expect(rail).toBeInViewport({ ratio: 1 });
      await rail.locator(`a[href="#${id}"]`).click();
      await expect(rail).not.toBeInViewport();
      const { seen, hidden } = await page.locator(`#${id} .choice label`).evaluateAll((labels) => {
        const middle = (label: Element) => {
          const box = label.getBoundingClientRect();
          return [box.left + box.width / 2, box.top + box.height / 2] as const;
        };
        const seen = labels.filter((label) => label.getClientRects().length && middle(label)[1] < innerHeight);
        return { seen: seen.length, hidden: seen.filter((label) => !label.contains(document.elementFromPoint(...middle(label)))).map((label) => label.textContent) };
      });
      expect(seen, `${width}x${height} ${id}`).toBeGreaterThan(0);
      expect(hidden, `${width}x${height} ${id}`).toEqual([]);
    }
    // A look upwards that would put it on a control does not bring it back, not even for a moment.
    const over = (gap: number) => page.evaluate((gap) => scrollBy(0, document.querySelector("#myd-app .controls")!.getBoundingClientRect().bottom - innerHeight + gap), gap);
    await over(200);
    await page.waitForTimeout(200);
    for (const gap of [60, 10, -60, -200]) {
      await over(gap);
      await page.waitForTimeout(150);
      await expect(rail, `${width} ${gap}`).toHaveClass(/tucked/);
      await expect(rail, `${width} ${gap}`).not.toBeInViewport();
    }
    // Nor does it come back over the button to the whole story.
    for (const id of ["tbn-app", "cs-answer"]) {
      const more = page.locator(`#${id} .detail a`);
      await more.evaluate((e) => scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 90, behavior: "instant" }));
      await page.waitForTimeout(200);
      for (let i = 0; i < 2; i += 1) {
        await page.evaluate(() => scrollBy({ top: -33, behavior: "instant" }));
        await page.waitForTimeout(500);
        // Not a trial click: that would scroll the link out from under the bar first.
        const free = await more.evaluate((e) => {
          const box = e.getBoundingClientRect();
          return [box.left + 3, box.left + box.width / 2, box.right - 3].every((x) => e.contains(document.elementFromPoint(x, box.top + box.height / 2)));
        });
        expect(free, `${width} ${id} ${i}`).toBe(true);
      }
    }
    // Nor over what I did, nor over the list of the cases.
    for (const at of ["#cs-answer .role", "#work .offer li:last-child a"]) {
      await page.locator(at).evaluate((e) => scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 90, behavior: "instant" }));
      await page.waitForTimeout(200);
      for (let i = 0; i < 3; i += 1) {
        await page.evaluate(() => scrollBy({ top: -33, behavior: "instant" }));
        await page.waitForTimeout(150);
      }
      await expect(rail, `${width} ${at}`).not.toBeInViewport();
    }
    // Controls that grow under a bar that is already there send it away as well.
    await page.locator("#cs-answer input[value=exam]").dispatchEvent("click");
    await page.locator("#cs-answer").evaluate((e) => {
      const controls = e.querySelector(".controls")!;
      // The bar also keeps off the words below, so make room for it between them and the controls.
      e.querySelector<HTMLElement>(".mine")!.style.marginTop = "12rem";
      scrollBy(0, controls.getBoundingClientRect().bottom - innerHeight + 260);
    });
    await page.waitForTimeout(200);
    await page.locator("#cs-answer .controls").evaluate((e) => scrollBy(0, e.getBoundingClientRect().bottom - innerHeight + 90));
    await expect(rail).toBeInViewport({ ratio: 1 });
    await page.locator("#cs-answer input[value=line]").dispatchEvent("click");
    await expect(rail).not.toBeInViewport();
  }
});

test("길잡이의 경력을 누르면 회사, 직함, 기간과 첫 제품이 한 화면에 보이고, 되돌아가면 사례가 다시 나온다", async ({ page }) => {
  for (const [width, height] of [[390, 844], [820, 1180], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await scene(page, "myd-app");
    await page.locator('#rail a[href="#career"]').dispatchEvent("click");
    const company = page.locator("#career .company");
    for (const text of ["Personal AI", "선임연구원", "2022.06 – 2026.10"]) await expect(company).toContainText(text);
    for (const part of [page.locator("#career h2"), company, page.locator("#career .career li").first().locator("h3")]) {
      await expect(part, `${width}x${height}`).toBeInViewport({ ratio: 1 });
    }
    await expect(page.locator('#rail a[href="#career"]')).toHaveAttribute("aria-current", "true");
    await scene(page, "myd-app");
    await expect(page.locator('#rail a[href="#myd-app"]')).toHaveAttribute("aria-current", "true");
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.tone)).toBe("myd");
  }
});

test("사례가 움직이는 동안 연락으로 건너뛰어도 그 결과를 끝까지 알려 준다", async ({ page }) => {
  await page.goto("/");
  await scene(page, "cs-answer");
  await expect(page.locator("#rail a[aria-current]")).toHaveAttribute("href", "#cs-answer");
  // Only a change that the visitor made is told.
  await page.locator("#cs-answer").getByRole("radio", { name: "운영 전 시험 결과" }).dispatchEvent("click");
  await page.locator('#rail a[href="#contact"]').dispatchEvent("click");
  await expect(page.locator("#contact h2")).toBeInViewport();
  await expect(page.locator("#cs-answer [data-done]")).toContainText("답이 없는 3개에는 답하지 않았습니다", { timeout: 10_000 });
});

test("사례를 누르면 보드와 바탕색, 길잡이의 자리가 함께 그 사례로 넘어간다", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/");
  await scene(page, "cs-answer");
  const now = () => page.evaluate(() => [document.documentElement.dataset.tone, document.querySelector<HTMLAnchorElement>("#rail [aria-current]")?.hash]);
  await expect.poll(now).toEqual(["ai", "#cs-answer"]);
  // The next case is in the window, but the board still shows this one.
  await page.locator("#myd-app").evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - innerHeight * 0.76));
  await page.waitForTimeout(400);
  expect(await now()).toEqual(["ai", "#cs-answer"]);
  await page.locator("#myd-app input[value=update]").dispatchEvent("click");
  await expect.poll(now).toEqual(["myd", "#myd-app"]);
});

test("사례마다 바탕색이 다르고, 보드가 붙은 자리도 같은 색이다", async ({ page }) => {
  for (const [width, colorScheme] of [[390, "light"], [1440, "dark"]] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const ground = () => page.evaluate(() => [document.documentElement, document.querySelector(".side")!].map((e) => getComputedStyle(e).backgroundColor));
    const seen: string[] = [];
    for (const id of ["tbn-app", "qr-session", "cs-answer", "myd-app"]) {
      await scene(page, id);
      await page.waitForTimeout(900);
      const [whole, side] = await ground();
      seen.push(whole!);
      if (width === 390) expect(side).toBe(whole);
    }
    expect(new Set(seen).size, seen.join()).toBe(4);
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(900);
    expect(seen).not.toContain((await ground())[0]);
  }
});

test("보드가 넘어오기 전에 누른 것도 그대로 이어진다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/live/);
  // Pressed without scrolling there first: the scenes are not on the board yet.
  await page.locator("#cs-answer").getByRole("radio", { name: "운영 전 시험 결과" }).dispatchEvent("click");
  const answer = await scene(page, "cs-answer");
  await expect(answer.root.getByRole("radio", { name: "운영 전 시험 결과" })).toBeChecked();
  await expect(answer.output).toContainText("답이 없는 3개에는 답하지 않았습니다", { timeout: 10_000 });
});

test("움직임 줄이기에서는 보드 대신 멈춘 그림이 나오고 조작은 그대로 된다", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/live/);
  await expect(page.locator("#board")).toBeHidden();
  await expect(page.locator(".scene .still:visible")).toHaveCount(4);
  await tryMainScenes(page);
  await tryOtherScenes(page, false);
});

test("스크립트가 없어도 이름, 사례, 그림, 연락처가 보인다", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#hero .still:visible")).toHaveCount(1);
  await expect(page.locator(".scene .still:visible")).toHaveCount(4);
  await expect(page.locator(".controls:visible, .email:visible")).toHaveCount(0);
  await expect(page.locator("#contact").getByRole("link", { name: "LinkedIn" })).toBeVisible();
  await context.close();
});

test("키보드만으로 사례를 만질 수 있다", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "본문으로 가기" })).toBeFocused();
  const { root, output } = await scene(page, "tbn-app");
  await expect(output).not.toBeEmpty();
  const place = root.getByRole("radio", { name: "충남" });
  await expect(place).toBeChecked();
  await expect(output).toContainText("지금은 충남 지역입니다", { timeout: 10_000 });
  await place.focus();
  await page.keyboard.press("ArrowRight");
  await expect(root.getByRole("radio", { name: "대전" })).toBeChecked();
  await expect(output).toContainText("지금은 대전 지역입니다");
  // On to the career and the contact.
  await page.locator("#rail a[href='#career']").press("Enter");
  await expect(page.locator("#career h2")).toBeInViewport();
  await page.locator("#rail a[href='#contact']").press("Enter");
  await expect(page.locator("#contact h2")).toBeInViewport();
});

test("첫 화면에서 스크롤하지 않아도 직무, 이력서, 아래로 가는 안내가 보인다", async ({ page }) => {
  for (const [width, height] of [[390, 844], [390, 664], [700, 690], [820, 1180], [768, 1024], [1024, 768], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const hero = page.locator("#hero");
    const nav = (await page.locator(".site-nav").boundingBox())!;
    for (const part of [page.locator("h1"), hero.locator(".proof"), hero.getByRole("link", { name: "연락하기" }), hero.getByRole("link", { name: "이력서 PDF" }), hero.getByRole("link", { name: /직접 해 보세요/ })]) {
      const box = (await part.boundingBox())!;
      expect(box.y, `${width}x${height}`).toBeGreaterThanOrEqual(nav.y + nav.height);
      // Its middle: on a phone with the browser bars open the last line may touch the edge.
      expect(box.y + box.height / 2, `${width}x${height}`).toBeLessThanOrEqual(height - 8);
    }
  }
});

test("첫 화면의 이름과 그림이 글 뒤로 들어가지 않는다", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[568, 320], [600, 560], [640, 640], [700, 700], [767, 767], [820, 844], [667, 375], [800, 500], [1024, 768], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // The name first, then the picture of a case.
    for (const wait of [700, 2600]) {
      await page.waitForTimeout(wait);
      const lit = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("#board")!;
        const ratio = canvas.width / canvas.clientWidth;
        const count = (x: number, y: number, w: number, h: number) => {
          const { data } = canvas.getContext("2d")!.getImageData(x * ratio, y * ratio, w * ratio, h * ratio);
          let n = 0;
          for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > 120) n += 1;
          return n;
        };
        const range = document.createRange();
        const lines = [...document.querySelectorAll("#hero .hero-fade :is(h1, p, li)")].flatMap((e) => {
          range.selectNodeContents(e);
          // A line break has a box without a width.
          return [...range.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1);
        });
        return { words: Math.max(...lines.map((r) => count(r.left, r.top, r.width, r.height))), all: count(0, 0, innerWidth, innerHeight), edge: count(canvas.clientWidth - 3, 0, 3, innerHeight) };
      });
      expect(lit.edge, `${width}x${height} ${wait}`).toBe(0);
      expect(lit.words, `${width}x${height} ${wait}`).toBe(0);
      expect(lit.all, `${width}x${height} ${wait}`).toBeGreaterThan(0);
    }
  }
});

test("움직임 줄이기에서도 첫 화면의 이름이 잘리거나 글에 닿지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [[568, 320], [600, 560], [640, 640], [700, 700], [767, 767], [820, 844], [667, 375], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const { name, words, face, board } = await page.evaluate(() => {
      const range = document.createRange();
      const lines = [...document.querySelectorAll("#hero .hero-fade :is(h1, p, li)")].flatMap((e) => {
        range.selectNodeContents(e);
        return [...range.getClientRects()];
      });
      const box = (path: string) => document.querySelector(`#hero .wide ${path}`)!.getBoundingClientRect();
      return { name: box(".on"), words: Math.max(...lines.map((r) => r.right)), face: document.querySelector("#hero-face")!.getBoundingClientRect(), board: box(".off") };
    });
    expect(name.right, `${width}x${height}`).toBeLessThanOrEqual(face.right);
    expect(name.left, `${width}x${height}`).toBeGreaterThan(words);
    // The blank discs reach the lower edge.
    expect(board.bottom, `${width}x${height}`).toBeGreaterThan(face.bottom - face.width / 60);
  }
});

test("창이 첫 화면보다 낮으면 끝까지 내려 본 뒤에 보드가 물러난다", async ({ page }) => {
  for (const [width, height] of [[375, 553], [360, 640], [844, 390], [667, 375], [640, 400], [568, 320], [600, 560], [640, 640]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const nav = (await page.locator(".site-nav").boundingBox())!;
    const title = (await page.locator("h1").boundingBox())!;
    expect(title.y, `${width}x${height}`).toBeGreaterThanOrEqual(nav.y + nav.height);
    expect(title.y + title.height, `${width}x${height}`).toBeLessThanOrEqual(height);
    const [proof, act] = [(await page.locator("#hero .proof").boundingBox())!, (await page.locator("#hero .act .button").first().boundingBox())!];
    expect(act.y, `${width}x${height}`).toBeGreaterThanOrEqual(proof.y + proof.height);
    const cue = page.locator("#hero").getByRole("link", { name: /직접 해 보세요/ });
    await page.evaluate(() => scrollTo(0, document.querySelector("#hero .pin")!.clientHeight - innerHeight));
    await expect(cue).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#hero .act")).toHaveCSS("opacity", "1");
  }
});

test("결과 글이 길어져도 아래 글이 밀리지 않는다", async ({ page }) => {
  test.slow();
  // Without motion a scene shows its last words at once, and those are the longest.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 390, 1000, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    for (const id of ["tbn-app", "qr-session", "cs-answer", "myd-app"]) {
      const { root, output } = await scene(page, id);
      await expect(output).not.toBeEmpty();
      const fits = () => output.evaluate((e) => (e as HTMLElement).offsetHeight <= Math.ceil(Number.parseFloat(getComputedStyle(e).minHeight)));
      const check = async (option: Locator) => {
        await option.check();
        expect(await fits(), `${width} ${id} ${await output.textContent()}`).toBe(true);
      };
      if (id === "qr-session") {
        for (const name of ["", "민준", "가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허"]) {
          await root.locator("[data-name]").fill(name);
          expect(await fits(), `${width} ${await output.textContent()}`).toBe(true);
        }
        await root.locator("[data-act=check]").click();
        await expect(output).toContainText("확인이 끝났습니다");
        expect(await fits(), `${width} done`).toBe(true);
        continue;
      }
      for (const part of await root.locator(".controls > .choice").first().getByRole("radio").all()) {
        await check(part);
        for (const option of await root.locator("[data-when]").getByRole("radio").all()) await check(option);
        for (const option of await root.locator("[data-when]").getByRole("checkbox").all()) {
          await option.uncheck();
          expect(await fits(), `${width} ${id} ${await output.textContent()}`).toBe(true);
          await check(option);
        }
      }
    }
    // The pass with a phone has longer words, on its own page.
    const { root, output } = await work(page, "qr-session");
    const fits = () => output.evaluate((e) => (e as HTMLElement).offsetHeight <= Math.ceil(Number.parseFloat(getComputedStyle(e).minHeight)));
    await root.locator("input[value=pass]").check();
    await root.locator("input[value=here]").check();
    for (const [links, end] of [["each", "끝났습니다"], ["one", "끊겼습니다"]] as const) {
      await root.locator(`input[value=${links}]`).check();
      await root.locator("[data-name]").fill("민준");
      await root.locator("[data-act=check]").click();
      await expect(output).toContainText(end, { timeout: 10_000 });
      expect(await fits(), `${width} ${links}`).toBe(true);
    }
  }
});

test("좁은 화면에서 초점이 고정된 보드 뒤에 숨지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await scene(page, "myd-app");
  await page.locator("#myd-app .controls input[type=checkbox]").last().focus();
  for (let i = 0; i < 22; i += 1) {
    await page.keyboard.press("Shift+Tab");
    const at = await page.evaluate(() => {
      const [focus, board] = [document.activeElement!.getBoundingClientRect(), document.querySelector("#slot")!.getBoundingClientRect()];
      const rail = document.querySelector("#rail")!.getBoundingClientRect();
      return { name: document.activeElement!.outerHTML.slice(0, 90), inside: !!document.activeElement!.closest(".scene"), top: focus.top, bottom: focus.bottom, board: board.bottom, rail: rail.top };
    });
    if (!at.inside) break;
    expect(at.top, at.name).toBeGreaterThanOrEqual(at.board);
    expect(at.bottom, at.name).toBeLessThanOrEqual(at.rail);
  }
});

test("대표 작업을 고르면 그 사례로 가고, 아래 길잡이가 지금 자리를 알려 준다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#rail")).toBeHidden();
  await page.getByRole("link", { name: /고객 문의에 답하는 AI/ }).click();
  await expect(page.locator("#cs-answer h2")).toBeInViewport();
  await expect(page.locator("#rail a[aria-current]")).toHaveAttribute("href", "#cs-answer");
  await page.locator("#rail").getByRole("link", { name: "연락하기" }).click();
  await expect(page.locator("#contact h2")).toBeInViewport();
  await expect(page.locator("#rail")).toBeHidden();
});

test("앞 사례의 조작도 보드가 다음 사례로 넘어간 뒤에 끝까지 간다", async ({ page }) => {
  await page.goto("/");
  await scene(page, "cs-answer");
  await expect(page.locator("#cs-answer output")).toContainText("AI가 답합니다", { timeout: 10_000 });
  await page.locator("#tbn-app input[value=W]").dispatchEvent("click");
  await expect(page.locator("#tbn-app output")).toContainText("지금은 강원 지역입니다");
  await expect(page.locator("#tbn-app [data-done]")).toContainText("지금은 강원 지역입니다");
});

test("구조도의 과정과 질문은 같은 번호로 이어지고, 어느 너비에서도 넘치지 않는다", async ({ page }) => {
  for (const path of ["/work/cs-answer/", "/work/qr-session/"]) {
    await page.goto(path);
    const [asked, answered] = [page.locator(".plan .step b"), page.locator(".plan li > b")];
    expect((await asked.allTextContents()).sort()).toEqual(await answered.allTextContents());
    for (const width of [320, 390, 820, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} ${width}`).toBe(width);
      // Each part covers its own steps: beside them on a phone, below them elsewhere.
      const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
      const [last, part] = [await box(".plan .step[data-from='4']"), await box(".plan .part:last-of-type")];
      if (width < 640) expect(Math.abs(last.y + last.height - part.y - part.height), `${path} ${width}`).toBeLessThan(2);
      else expect(part.x + part.width, `${path} ${width}`).toBeGreaterThan(last.x + last.width - 2);
    }
  }
});

test("작업량마다 잰 값이 모두 그려지고, 어느 너비에서도 칸을 넘치지 않는다", async ({ page }) => {
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/work/queue-lab/");
    // A screen reader gets every value and the counts from the table itself, and the meanings of the marks one by one.
    const table = page.getByRole("table", { name: "작업량 85%까지는 잴 때마다 목표를 지켰습니다" });
    await expect(table.getByRole("row", { name: "90% 1.92초, 0.53초, 3.41초, 2.05초, 4.68초 5번 중 2번", exact: true })).toBeVisible();
    await expect(page.locator(".loads").getByRole("list").getByRole("listitem")).toHaveText(["2초 안에 든 측정", "2초를 넘긴 측정", "목표 2초"]);
    const found = await table.evaluate((el) => {
      const outer = el.closest("figure")!.getBoundingClientRect();
      const ticks = [...el.querySelectorAll(".axis text")].map((t) => t.getBoundingClientRect());
      const [zero, twelve] = [ticks[0]!, ticks.at(-1)!].map((t) => t.x + t.width / 2) as [number, number];
      const words = (cell: Element) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        return [...range.getClientRects()];
      };
      const rows = [...el.querySelectorAll("tbody tr")].map((row) => {
        const goal = row.querySelector(".goal")!.getBoundingClientRect();
        const middle = (c: Element) => c.getBoundingClientRect().x + c.getBoundingClientRect().width / 2;
        return {
          discs: row.querySelectorAll("circle").length,
          over: row.querySelectorAll(".over").length,
          // A disc lies on the side of the line that its shape tells.
          right: [...row.querySelectorAll("circle")].every((c) => c.matches(".over") === middle(c) > goal.x),
          count: row.querySelector("td:last-child")!.getBoundingClientRect(),
          lines: new Set(words(row.querySelector("td:last-child")!).map((box) => box.top)).size,
          at: [...row.querySelectorAll("circle")].map((c) => ((middle(c) - zero) / (twelve - zero)) * 12),
          last: Math.max(...[...row.querySelectorAll("circle")].map((c) => c.getBoundingClientRect().right)),
        };
      });
      const edges = [...el.querySelectorAll("thead th:last-child, tbody td:last-child")].map((cell) => Math.max(...words(cell).map((box) => box.right)));
      return {
        discs: rows.map((r) => r.discs),
        over: rows.map((r) => r.over),
        right: rows.every((r) => r.right),
        clear: rows.every((r) => r.last <= r.count.x + 1 && r.count.right <= outer.right),
        oneLine: rows.every((r) => r.lines === 1),
        // The counts end below the end of their heading.
        even: Math.max(...edges) - Math.min(...edges) < 1,
        at: rows.map((r) => r.at),
        ticks: ticks.every((t, i) => t.right <= outer.right && (i === 0 || t.x > ticks[i - 1]!.right + 4)),
        page: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    // A disc stands where the scale below says its seconds are.
    const { at, ...rest } = found;
    const { rows } = works.find(({ id }) => id === "queue-lab")!.loads!;
    rows.forEach(({ load, waits }, row) => waits.forEach((seconds, i) => expect(Math.abs(at[row]![i]! - seconds), `${width}: ${load}% ${seconds}`).toBeLessThan(0.1)));
    expect(rest, `${width}`).toEqual({ discs: [5, 5, 5, 5, 5, 5, 5], over: [0, 0, 0, 0, 0, 3, 5], right: true, clear: true, oneLine: true, even: true, ticks: true, page: true });
  }
});

test("보는 중에 움직임 줄이기를 켜면 보드가 멈추고 그림으로 바뀐다", async ({ page }) => {
  await page.goto("/");
  const { root, output } = await scene(page, "cs-answer");
  await expect(output).not.toBeEmpty();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/live/);
  await expect(page.locator("#board")).toBeHidden();
  await expect(root.locator(".still")).toBeVisible();
  // The page got much shorter, and still shows what the visitor was reading.
  await expect(root.locator("h2")).toBeInViewport();
  await scene(page, "myd-app");
  await expect(page.locator('#rail a[href="#myd-app"]')).toHaveAttribute("aria-current", "true");
  await expect(root.locator(".still .words text")).toHaveText(["AI가 답변 29개", "사람에게 1개"]);
  await root.getByRole("slider").fill("5");
  await expect(output).toContainText("답이 없는 3개는 사람에게 넘깁니다");
  await expect(root.locator(".still .words text")).toHaveText(["AI가 답변 27개", "사람에게 3개"]);
  // The words of the first screen had faded out by then. They are back, and they can be pressed.
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator("#hero .act")).toHaveCSS("opacity", "1");
  await page.locator("#hero").getByRole("link", { name: "연락하기" }).click({ trial: true });
});

test("첫 화면에서 가만히 있으면 보드를 다시 그리지 않는다", async ({ page }) => {
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    Object.assign(window, { frames_: 0 });
    window.requestAnimationFrame = (f) => {
      (window as unknown as { frames_: number }).frames_ += 1;
      return request(f);
    };
  });
  await page.goto("/");
  await expect(page.locator("#rail")).toBeHidden();
  const frames = () => page.evaluate(() => (window as unknown as { frames_: number }).frames_);
  await expect(async () => {
    const before = await frames();
    expect(before).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    expect(await frames()).toBe(before);
  }).toPass({ timeout: 15_000 });
});

test("홈의 마지막에서도 이 사이트를 검사할 수 있다", async ({ page }) => {
  await page.goto("/");
  await page.getByText("이 사이트를 만든 방법").click();
  await page.getByRole("button", { name: "이 페이지 검사하기" }).click();
  await expect(page.locator("#check-site [data-site]")).toContainText("모두 빌드할 때 적어 둔 해시와 같습니다", { timeout: 15_000 });
});

test("사이트 검사는 빌드 목록에 없는 파일을 성공으로 세지 않는다", async ({ page }) => {
  await page.route("**/build-hashes.json", async (route) => {
    const list = await (await route.fetch()).json();
    await route.fulfill({ json: { "/": list["/"] } });
  });
  const { root } = await work(page, "web-deploy");
  await root.getByRole("button", { name: "지금 보는 이 사이트 검사하기" }).click();
  await expect(root.locator("[data-site]")).toContainText("지금 배포된 빌드의 것이 아닙니다");
});

test("화면 읽기 프로그램에는 조작한 뒤의 끝난 결과만 알린다", async ({ page }) => {
  const { root, output } = await work(page, "ios-26-4");
  await expect(root.getByRole("slider")).toHaveAttribute("aria-valuetext", "시작 화면이 확인한 뒤");
  await expect(output).toContainText("멈췄습니다");
  const live = root.locator("[data-done]");
  await expect(live).toBeEmpty();
  await root.getByRole("radio", { name: "고친 뒤" }).check();
  await expect(live).toContainText("초기화를 다시 실행했습니다");
});

test("이메일 주소는 눌러야 나오고, 한 번에 복사된다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  expect(await page.content()).not.toContain("minjunkim.dev@");
  await page.getByRole("button", { name: "이메일 주소 보기" }).click();
  await expect(page.locator("#contact .email")).toHaveAttribute("href", /^mailto:/);
  await page.getByRole("button", { name: "주소 복사" }).click();
  await expect(page.getByRole("button", { name: "복사했습니다" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\S+@\S+$/);
});

test("신분증에 쓴 이름이 마지막 보드에 제 이름과 나란히 나오고, 거기서 새로 쓰거나 지울 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 813 });
  await page.goto("/");
  const { root, output } = await scene(page, "qr-session");
  await expect(output).toContainText("보드에 이름을 그리거나", { timeout: 15_000 });
  // The example is nobody's name, so it does not go to the last board.
  const kept = () => page.evaluate(() => sessionStorage.getItem("visitor-name"));
  await root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect(output).toContainText("확인이 끝났습니다", { timeout: 10_000 });
  expect(await kept()).toBeNull();
  await root.getByRole("textbox", { name: "이름" }).fill("민준");
  await root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect(output).toContainText("확인이 끝났습니다", { timeout: 10_000 });
  const first = await kept();
  expect(first).toMatch(/^[\w-]{534}$/);

  // Wiped off the pass it is gone everywhere: here, on the last board, and in what the tab keeps.
  await root.getByRole("button", { name: "지우기" }).click();
  expect(await kept()).toBeNull();
  await expect(page.locator("#contact").getByRole("button", { name: "지우기" })).toBeDisabled();
  await root.getByRole("textbox", { name: "이름" }).fill("민준");
  await root.getByRole("button", { name: "QR로 확인하기" }).click();
  await expect.poll(kept, { timeout: 10_000 }).toBe(first);

  const contact = page.locator("#contact");
  await contact.evaluate((e) => e.scrollIntoView());
  await page.mouse.move(10, 10);
  await page.waitForTimeout(3500);
  const named = await lit(page);
  const erase = contact.getByRole("button", { name: "지우기" });
  await erase.click();
  await page.waitForTimeout(3500);
  const empty = await lit(page);
  expect(named).toBeGreaterThan(empty * 1.2);
  await expect(erase).toBeDisabled();
  await contact.getByRole("textbox", { name: "이름" }).fill("홍길동");
  await expect(erase).toBeEnabled();
  expect(await kept()).not.toBe(first);
  await erase.click();
  // By hand, on the board itself. The way to write to me stays in sight.
  const names = (await page.locator("#names").boundingBox())!;
  const hand = (x: number, y: number) => [names.x + names.width * x, names.y + names.height * y] as const;
  await page.mouse.move(...hand(0.15, 0.15));
  await page.mouse.down();
  await page.mouse.move(...hand(0.6, 0.22), { steps: 15 });
  await page.mouse.up();
  await expect(erase).toBeEnabled();
  // A letter has more than one stroke: the second one stays beside the first.
  const strokes = async () => atob((await kept())!.replaceAll("-", "+").replaceAll("_", "/")).split("").reduce((sum, c) => sum + c.charCodeAt(0).toString(2).replaceAll("0", "").length, 0);
  const once = await strokes();
  await page.mouse.move(...hand(0.15, 0.4));
  await page.mouse.down();
  await page.mouse.move(...hand(0.6, 0.47), { steps: 15 });
  await page.mouse.up();
  expect(await strokes()).toBeGreaterThan(once * 1.5);
  await expect(contact.getByRole("button", { name: "이메일 주소 보기" })).toBeInViewport({ ratio: 1 });
});

test("연락 화면이나 다른 페이지에서 지운 이름은 신분증에서도 지워지고, 다시 저장되지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 813 });
  await page.goto("/");
  const kept = () => page.evaluate(() => sessionStorage.getItem("visitor-name"));
  const contact = page.locator("#contact");
  const ways = [
    () => contact.getByRole("button", { name: "지우기" }).click(),
    async () => {
      await contact.getByRole("textbox", { name: "이름" }).fill("홍");
      await contact.getByRole("textbox", { name: "이름" }).fill("");
    },
  ];
  for (const wipe of ways) {
    const { root, output } = await scene(page, "qr-session");
    const field = root.getByRole("textbox", { name: "이름" });
    await field.fill("민준");
    await field.press("Enter");
    await expect(output).toContainText("확인이 끝났습니다", { timeout: 15_000 });
    expect(await kept()).not.toBeNull();
    await contact.evaluate((e) => e.scrollIntoView());
    await wipe();
    expect(await kept()).toBeNull();
    await scene(page, "qr-session");
    await expect(field).toHaveValue("");
    await expect(output).toContainText("이름을 쓰면 신분증이 나옵니다");
    await field.press("Enter");
    await expect(output).toContainText("먼저 이름을 써 주세요");
    expect(await kept()).toBeNull();
    await expect(contact.getByRole("button", { name: "지우기" })).toBeDisabled();
  }
});

test("다른 페이지에서 지운 이름은 뒤로 가기로 되살아난 홈에도 남지 않고, 그 사이 쓴 이름을 바꾸지 않는다", async ({ baseURL }) => {
  // Six checks of a pass at about three seconds each, before any page has loaded.
  test.slow();
  // Playwright switches off the cache that brings a page back as it was left. This browser has it.
  const browser = await chromium.launch({ channel: "chromium", ignoreDefaultArgs: ["--disable-back-forward-cache"] });
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 813 } });
  const kept = () => page.evaluate(() => sessionStorage.getItem("visitor-name"));
  const check = async (field: Locator, output: Locator, name: string) => {
    await field.fill(name);
    await field.press("Enter");
    await expect(output).toContainText("확인이 끝났습니다", { timeout: 15_000 });
  };
  // Checked at home, or only written there. Then wiped off on the page of the case, before or after another name.
  for (const [checked, last] of [[true, "라바사"], [false, ""], [true, ""], [false, "라바사"]] as const) {
    await page.goto("/");
    const { root, output } = await scene(page, "qr-session");
    const field = root.getByRole("textbox", { name: "이름" });
    if (checked) await check(field, output, "가나다");
    else await field.fill("가나다");
    await page.evaluate(() => ((window as unknown as { left: boolean }).left = true));
    await root.getByRole("link", { name: /원인과 결과 자세히 보기/ }).click();
    const bench = page.locator("[data-bench]");
    await expect(bench.locator("output")).toContainText("이 화면에서 합니다");
    const wipe = bench.getByRole("button", { name: "지우기" });
    if (last) await wipe.click();
    await check(bench.getByRole("textbox", { name: "이름" }), bench.locator("output"), "라바사");
    if (!last) await wipe.click();
    const name = await kept();
    expect(Boolean(name)).toBe(Boolean(last));
    await page.goBack({ waitUntil: "commit" });
    // The same page, not a new one.
    await expect.poll(() => page.evaluate(() => (window as unknown as { left?: boolean }).left)).toBe(true);
    await expect(field).toHaveValue("");
    await expect(output).toContainText("이름을 쓰면 신분증이 나옵니다");
    await field.press("Enter");
    await expect(output).toContainText("먼저 이름을 써 주세요");
    expect(await kept()).toBe(name);
    await expect(page.locator("#contact").getByRole("button", { name: "지우기" })).toBeEnabled({ enabled: Boolean(last) });
  }
  await browser.close();
});

test("방문자가 쓴 글자와 그 그림은 방문 통계가 읽지 않는 자리에만 나온다", async ({ page }) => {
  // The build of the tests has no key, so this checks what the page tells the library.
  const setup = readFileSync("src/components/PostHog.astro", "utf8");
  for (const off of ["capture_dead_clicks: false", "disable_session_recording: true", "capture_heatmaps: false"]) expect(setup).toContain(off);
  const name = "가나다라마바사아자차카타파하거너더러";
  /** Where the name stands: in a text, an attribute or a field. `open` are the places that the library may read. */
  const places = () => page.evaluate((start) => {
    const said = [...document.body.querySelectorAll("*")].filter((e) =>
      [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.includes(start)) ||
      [...e.attributes].some((a) => a.value.includes(start)) ||
      (e instanceof HTMLInputElement && e.value.includes(start)));
    const drawn = [...document.querySelectorAll(".still path")];
    return { said: said.map((e) => e.localName), drawn: drawn.length, open: [...said, ...drawn].filter((e) => !e.closest(".ph-no-capture")).map((e) => e.outerHTML.slice(0, 120)) };
  }, name.slice(0, 3));
  // Without motion every scene has its still picture, and the name is drawn into it.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("#qr-session [data-name]").fill(name);
  await expect(page.locator("#qr-session output")).toContainText("이름이 길어서");
  const picture = () => page.locator("#contact .still path").evaluateAll((all) => all.map((e) => e.getAttribute("d")).join());
  const before = await picture();
  await page.locator("#guest-name").fill(name);
  await expect(page.locator("#guest .note")).toContainText("이름이 길어서");
  expect(await picture()).not.toBe(before);
  const home = await places();
  expect(home.open).toEqual([]);
  expect(home.said).toEqual(expect.arrayContaining(["input", "output", "p"]));
  expect(home.drawn).toBeGreaterThan(0);

  const phone = await work(page, "qr-session");
  await phone.root.getByRole("radio", { name: "이 화면" }).check();
  await phone.root.locator("[data-name]").fill(name);
  await expect(phone.output).toContainText("이름이 길어서");
  const detail = await places();
  expect(detail.open).toEqual([]);
  expect(detail.said).toEqual(expect.arrayContaining(["input", "output"]));

  const hash = await work(page, "web-deploy");
  await hash.root.getByRole("textbox").fill(name);
  const file = await places();
  expect(file.open).toEqual([]);
  expect(file.said).toContain("input");
});

test("좁은 휴대폰에서도 구조 그림의 괄호는 안의 말과 한 줄에 있다", async ({ page }) => {
  for (const width of [320, 360, 390, 500]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/work/qr-session/");
    await page.evaluate(() => document.fonts.ready);
    const lines = await page.locator(".plan .part strong").evaluateAll((all) =>
      all.flatMap((e) => [...e.childNodes]).filter((n) => n.textContent!.startsWith("(")).map((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()];
        return { text: n.textContent, lines: new Set(rects.map((r) => Math.round(r.top))).size, needs: rects.reduce((sum, r) => sum + r.width, 0), has: n.parentElement!.getBoundingClientRect().width };
      }));
    expect(lines, `${width} ${JSON.stringify(lines)}`).toEqual([expect.objectContaining({ text: "(WebSocket)", lines: 1 })]);
  }
});

test("뒤로 가기로 다시 연 페이지에서 고른 조작과 장면이 어긋나지 않는다", async ({ page }) => {
  const answer = await work(page, "cs-answer");
  await answer.root.getByRole("slider").fill("7");
  await page.locator("main > :last-child").getByRole("link").click();
  await page.waitForURL(/myd-app/);
  await page.goBack();
  await expect(answer.root.getByRole("slider")).toHaveValue("3");
  const { root, output } = await work(page, "qr-session");
  await root.getByRole("radio", { name: "발급되는 과정" }).check();
  await expect(output).toContainText("신분증이 발급됐습니다", { timeout: 15_000 });
  await page.locator("main > :last-child").getByRole("link").click();
  await page.waitForURL(/cs-answer/);
  await page.goBack();
  await expect(root.getByRole("radio", { name: "내 휴대폰으로 해 보기" })).toBeChecked();
  await expect(output).toContainText("이 화면에서 합니다");
});

test("움직이는 동안에는 움직이는 중이라고 말하고, 지나가는 지역이나 아직 없는 결과를 말하지 않는다", async ({ page }) => {
  await page.addInitScript(() => {
    const said: string[] = ((window as unknown as { said: string[] }).said = []);
    new MutationObserver(() => {
      for (const e of document.querySelectorAll("#tbn-app output, #myd-app output, [data-bench] output")) if (e.textContent && !said.includes(e.textContent)) said.push(e.textContent);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said.splice(0));
  const drives = async (output: Locator, root: Locator, first: string, then: string) => {
    await expect(output).toContainText(first, { timeout: 15_000 });
    expect(await said()).toEqual(["충남으로 이동하는 중입니다.", expect.stringContaining(first)]);
    await root.getByRole("radio", { name: "제주" }).check();
    await expect(output).toContainText(then, { timeout: 10_000 });
    expect(await said()).toEqual(["제주로 이동하는 중입니다.", expect.stringContaining(then)]);
  };
  await page.goto("/");
  const radio = await scene(page, "tbn-app");
  await drives(radio.output, radio.root, "지금은 충남 지역입니다", "지금은 제주 지역입니다");
  const myd = await scene(page, "myd-app");
  await expect(myd.output).toContainText("포인트를 받았습니다", { timeout: 15_000 });
  expect((await said()).filter((text) => text.includes("데이터"))).toEqual(["쇼핑 데이터를 기업에 보내는 중입니다.", expect.stringContaining("포인트가 들어오는 중입니다"), expect.stringContaining("포인트를 받았습니다")]);
  const border = await work(page, "tbn-app");
  await drives(border.output, border.root, "천안은 충남인데, 충북 방송이 나옵니다", "앱을 켜면 제주 방송이 나옵니다");
});

test("사례마다 상세 페이지로 가는 단추가 조작보다 먼저 보이고, 블로그로 가는 링크는 없다", async ({ page }) => {
  for (const [width, height] of [[1440, 813], [390, 664], [360, 740]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const id of ["tbn-app", "qr-session", "cs-answer", "myd-app"]) {
      const button = page.locator(`#${id}`).getByRole("link", { name: /원인과 결과 자세히 보기/ });
      await expect(button).toHaveAttribute("href", `/work/${id}/`);
      if (width < 992) await page.locator(`#${id}`).evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
      else await scene(page, id);
      await expect(button, `${width} ${id}`).toBeInViewport({ ratio: 1 });
      const [box, controls, board] = await Promise.all([button, page.locator(`#${id} .controls`), page.locator("#slot")].map(async (e) => (await e.boundingBox())!));
      expect(box!.y + box!.height, `${width} ${id}`).toBeLessThan(controls!.y);
      if (width < 992) expect(box!.y, `${width} ${id}`).toBeGreaterThanOrEqual(board!.y + board!.height);
    }
    await expect(page.locator('a[href*="github.io"], a[href^="/writing"]')).toHaveCount(0);
  }
});

test("어떤 이름을 써도 읽을 수 있는 크기로 나오고, 들어가지 않는 것은 알려 준다", async ({ page }) => {
  test.slow();
  const picture = () => page.evaluate(() => {
    const kept = sessionStorage.getItem("visitor-name");
    if (!kept) return null;
    const bits = [...kept].flatMap((c) => { const v = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_".indexOf(c); return [5, 4, 3, 2, 1, 0].map((b) => (v >> b) & 1); }).slice(0, 3200);
    const on = bits.flatMap((bit, i) => (bit ? [[i % 80, Math.floor(i / 80)] as const] : []));
    const rows = new Set(on.map(([, y]) => y));
    // Rows without a disc between the first and the last one part two lines.
    const high = Math.max(...rows) - Math.min(...rows) + 1;
    return { bits: bits.join(""), count: on.length, left: Math.min(...on.map(([x]) => x)), right: Math.max(...on.map(([x]) => x)), high };
  });
  // The letters are those of the device, so the longest name may be cut on one and not on another.
  const longest = "채용담당자입니다반가워요";
  const whole = ["김", "민준", "홍길동", "황별님", "남궁민수", "채용담당자", "하이헬로우 안녕?", "뷁뚫꽳", "채용담당자입니다", "가나다라마바사아자차", longest, "Kim", "Alexander Kim", "Christopher Lee", "2027년 1월", "(주)에이비씨 R&D", "O'Brien-Smith", "ㄱ", "!?"];
  for (const [width, height] of [[390, 664], [1440, 813]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const field = page.locator("#guest-name");
    const note = page.locator("#guest .note");
    const usual = (await note.textContent())!;
    /** How much of the name the note says is there. It must be its beginning, and not all of it. */
    const cut = async (name: string) => {
      const part = /이름이 길어서 보드에는 「(.+)」까지만 나옵니다/.exec((await note.textContent())!)?.[1] ?? "";
      return name.startsWith(part) && part.length < name.length ? part.length : 0;
    };
    const seen = new Set<string>();
    for (const name of whole) {
      await field.fill(name);
      const drawn = (await picture())!;
      expect(drawn, name).not.toBeNull();
      expect(drawn.count, name).toBeGreaterThan(8);
      // Nothing touches the end of the field, and letters stand at least 13 small discs high in every line.
      expect(drawn.left >= 0 && drawn.right <= 79 && drawn.high <= 40, `${name} ${JSON.stringify({ ...drawn, bits: "" })}`).toBe(true);
      expect(seen.has(drawn.bits), name).toBe(false);
      seen.add(drawn.bits);
      if (name !== longest || (await note.textContent()) === usual) await expect(note, name).toHaveText(usual);
      else expect(await cut(name), name).toBeGreaterThanOrEqual(8);
    }
    // Blanks around a name change nothing, and blanks alone are no name.
    await field.fill("민준");
    const plain = (await picture())!.bits;
    await field.fill("   민준  ");
    expect((await picture())!.bits).toBe(plain);
    await field.fill("    ");
    expect(await picture()).toBeNull();
    // What cannot be read stays away, and the visitor hears of it.
    const long = "가나다라마바사아자차카타파하거너더러";
    await field.fill(long);
    await expect(note).toHaveText(/이름이 길어서/);
    expect(await cut(long)).toBeGreaterThanOrEqual(8);
    await field.fill("민준😀");
    await expect(note).toHaveText("그림 문자는 빼고 보드에 나옵니다.");
    expect((await picture())!.bits).toBe(plain);
    await field.fill("😀👍🏽");
    await expect(note).toHaveText("그림 문자는 보드에 나오지 않습니다. 글자로 써 주세요.");
    expect(await picture()).toBeNull();
    await field.fill("");
    await expect(note).toHaveText(usual);
    // While a syllable is still being put together the field keeps it, and the board follows.
    const keys = await page.context().newCDPSession(page);
    await field.focus();
    const steps = new Set<string>();
    for (const text of ["ㅎ", "호", "홍"]) {
      await keys.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
      await expect(field).toHaveValue(text);
      steps.add((await picture())!.bits);
    }
    await keys.send("Input.insertText", { text: "홍" });
    await expect(field).toHaveValue("홍");
    expect(steps.size).toBe(3);
  }
});

test("연락 영역에서 이력서 PDF를 받을 수 있다", async ({ page, request }) => {
  await page.goto("/");
  const link = page.locator("#contact").getByRole("link", { name: "이력서 PDF" });
  await expect(link).toHaveAttribute("href", "/MINJUN_KIM_resume.pdf");
  const res = await request.get("/MINJUN_KIM_resume.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("앱 화면이 실제로 불러와지고 설명과 출처가 있다", async ({ page }) => {
  for (const id of ["tbn-app", "myd-app", "ios-26-4", "tbn-force-update"]) {
    await page.goto(`/work/${id}/`);
    const shot = page.locator("figure");
    await expect(shot).toHaveCount(1);
    await shot.scrollIntoViewIfNeeded();
    const img = shot.locator("img");
    await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
    // The width/height attributes must match the file, or the page jumps while it loads.
    expect(await img.evaluate((e: HTMLImageElement) => [e.naturalWidth, e.naturalHeight])).toEqual([Number(await img.getAttribute("width")), Number(await img.getAttribute("height"))]);
    expect((await img.getAttribute("alt"))!.length).toBeGreaterThan(10);
    await expect(shot.locator("figcaption")).toContainText("App Store 공개 화면");
  }
});

test("휴대폰 너비에서 가로로 넘치지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/", "/about/", "/writing/", "/work/tbn-app/", "/work/web-deploy/", "/work/imageio/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
});

test("파비콘이 DESIGN.md의 대표 색을 쓴다", async ({ request }) => {
  expect(await (await request.get("/favicon.svg")).text()).toContain(loadDesign().tokens.get("--brand")!.light);
});
