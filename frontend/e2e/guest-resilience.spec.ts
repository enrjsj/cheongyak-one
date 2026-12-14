import { expect, test } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:4174" });

test("공개 화면은 회원 API 없이 관심·비교를 복원하고 사전점검 답변을 버린다", async ({ page }) => {
  const unexpected: string[] = [];
  const item = { id: 420, title: "청약한눈 행복주택", housingCategory: "PUBLIC_RENTAL",
    sourceSystem: "MYHOME_PUBLIC_RENTAL", status: "OPEN", regionCode: "서울", syncedAt: "2026-12-11T00:00:00Z" };
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (!path.startsWith("/api/v1/notices") || route.request().method() !== "GET") {
      unexpected.push(path);
      return route.fulfill({ status: 403 });
    }
    if (path.endsWith("/facets")) return route.fulfill({ json: { total: 1, open: 1, upcoming: 0, endingToday: 0 } });
    if (path.endsWith("/notices")) return route.fulfill({ json: { content: [item], number: 0, size: 24, totalElements: 1, totalPages: 1 } });
    if (path.endsWith("/420")) return route.fulfill({ json: item });
    return route.fulfill({ json: path.endsWith("/changes") ? [] : {} });
  });
  await page.goto("/?verifyEmail=old&resetPassword=old&kakaoSelf=connected&region=서울");
  const card = page.locator("#notice-card-420");
  await expect(card).toBeVisible();
  await expect(page).not.toHaveURL(/verifyEmail|resetPassword|kakaoSelf/);
  await expect(page.getByLabel("목록 지역 필터")).toHaveValue("서울");
  await expect(page.getByText(/로그인|회원가입|내 정보/)).toHaveCount(0);
  await page.getByRole("button", { name: /청약 필터 열기/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator(".search-preference-box")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await card.getByRole("button", { name: /관심청약 저장/ }).click();
  await card.getByRole("button", { name: "비교 담기" }).click();
  await expect(card.getByRole("button", { name: "비교 해제" })).toBeVisible();
  await page.goto("/");
  await expect(card.getByRole("button", { name: /관심청약 해제/ })).toBeVisible();
  await expect(card.getByRole("button", { name: "비교 해제" })).toBeVisible();
  await card.getByRole("button", { name: "비교 해제" }).click();
  await page.getByRole("button", { name: "관심청약 1개", exact: true }).click();
  await expect(page.getByText(/이 브라우저에만 저장/)).toBeVisible();
  await expect(page.getByLabel("관심청약 정렬")).toHaveCount(0);
  await page.getByRole("button", { name: "공고 탐색으로 돌아가기" }).click();
  const start = page.getByRole("button", { name: "확인사항 정리하기" });
  await start.click();
  const check = page.getByRole("dialog", { name: "청약 조건 사전점검" });
  for (let i = 0; i < 4; i++) await check.getByRole("button", { name: "잘 모르겠어요" }).click();
  await expect(check.getByText("내 답변")).toBeVisible();
  await expect(check.getByRole("button", { name: /저장/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await start.click();
  await expect(check.getByText("현재 무주택 세대인가요?")).toBeVisible();
  await expect(check.locator('[aria-pressed="true"]')).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("운영 화면은 일반 계정에 관리 메뉴를 열지 않는다", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path.endsWith("/members/me")) return route.fulfill({ status: 401 });
    if (path.endsWith("/login")) return route.fulfill({ json: { id: 3, role: "USER" } });
    return route.fulfill({ status: 204 });
  });
  await page.goto("/admin");
  await page.getByLabel("이메일").fill("user@example.test");
  await page.getByLabel("비밀번호").fill("test-only");
  await page.getByRole("button", { name: "운영자 로그인" }).click();
  await expect(page.getByRole("alert")).toContainText("운영 권한");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(calls).toContain("/api/v1/auth/logout");
  expect(calls.some(path => path.includes("/admin/"))).toBe(false);
});
