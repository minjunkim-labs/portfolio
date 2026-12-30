import { expect, test, type Page } from "@playwright/test";
import { loadDesign } from "../design.mjs";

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
  for (const [path, count] of [["/", 25], ["/about/", 8], ["/writing/", 8], ["/work/ios-26-4/", 6], ["/none", 5]] as const) {
    await page.goto(path);
    const targets = await page.locator(".site-nav a, .button:visible, .choice label, .range input, .file input, .more, .list-links a, .out, .try, .next a, h2 > a, h3 > a").all();
    expect(targets.length, path).toBeGreaterThanOrEqual(count);
    for (const target of targets) {
      const box = await target.boundingBox();
      expect(box!.height + 0.5, `${path} ${await target.textContent()}`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("작업 12개가 첫 화면에서 모두 이어지고, 저마다 역할을 적은 페이지가 있다", async ({ page }) => {
  await page.goto("/");
  const links = await page.locator('main a[href^="/work/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href")!));
  expect(new Set(links).size).toBe(12);
  await expect(page.locator(".scene[id]")).toHaveCount(5);
  await expect(page.locator(".scene[id] .role")).toHaveCount(5);
  for (const link of links) {
    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("header").getByText("맡은 일.")).toBeVisible();
  }
});

/** Brings a scene to the reading position and returns its part of the page. */
async function scene(page: Page, id: string) {
  const root = page.locator(`#${id}`);
  await root.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY + 40));
  return { root, output: root.locator("output") };
}

/** The same controls and the same answers, with the big board and with the still pictures. */
async function tryEveryScene(page: Page, moving: boolean) {
  const splash = await scene(page, "ios-26-4");
  await expect(splash.output).toContainText("멈췄습니다");
  await splash.root.getByRole("radio", { name: "고친 뒤" }).check();
  await expect(splash.output).toContainText("초기화를 다시 실행했습니다");
  await splash.root.getByRole("radio", { name: "고치기 전" }).check();
  await splash.root.getByRole("slider").fill("2");
  await expect(splash.output).toContainText("제때 실행됐습니다");

  const gate = await scene(page, "tbn-force-update");
  await expect(gate.output).toContainText("12명이 들어갔고");
  await gate.root.getByRole("radio", { name: "실패", exact: true }).check();
  await expect(gate.output).toContainText("15명 중 15명이 들어갔습니다");
  await gate.root.getByRole("radio", { name: "앱을 막는다" }).check();
  await expect(gate.output).toContainText("15명이 막혔습니다");

  const hash = await scene(page, "web-deploy");
  await expect(hash.output).toContainText("배포 실패입니다");
  await hash.root.getByRole("button", { name: "빌드한 파일과 같게 하기" }).click();
  await expect(hash.output).toContainText("배포 성공입니다");
  await hash.root.getByRole("textbox").fill("other");
  await expect(hash.output).toContainText("배포 실패입니다");
  await hash.root.getByRole("button", { name: "지금 보는 이 사이트 검사하기" }).click();
  await expect(hash.root.locator("[data-site]")).toContainText("모두 빌드할 때 적어 둔 해시와 같습니다");

  const queue = await scene(page, "queue-lab");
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

  const sessions = await scene(page, "sdk-flaky");
  await sessions.root.getByRole("button", { name: "고친 뒤 2,400번" }).click();
  await expect(sessions.output).toContainText("2,400번 실행, 실패 0번");
  await sessions.root.getByRole("button", { name: "고치기 전 2,400번" }).click();
  await expect(sessions.output).toContainText("2,400번 실행, 실패 15번");
}

test("보드에서 장면 다섯 개의 조작이 결과 글로 이어진다", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/live/);
  await expect(page.locator("#board")).toBeVisible();
  await tryEveryScene(page, true);
  expect(errors).toEqual([]);
});

test("보드가 넘어오기 전에 누른 것도 그대로 이어진다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/live/);
  // Pressed without scrolling there first: the scenes are not on the board yet.
  await page.locator("#queue-lab").getByRole("button", { name: "작업 하나를 3번 끊어 보기" }).dispatchEvent("click");
  await page.locator("#sdk-flaky").getByRole("button", { name: "고친 뒤 2,400번" }).dispatchEvent("click");
  const sessions = await scene(page, "sdk-flaky");
  await expect(sessions.output).toContainText("2,400번 실행, 실패 0번");
  const queue = await scene(page, "queue-lab");
  await expect(queue.output).toContainText("전달 3번을 다 써서 실패 큐로 갔습니다", { timeout: 25_000 });
});

test("움직임 줄이기에서는 보드 대신 멈춘 그림이 나오고 조작은 그대로 된다", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/live/);
  await expect(page.locator("#board")).toBeHidden();
  await expect(page.locator(".scene .still:visible")).toHaveCount(5);
  await tryEveryScene(page, false);
});

