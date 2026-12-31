import { devices, expect, test, type Browser, type Page } from "@playwright/test";

// Here the site runs in the runtime of Cloudflare, with the server that joins a board with a phone (worker/index.ts).
// The other tests see plain files only, where the scene goes on without a phone.
const SITE = "http://localhost:4330";
test.use({ baseURL: SITE, viewport: { width: 1440, height: 900 } });

test.beforeEach(async ({ request }, info) => {
  // The runtime may still be starting when the plain files are already there.
  info.setTimeout(90_000);
  await expect(async () => expect((await request.get(SITE)).status()).toBe(200)).toPass({ timeout: 60_000 });
});

/** Opens the scene and collects the codes that the board has shown. */
async function openBoard(page: Page) {
  const tokens: string[] = [];
  page.on("websocket", (ws) => ws.on("framereceived", ({ payload }) => {
    const message = JSON.parse(String(payload)) as { t: string; token?: string };
    if (message.token) tokens.push(message.token);
  }));
  await page.goto("/work/qr-session/");
  const root = page.locator("[data-bench]");
  await expect(root.locator("output")).toContainText("보드의 QR을 찍어 보세요", { timeout: 20_000 });
  return { root, output: root.locator("output"), tokens };
}
async function openPhone(browser: Browser, token: string) {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await context.newPage();
  await page.goto(`${SITE}/P/${token}`);
  return { context, page, status: page.locator("#status") };
}

test("휴대폰으로 QR을 열면 보드와 이어지고, 도중에 QR이 바뀌어도 확인이 끝난다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const phone = await openPhone(browser, board.tokens[0]!);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  await expect(board.output).toContainText("휴대폰이 연결됐습니다");
  // Written with a finger, then in the field.
  const pad = (await phone.page.locator("#pad").boundingBox())!;
  await phone.page.mouse.move(pad.x + pad.width * 0.2, pad.y + pad.height * 0.3);
  await phone.page.mouse.down();
  await phone.page.mouse.move(pad.x + pad.width * 0.7, pad.y + pad.height * 0.7, { steps: 10 });
  await phone.page.mouse.up();
  await phone.page.locator("#name").fill("민준");
  const before = board.tokens.length;
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(board.output).toContainText("도중에 QR이 바뀌어도 이어졌습니다", { timeout: 15_000 });
  await expect(phone.status).toContainText("이 휴대폰의 연결은 이어졌습니다");
  // Nobody touched the board, and a screen reader there still hears how it ended.
  await expect(board.root.locator("[data-done]")).toContainText("확인이 끝났습니다");
  expect(board.tokens.length).toBe(before + 1);
  // The name is on both screens and stays there until the tab is closed.
  const kept = (p: Page) => p.evaluate(() => sessionStorage.getItem("visitor-name"));
  expect(await kept(page)).toBe(await kept(phone.page));
  expect(await kept(page)).toMatch(/^[\w-]{534}$/);
  // The other way needs a new connection, and the board says so.
  await board.root.getByRole("radio", { name: /끊김/ }).check();
  await expect(board.output).toContainText("새 QR을 다시 찍어 주세요", { timeout: 10_000 });
  const again = await openPhone(browser, board.tokens.at(-1)!);
  await expect(board.output).toContainText("휴대폰이 연결됐습니다");
  await again.context.close();
  await phone.context.close();
});

test("움직임을 줄인 보드에서도 휴대폰으로 시작한 확인이 끝난다", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tokens: string[] = [];
  page.on("websocket", (ws) => ws.on("framereceived", ({ payload }) => {
    const { token } = JSON.parse(String(payload)) as { token?: string };
    if (token) tokens.push(token);
  }));
  await page.goto("/work/qr-session/");
  const root = page.locator("[data-bench]");
  await root.getByRole("button", { name: "새 QR 띄우기" }).click();
  await expect(root.locator("output")).toContainText("보드의 QR을 찍어 보세요");
  const phone = await openPhone(browser, tokens[0]!);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  await phone.page.locator("#name").fill("민준");
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(root.locator("output")).toContainText("도중에 QR이 바뀌어도 이어졌습니다", { timeout: 15_000 });
  await expect(phone.status).toContainText("이 휴대폰의 연결은 이어졌습니다");
  await phone.context.close();
});

