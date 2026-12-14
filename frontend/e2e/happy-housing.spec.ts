import { expect, test, type Page } from '@playwright/test';

const happy = {
  id: 901, title: '서울 청년 입주자 모집', sourceSystem: 'MYHOME_PUBLIC_RENTAL',
  housingCategory: 'PUBLIC_RENTAL', rentType: '행복주택', status: 'OPEN', regionCode: '서울',
  address: '서울특별시 강남구', businessEntityName: '테스트 공급기관', minPrice: 25000000,
  applyStartDate: '2026-12-01', applyEndDate: '2026-12-31', syncedAt: '2026-12-08T00:00:00Z',
};

async function setup(page: Page, apartment = false) {
  const searches: URL[] = [], facets: URL[] = [];
  const notice = apartment ? { ...happy, sourceSystem: 'REB_APT', housingCategory: 'APARTMENT' } : happy;
  await page.clock.setFixedTime(new Date('2026-12-08T03:00:00Z'));
  await page.route('**/api/v1/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/v1/notices') {
      searches.push(url);
      return route.fulfill({ json: { content: [notice], number: 0, size: 24, totalElements: 1, totalPages: 1 } });
    }
    if (url.pathname.endsWith('/facets')) {
      facets.push(url);
      return route.fulfill({ json: { total: 1, open: 1, endingToday: 0, upcoming: 0 } });
    }
    if (url.pathname === '/api/v1/notices/901') return route.fulfill({ json: { ...notice, unitTypes: [{ modelId: '01', housingTypeName: '26A', supplyArea: 26, totalSupplyCount: 10, maxPrice: 25000000 }] } });
    if (url.pathname.endsWith('/changes')) return route.fulfill({ json: [] });
    if (url.pathname.endsWith('/freshness')) return route.fulfill({ json: {} });
    return route.fulfill({ status: 401, json: {} });
  });
  await page.goto('/');
  await expect(page.locator('#notice-card-901')).toBeVisible();
  return { searches, facets };
}

for (const width of process.env.IPHONE_TEST ? [390] : [390, 1440]) {
  test(`행복주택 ${width}px: 공급 필터·URL 복원·금액 안내·관심 저장`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const { searches, facets } = await setup(page);
    if (width > 1000) {
      await page.getByLabel('목록 공급 방식 필터').selectOption('HAPPY_HOUSING');
    } else {
      await page.getByRole('button', { name: /청약 필터 열기/ }).click();
      const filter = page.getByRole('dialog', { name: '청약 조건 선택' });
      await filter.getByLabel('공급 방식 필터', { exact: true }).selectOption('HAPPY_HOUSING');
      await expect(filter.getByLabel('공급 방식 필터', { exact: true })).toHaveValue('HAPPY_HOUSING');
      await page.keyboard.press('Escape');
    }
    await expect.poll(() => searches.at(-1)?.searchParams.get('supplyType')).toBe('HAPPY_HOUSING');
    await expect.poll(() => facets.at(-1)?.searchParams.get('supplyType')).toBe('HAPPY_HOUSING');
    await expect.poll(() => new URL(page.url()).searchParams.get('supplyType')).toBe('HAPPY_HOUSING');
    await page.reload();
    await expect(page.getByRole('button', { name: '공급: 행복주택 조건 해제', exact: true })).toBeVisible();
    const card = page.locator('#notice-card-901');
    await expect(card).toContainText('행복주택');
    await expect(card.locator('.notice-price dt')).toHaveText('임대보증금');
    await expect(card.locator('.notice-price dd')).toHaveText('2,500만원부터 월 임대료는 원문 확인');
    await expect(card.locator('.notice-price')).toContainText('월 임대료는 원문 확인');
    await card.locator('.bookmark').click();
    await expect(card.locator('.bookmark')).toHaveAttribute('aria-pressed', 'true');
    await card.getByRole('button', { name: '공고 핵심만 보기', exact: true }).click();
    const detail = page.getByRole('dialog', { name: happy.title });
    await expect(detail).toContainText('행복주택 · 마이홈포털');
    await expect(detail.locator('.detail-grid')).toContainText('월 임대료원문 공고 확인');
    await expect(detail.locator('.cash-plan')).toHaveCount(0);
    expect(await detail.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('아파트 형태의 행복주택도 분양 현금 계산기를 제공하지 않는다', async ({ page }) => {
  await setup(page, true);
  await page.locator('#notice-card-901').getByRole('button', { name: '공고 핵심만 보기', exact: true }).click();
  const detail = page.getByRole('dialog', { name: happy.title });
  await expect(detail).toContainText('행복주택 · 청약홈');
  await expect(detail.getByRole('button', { name: /현금 계산기로 이동/ })).toHaveCount(0);
  await expect(detail.locator('.cash-plan')).toHaveCount(0);
});
