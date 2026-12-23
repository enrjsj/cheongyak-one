import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4174" });

for (const width of [390, 1440]) test(`행복주택 마감일이 지나면 기본 목록에서 빠지고 접수마감으로 다시 조회된다 (${width}px)`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.clock.install({ time: new Date("2026-12-16T14:59:00Z") });
  const rental = {
    id: 531, title: "서울 행복주택", sourceSystem: "MYHOME_PUBLIC_RENTAL", housingCategory: "PUBLIC_RENTAL",
    rentType: "행복주택", regionCode: "서울", applyStartDate: "2026-12-09", applyEndDate: "2026-12-16",
    syncedAt: "2026-12-16T07:00:00Z",
  };
  let expired = false;
  const searches: URLSearchParams[] = [];
  await page.route("**/api/v1/**", route => {
    const { pathname, searchParams: params } = new URL(route.request().url());
    const item = { ...rental, status: expired ? "CLOSED" : "OPEN" };
    if (pathname.endsWith("/facets")) return route.fulfill({ json: { total: 1, open: Number(!expired), upcoming: 0, endingToday: Number(!expired) } });
    if (pathname.endsWith("/notices")) {
      searches.push(params);
      const matches = (!params.has("status") || params.get("status") === item.status)
        && (!expired || (!params.has("endingToday") && !params.has("activeOnly")));
      return route.fulfill({ json: { content: matches ? [item] : [], totalElements: Number(matches), number: 0, size: 12, totalPages: Number(matches) } });
    }
    if (pathname.endsWith("/531")) return route.fulfill({ json: item });
    if (pathname.endsWith("/changes")) return route.fulfill({ json: [] });
    return route.fulfill({ json: {} });
  });
  await page.goto("/?supplyType=HAPPY_HOUSING");
  const selector = page.getByLabel("목록 접수 상태 필터", { exact: true });
  const card = page.locator("#notice-card-531");
  await expect(selector).toHaveValue("all");
  await expect(card.locator(".notice-status")).toHaveText("오늘 마감");
  expect(searches[0].get("activeOnly")).toBe("true");
  await card.locator(".bookmark").click();
  await card.locator(".detail-link").click();
  await expect(page.locator(".detail-status .state")).toHaveText("오늘 마감");
  expired = true;
  await page.clock.fastForward(65_000);
  await expect(page.locator(".detail-status .state")).toHaveText("접수 마감");
  await page.keyboard.press("Escape");
  await expect(page.getByText("조건에 맞는 공고 0건", { exact: true })).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.locator(".week-stats strong")).toHaveText(["0", "0", "0"]);
  await selector.selectOption("closed");
  await expect(card.locator(".notice-status")).toHaveText("접수 마감");
  expect(searches.some(p => p.get("status") === "CLOSED" && p.get("supplyType") === "HAPPY_HOUSING" && !p.has("activeOnly"))).toBe(true);
  await expect(page).toHaveURL(/status=closed/);
  await page.getByRole("button", { name: /청약 필터 열기/ }).click();
  await expect(page.getByLabel("접수 상태 필터", { exact: true })).toHaveValue("closed");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(selector).toHaveValue("closed");
  await expect(card.locator(".notice-status")).toHaveText("접수 마감");
  await page.getByRole("button", { name: "청약 찾기", exact: true }).click();
  await expect(selector).toHaveValue("closed");
  await page.getByRole("button", { name: "상태: 접수마감 조건 해제" }).click();
  await expect(selector).toHaveValue("all");
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "관심청약 1개", exact: true }).click();
  await expect(card.locator(".notice-status")).toHaveText("접수 마감");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