test("같은 QR을 찍은 두 번째 휴대폰이 먼저 연결한 휴대폰을 밀어내지 않고, 그 휴대폰이 나가면 새 QR이 뜬다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const first = await openPhone(browser, board.tokens[0]!);
  await expect(first.status).toContainText("보드와 연결됐습니다");
  const second = await openPhone(browser, board.tokens[0]!);
  await expect(second.status).toContainText("이미 썼거나 만료된 QR입니다");
  await expect(first.status).toContainText("보드와 연결됐습니다");
  await expect(board.output).toContainText("휴대폰이 연결됐습니다");
  await second.context.close();
  await expect(first.status).toContainText("보드와 연결됐습니다");
  await first.context.close();
  await expect(board.output).toContainText("보드의 QR을 찍어 보세요");
});

test("확인하는 도중에 보드에서 다른 장면을 봐도 휴대폰의 확인은 끝난다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const phone = await openPhone(browser, board.tokens[0]!);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  await phone.page.locator("#name").fill("민준");
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(phone.status).toContainText("이름을 확인하는 중입니다");
  await board.root.getByRole("radio", { name: /발급/ }).check();
  await page.locator("footer").evaluate((e) => e.scrollIntoView());
  await expect(phone.status).toContainText("이 휴대폰의 연결은 이어졌습니다", { timeout: 10_000 });
  await phone.context.close();
});

test("보드가 답하지 않으면 휴대폰이 기다리기를 그만둔다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const phone = await openPhone(browser, board.tokens[0]!);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  // The computer sleeps: its page does nothing any more, and the connection stays.
  await page.evaluate(() => {
    const until = Date.now() + 16_000;
    setTimeout(() => {
      while (Date.now() < until);
    });
  });
  await phone.page.locator("#name").fill("민준");
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(phone.status).toContainText("보드에서 답이 오지 않아", { timeout: 15_000 });
  await phone.context.close();
});

test("연결이 안 되면 예시 신분증을 보여 주고, 다시 연결할 수 있다", async ({ page }) => {
  let refuse = true;
  await page.routeWebSocket(/\/live$/, (ws) => (refuse ? ws.close() : ws.connectToServer()));
  await page.goto("/work/qr-session/");
  const root = page.locator("[data-bench]");
  await expect(root.locator("output")).toContainText("휴대폰을 연결할 수 없어 이 화면에서 합니다. 제 이름은 예시입니다", { timeout: 20_000 });
  refuse = false;
  await root.getByRole("button", { name: "휴대폰 다시 연결하기" }).click();
  await expect(root.locator("output")).toContainText("보드의 QR을 찍어 보세요", { timeout: 15_000 });
  await expect(root.getByRole("radio", { name: "휴대폰", exact: true })).toBeChecked();
  await expect(root.getByRole("button", { name: "휴대폰 다시 연결하기" })).toBeHidden();
});

test("연결이 하나뿐이면 도중에 바뀐 QR이 휴대폰의 연결을 끊는다", async ({ page, browser }) => {
  const board = await openBoard(page);
  await board.root.getByRole("radio", { name: /끊김/ }).check();
  await expect.poll(() => board.tokens.length).toBeGreaterThan(1);
  const phone = await openPhone(browser, board.tokens.at(-1)!);
  await expect(board.output).toContainText("휴대폰이 연결됐습니다");
  await phone.page.locator("#name").fill("민준");
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(board.output).toContainText("QR이 바뀌자 확인이 끊겼습니다", { timeout: 15_000 });
  await expect(phone.status).toContainText("연결이 끊겼습니다");
  // The old code is worth nothing now.
  const late = await openPhone(browser, board.tokens[0]!);
  await expect(late.status).toContainText("이미 썼거나 만료된 QR입니다");
  await phone.context.close();
  await late.context.close();
});