test("스크립트가 없어도 이름, 사례, 그림, 연락처가 보인다", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#hero .still:visible")).toHaveCount(1);
  await expect(page.locator(".scene .still:visible")).toHaveCount(5);
  await expect(page.locator(".controls:visible, .email:visible")).toHaveCount(0);
  await expect(page.locator("#contact").getByRole("link", { name: "LinkedIn" })).toBeVisible();
  await context.close();
});

test("키보드만으로 사례를 만지고 연락처까지 갈 수 있다", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "본문으로 가기" })).toBeFocused();
  const { root, output } = await scene(page, "ios-26-4");
  await root.getByRole("slider").focus();
  await page.keyboard.press("Home");
  await expect(output).toContainText("제때 실행됐습니다");
  await page.keyboard.press("End");
  await expect(output).toContainText("멈췄습니다");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(root.getByRole("radio", { name: "고친 뒤" })).toBeChecked();
  await expect(output).toContainText("다시 실행했습니다");
});

test("첫 화면에서 스크롤하지 않아도 직무, 이력서, 아래로 가는 안내가 보인다", async ({ page }) => {
  for (const [width, height] of [[390, 844], [390, 664], [820, 1180], [768, 1024], [1024, 768], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const hero = page.locator("#hero");
    const nav = (await page.locator("nav").boundingBox())!;
    for (const part of [page.locator("h1"), hero.getByRole("link", { name: "이력서 PDF" }), hero.getByRole("link", { name: /직접 고쳐 보세요/ })]) {
      const box = (await part.boundingBox())!;
      expect(box.y, `${width}x${height}`).toBeGreaterThanOrEqual(nav.y + nav.height);
      // Its middle: on a phone with the browser bars open the last line may touch the edge.
      expect(box.y + box.height / 2, `${width}x${height}`).toBeLessThanOrEqual(height - 8);
    }
  }
});

test("창이 첫 화면보다 낮으면 끝까지 내려 본 뒤에 보드가 물러난다", async ({ page }) => {
  for (const [width, height] of [[375, 553], [360, 640], [844, 390], [667, 375], [640, 400]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const nav = (await page.locator("nav").boundingBox())!;
    const title = (await page.locator("h1").boundingBox())!;
    expect(title.y, `${width}x${height}`).toBeGreaterThanOrEqual(nav.y + nav.height);
    expect(title.y + title.height, `${width}x${height}`).toBeLessThanOrEqual(height);
    const [proof, act] = [(await page.locator("#hero .proof").boundingBox())!, (await page.locator("#hero .act .button").first().boundingBox())!];
    expect(act.y, `${width}x${height}`).toBeGreaterThanOrEqual(proof.y + proof.height);
    const cue = page.locator("#hero").getByRole("link", { name: /직접 고쳐 보세요/ });
    await page.evaluate(() => scrollTo(0, document.querySelector("#hero .pin")!.clientHeight - innerHeight));
    await expect(cue).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#hero .act")).toHaveCSS("opacity", "1");
  }
});

test("결과 글이 길어져도 아래 글이 밀리지 않는다", async ({ page }) => {
  for (const width of [360, 390, 1000, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const splash = await scene(page, "ios-26-4");
    await expect(splash.output).not.toBeEmpty();
    const height = () => splash.output.evaluate((e) => (e as HTMLElement).offsetHeight);
    const before = await height();
    await expect(splash.output).toContainText("멈췄습니다");
    expect(await height(), String(width)).toBe(before);
    const gate = await scene(page, "tbn-force-update");
    await gate.root.getByRole("radio", { name: "실패", exact: true }).check();
    await expect(gate.output).toContainText("15명 중 15명이 들어갔습니다");
    expect(await gate.output.evaluate((e) => (e as HTMLElement).offsetHeight === Math.round(Number.parseFloat(getComputedStyle(e).minHeight))), String(width)).toBe(true);
  }
});

test("좁은 화면에서 초점이 고정된 보드 뒤에 숨지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await scene(page, "sdk-flaky");
  await page.locator("#sdk-flaky .more").focus();
  for (let i = 0; i < 22; i += 1) {
    await page.keyboard.press("Shift+Tab");
    const at = await page.evaluate(() => {
      const [focus, board] = [document.activeElement!.getBoundingClientRect(), document.querySelector("#slot")!.getBoundingClientRect()];
      return { name: document.activeElement!.outerHTML.slice(0, 90), inside: !!document.activeElement!.closest(".scene"), top: focus.top, bottom: focus.bottom, board: board.bottom };
    });
    if (!at.inside) break;
    expect(at.top, at.name).toBeGreaterThanOrEqual(at.board);
    expect(at.bottom, at.name).toBeLessThanOrEqual(844);
  }
});

test("작업 구역에 도착했을 때 보드의 이름이 온전하고, 첫 화면의 단추는 바로 만질 수 있는 사례로 간다", async ({ page }) => {
  for (const size of [{ width: 360, height: 740 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(size);
    await page.goto("/#work");
    // The change to the first scene begins when its top passes 74% of the window (src/board/stage.ts).
    const top = await page.locator("#ios-26-4").evaluate((e) => e.getBoundingClientRect().top / window.innerHeight);
    expect(top, JSON.stringify(size)).toBeGreaterThanOrEqual(0.74);
  }
  await page.goto("/");
  await page.getByRole("link", { name: /직접 고쳐 보세요/ }).click();
  await expect(page.locator("#ios-26-4 output")).toContainText("멈췄습니다");
});

test("보는 중에 움직임 줄이기를 켜면 보드가 멈추고 그림으로 바뀐다", async ({ page }) => {
  await page.goto("/");
  const { root, output } = await scene(page, "sdk-flaky");
  await expect(output).toContainText("2,400번 실행");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/live/);
  await expect(page.locator("#board")).toBeHidden();
  await expect(root.locator(".still")).toBeVisible();
  await root.getByRole("button", { name: "고친 뒤 2,400번" }).click();
  await expect(output).toContainText("실패 0번");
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
  await expect(page.locator("#web-deploy output")).toContainText("배포 실패입니다");
  const frames = () => page.evaluate(() => (window as unknown as { frames_: number }).frames_);
  await expect(async () => {
    const before = await frames();
    expect(before).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    expect(await frames()).toBe(before);
  }).toPass({ timeout: 15_000 });
});

test("사이트 검사는 빌드 목록에 없는 파일을 성공으로 세지 않는다", async ({ page }) => {
  await page.route("**/build-hashes.json", async (route) => {
    const list = await (await route.fetch()).json();
    await route.fulfill({ json: { "/": list["/"] } });
  });
  await page.goto("/");
  const { root } = await scene(page, "web-deploy");
  await root.getByRole("button", { name: "지금 보는 이 사이트 검사하기" }).click();
  await expect(root.locator("[data-site]")).toContainText("지금 배포된 빌드의 것이 아닙니다");
});

test("화면 읽기 프로그램에는 조작한 뒤의 끝난 결과만 알린다", async ({ page }) => {
  await page.goto("/");
  const { root, output } = await scene(page, "ios-26-4");
  await expect(root.getByRole("slider")).toHaveAttribute("aria-valuetext", "시작 화면이 확인한 뒤");
  await expect(output).toContainText("멈췄습니다");
  const live = root.locator("[data-done]");
  await expect(live).toBeEmpty();
  await root.getByRole("radio", { name: "고친 뒤" }).check();
  await expect(live).toContainText("초기화를 다시 실행했습니다");
});

test("이메일 주소는 눌러야 나오고, 마지막 보드에 그린 그림은 글자로 복사된다", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  expect(await page.content()).not.toContain("minjunkim.dev@");
  await page.getByRole("button", { name: "이메일 주소 보기" }).click();
  await expect(page.locator("#contact .email")).toHaveAttribute("href", /^mailto:/);
  await page.getByRole("button", { name: "주소 복사" }).click();
  await expect(page.getByRole("button", { name: "복사했습니다" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^\S+@\S+$/);

  const mail = page.locator("#mail");
  await mail.scrollIntoViewIfNeeded();
  const copy = async () => {
    await page.getByRole("button", { name: "그림 복사" }).click();
    await expect(page.locator("[data-note]")).toContainText("복사했습니다");
    return page.evaluate(() => navigator.clipboard.readText());
  };
  const before = await copy();
  expect(before.split("\n")).toHaveLength(10);
  const box = (await mail.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 24, { steps: 12 });
  await page.mouse.up();
  expect(await copy()).not.toBe(before);
  await page.getByRole("button", { name: "지우기" }).click();
  expect(await copy()).toBe(before);

  // The same picture tool from the keyboard: the first key shows the cursor, then arrows move and Space turns a disc.
  await mail.focus();
  for (const key of [...Array(9).fill("ArrowDown"), "ArrowRight", "Space"]) await page.keyboard.press(key);
  expect(await copy()).not.toBe(before);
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
  for (const id of ["ios-26-4", "tbn-force-update"]) {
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
  for (const path of ["/", "/about/", "/writing/", "/work/web-deploy/", "/work/imageio/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  }
});

test("파비콘이 DESIGN.md의 대표 색을 쓴다", async ({ request }) => {
  expect(await (await request.get("/favicon.svg")).text()).toContain(loadDesign().tokens.get("--brand")!.light);
});
