import { expect, test } from "@playwright/test";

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

test("메뉴 링크의 누르는 영역이 44px 이상이다", async ({ page }) => {
  await page.goto("/");
  for (const link of await page.locator(".site-nav a").all()) {
    const box = await link.boundingBox();
    expect(box!.height + 0.5).toBeGreaterThanOrEqual(44);
  }
});

test("첫 줄이 한 분야로 좁지 않고, 작업은 분야 태그로 거를 수 있다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("iOS·React Native 앱을");
  await expect(page.locator("h1")).toContainText("배포와 서버까지");

  const cards = page.locator(".work");
  await expect(cards).toHaveCount(9);
  await expect(page.locator("#work-count")).toHaveText("작업 9개");

  const visibleIds = () => page.locator(".work:visible").evaluateAll((els) => els.map((e) => e.id).sort());

  await page.getByRole("button", { name: "인프라·배포" }).click();
  await expect(page.getByRole("button", { name: "인프라·배포" })).toHaveAttribute("aria-pressed", "true");
  expect(await visibleIds()).toEqual(["ci-disk", "queue-lab", "web-deploy"]);
  await expect(page.locator("#work-count")).toHaveText("인프라·배포 작업 3개");

  await page.getByRole("button", { name: "모바일" }).click();
  expect(await visibleIds()).toEqual(["imageio", "ios-26-4", "ios-sdk", "qr-session"]);

  // ios-sdk has two tags, so it shows under both 모바일 and 서버·SDK
  await page.getByRole("button", { name: "서버·SDK" }).click();
  expect(await visibleIds()).toEqual(["ios-sdk", "queue-lab", "sdk-flaky"]);

  await page.getByRole("button", { name: "AI" }).click();
  expect(await visibleIds()).toEqual(["repo-office"]);

  await page.getByRole("button", { name: "전체" }).click();
  await expect(page.locator(".work:visible")).toHaveCount(9);
});

test("스크립트가 없으면 작업이 모두 보이고 분야 버튼은 숨겨진다", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".work:visible")).toHaveCount(9);
  await expect(page.locator("#work-filter")).toBeHidden();
  await context.close();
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