test("같은 탭에서 다시 연결한 휴대폰에서 이름을 비우면 앞서 쓴 이름도 남지 않는다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const phone = await openPhone(browser, board.tokens[0]!);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  await phone.page.locator("#name").fill("민준");
  await phone.page.getByRole("button", { name: "확인 받기" }).click();
  await expect(phone.status).toContainText("확인이 끝났습니다", { timeout: 15_000 });
  const kept = () => phone.page.evaluate(() => sessionStorage.getItem("visitor-name"));
  expect(await kept()).not.toBeNull();
  const shown = board.tokens.length;
  await board.root.getByRole("button", { name: "새 QR 띄우기" }).click();
  await expect.poll(() => board.tokens.length).toBeGreaterThan(shown);
  await phone.page.goto(`${SITE}/P/${board.tokens.at(-1)!}`);
  await expect(phone.status).toContainText("보드와 연결됐습니다");
  await phone.page.locator("#name").fill("홍");
  await phone.page.locator("#name").fill("");
  expect(await kept()).toBeNull();
  await phone.context.close();
});

test("휴대폰이 나가면 보드가 새 QR을 띄우고, 보드가 닫히면 휴대폰의 연결도 끝난다", async ({ page, browser }) => {
  const board = await openBoard(page);
  const first = await openPhone(browser, board.tokens[0]!);
  await expect(board.output).toContainText("휴대폰이 연결됐습니다");
  await first.context.close();
  await expect(board.output).toContainText("보드의 QR을 찍어 보세요");
  const second = await openPhone(browser, board.tokens.at(-1)!);
  await expect(second.status).toContainText("보드와 연결됐습니다");
  await page.goto("/about/");
  await expect(second.status).toContainText("보드와 연결이 끝났습니다");
  await second.context.close();
});

test("서버는 이 사이트의 보드와 휴대폰만 받고, 이름이 아닌 글은 전하지 않는다", async ({ page, request }) => {
  expect((await request.get("/live")).status()).toBe(426);
  const upgrade = { Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" };
  expect((await request.get("/live", { headers: { ...upgrade, Origin: "https://example.com" } })).status()).toBe(403);
  const pass = await request.get("/P/0123456789ABCDE");
  const headers = ["cache-control", "x-robots-tag", "referrer-policy", "x-content-type-options", "x-frame-options"].map((name) => pass.headers()[name]);
  expect([pass.status(), ...headers]).toEqual([200, "no-store", "noindex", "no-referrer", "nosniff", "DENY"]);
  const board = await openBoard(page);
  /** Joins as a phone and says one thing. Returns the code with which the server ends it. */
  const closed = (token: string, message: string) => page.evaluate(([token, message]) => new Promise<number>((done) => {
    const ws = new WebSocket(`ws://${location.host}/live/${token}`);
    ws.onmessage = () => ws.send(message!);
    ws.onclose = (e) => done(e.code);
  }), [token, message]);
  const token = board.tokens[0]!;
  expect(await closed(token, JSON.stringify({ t: "draw", name: "<b>글</b>" }))).toBe(4006);
  // A code works once, also for one that did not behave. The board then asks for the next.
  expect(await closed(token, "x".repeat(201))).toBe(4001);
  await expect.poll(() => board.tokens.length).toBeGreaterThan(1);
  expect(await closed(board.tokens.at(-1)!, "x".repeat(201))).toBe(4006);
  // Wrong codes, more than one board bears, do not spoil the codes that come after them.
  for (let i = 0; i < 11; i += 1) expect(await closed(`${token.slice(0, 9)}000000`, "")).toBe(4001);
  const before = board.tokens.length;
  await board.root.getByRole("button", { name: "새 QR 띄우기" }).click();
  await expect.poll(() => board.tokens.length).toBeGreaterThan(before);
  expect(await closed(board.tokens.at(-1)!, "x")).toBe(4006);
});
