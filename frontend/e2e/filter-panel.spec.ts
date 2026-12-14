import { expect, test, type Page } from '@playwright/test';

const notice = {
  id: 971, title: 'A안 테스트 행복주택 모집', sourceSystem: 'MYHOME_PUBLIC_RENTAL',
  housingCategory: 'PUBLIC_RENTAL', rentType: '행복주택', status: 'OPEN', regionCode: '서울',
  address: '서울특별시 강남구', businessEntityName: '테스트 기관', minPrice: 30000000,
  maxPrice: 50000000, applyStartDate: '2026-12-01', applyEndDate: '2026-12-31',
  syncedAt: '2026-12-10T00:00:00Z',
};

async function setup(page: Page, path = '/') {
  const searches: URL[] = [], writes: string[] = [], errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-10T03:00:00Z'));
  await page.route('**/api/v1/**', route => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') writes.push(`${route.request().method()} ${url.pathname}`);
    if (url.pathname === '/api/v1/notices') {
      searches.push(url);
      const status = url.searchParams.get('status') ?? 'OPEN';
      const title = `${notice.title} · ${url.searchParams.get('endingToday') === 'true' ? '오늘 마감' : status}`;
      return route.fulfill({ json: { content: [{ ...notice, status, title }], number: 0, size: 24, totalElements: 1, totalPages: 1 } });
    }
    if (url.pathname.endsWith('/facets')) return route.fulfill({ json: { total: 1, open: 1, upcoming: 1, endingToday: 1 } });
    if (url.pathname.endsWith('/freshness')) return route.fulfill({ json: {} });
    return route.fulfill({ status: 401, json: {} });
  });
  await page.goto(path);
  await expect(page.locator('#notice-card-971')).toBeVisible();
  return { searches, writes, errors };
}

test('A안 PC: 상단 필터에서 공급·금액·접수 상태를 바꾸고 상세 조건과 공유한다', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'iphone-webkit', 'PC 배치는 데스크톱 프로젝트에서 검증');
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { searches, writes, errors } = await setup(page);
  const panel = page.locator('.explore-filters');
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox(), listBox = await page.locator('.list-panel').boundingBox();
  const searchBox = await page.getByRole('search').boundingBox();
  expect(searchBox!.y + searchBox!.height).toBeLessThan(panelBox!.y);
  expect(panelBox!.y + panelBox!.height).toBeLessThan(listBox!.y);
  expect(panelBox!.width).toBe(listBox!.width);
  await expect(panel.getByRole('combobox')).toHaveCount(4);
  const fieldTops = await panel.getByRole('combobox').evaluateAll(fields => fields.map(field => field.getBoundingClientRect().top));
  expect(new Set(fieldTops).size).toBe(1);
  await expect(page.getByRole('button', { name: /청약 필터 열기/ })).toHaveCount(1);
  await page.getByLabel('목록 공급 방식 필터', { exact: true }).selectOption('HAPPY_HOUSING');
  await page.getByLabel('목록 금액 상한 필터', { exact: true }).selectOption('50000');
  await page.getByLabel('목록 접수 상태 필터', { exact: true }).selectOption('upcoming');
  await expect.poll(() => searches.at(-1)?.searchParams.get('supplyType')).toBe('HAPPY_HOUSING');
  await expect.poll(() => searches.at(-1)?.searchParams.get('maxPrice')).toBe('500000000');
  // Status prefetches can finish after the selected query; verify the matching
  // request and the rendered response instead of assuming request order.
  await expect.poll(() => searches.some(url => url.searchParams.get('status') === 'UPCOMING'
    && url.searchParams.get('supplyType') === 'HAPPY_HOUSING'
    && url.searchParams.get('maxPrice') === '500000000')).toBe(true);
  await expect(page.locator('#notice-card-971 h3')).toHaveText(`${notice.title} · UPCOMING`);
  await expect.poll(() => new URL(page.url()).searchParams.get('status')).toBe('upcoming');
  await expect.poll(() => new URL(page.url()).searchParams.get('maxPriceManwon')).toBe('50000');
  await expect(panel.getByLabel('목록 접수 상태 필터')).toHaveValue('upcoming');
  await page.getByRole('button', { name: /청약 필터 열기/ }).click();
  const dialog = page.getByRole('dialog', { name: '청약 조건 선택', exact: true });
  await expect(dialog.getByLabel('공급 방식 필터', { exact: true })).toHaveValue('HAPPY_HOUSING');
  await expect(dialog.getByLabel('접수 상태 필터', { exact: true })).toHaveValue('upcoming');
  await expect(dialog.getByLabel('예산 최대 (만원)', { exact: true })).toHaveValue('50000');
  await dialog.getByLabel('접수 상태 필터', { exact: true }).selectOption('today');
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('목록 접수 상태 필터', { exact: true })).toHaveValue('today');
  await expect.poll(() => searches.some(url => url.searchParams.get('endingToday') === 'true'
    && url.searchParams.get('supplyType') === 'HAPPY_HOUSING'
    && url.searchParams.get('maxPrice') === '500000000')).toBe(true);
  await expect(page.locator('#notice-card-971 h3')).toHaveText(`${notice.title} · 오늘 마감`);
  await expect(panel.getByRole('button', { name: '상태: 오늘 마감 조건 해제' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]); expect(writes).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('filter-a-desktop.png'), fullPage: false });
});

test('A안 PC: 직접 입력한 예산을 보존하고 상한 선택·초기화의 범위를 명확히 적용한다', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'iphone-webkit', 'PC 필터는 데스크톱 프로젝트에서 검증');
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { searches } = await setup(page, '/?q=청년&region=서울&status=open&minPriceManwon=1000&maxPriceManwon=4200&maxArea=60&sort=DEADLINE');
  const maximum = page.getByLabel('목록 금액 상한 필터', { exact: true });
  await expect(maximum).toHaveValue('custom');
  await page.getByRole('button', { name: /청약 필터 열기/ }).click();
  const dialog = page.getByRole('dialog', { name: '청약 조건 선택', exact: true });
  await expect(dialog.getByLabel('예산 최소 (만원)', { exact: true })).toHaveValue('1000');
  await expect(dialog.getByLabel('예산 최대 (만원)', { exact: true })).toHaveValue('4200');
  await page.keyboard.press('Escape');
  await maximum.selectOption('30000');
  await expect.poll(() => searches.at(-1)?.searchParams.get('maxPrice')).toBe('300000000');
  await expect.poll(() => new URL(page.url()).searchParams.has('minPriceManwon')).toBe(false);
  await page.getByRole('button', { name: '목록 필터 초기화', exact: true }).click();
  await expect(maximum).toHaveValue('');
  await expect(page.getByLabel('목록 지역 필터', { exact: true })).toHaveValue('전체');
  await expect(page.getByLabel('목록 접수 상태 필터', { exact: true })).toHaveValue('all');
  await expect.poll(() => new URL(page.url()).searchParams.has('maxArea')).toBe(false);
  const params = new URL(page.url()).searchParams;
  expect(params.has('status')).toBe(false); expect(params.has('maxPriceManwon')).toBe(false);
  expect(params.get('q')).toBe('청년'); expect(params.get('sort')).toBe('DEADLINE');
});

for (const width of process.env.IPHONE_TEST ? [320, 390] : [320, 390, 768]) {
  test(`A안 ${width}px: 하단 조건 창의 고정 제목·결과 버튼과 선택 유지·초점 복원`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    const { searches, errors, writes } = await setup(page);
    const opener = page.getByRole('button', { name: /청약 필터 열기/ });
    await expect(opener).toHaveCount(1);
    const fields = page.locator('.explore-filters').getByRole('combobox');
    await expect(fields).toHaveCount(4);
    const tops = await fields.evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(width <= 760 ? 2 : 1);
    await expect(page.getByLabel('목록 지역 필터', { exact: true })).toBeVisible();
    await opener.click();
    const dialog = page.getByRole('dialog', { name: '청약 조건 선택', exact: true });
    const title = dialog.getByRole('heading', { name: '청약 조건 선택', exact: true });
    const view = dialog.getByRole('button', { name: /공고 .*건 보기/ });
    await expect(title).toBeInViewport(); await expect(view).toBeInViewport();
    await expect.poll(() => dialog.evaluate(el => Math.abs(el.getBoundingClientRect().bottom - innerHeight))).toBeLessThanOrEqual(2);
    await dialog.getByLabel('지역 필터', { exact: true }).selectOption('서울');
    await dialog.getByLabel('공급 방식 필터', { exact: true }).selectOption('HAPPY_HOUSING');
    await dialog.getByLabel('접수 상태 필터', { exact: true }).selectOption('open');
    const maximum = dialog.getByLabel('면적 최대 (㎡)', { exact: true });
    await maximum.fill('60'); await maximum.press('Enter');
    await expect.poll(() => searches.at(-1)?.searchParams.get('maxArea')).toBe('60');
    // Filling/focusing an input does not guarantee scrolling in every browser.
    // Exercise the actual scroll container before checking its fixed siblings.
    const scrollBody = dialog.locator('.filter-modal-scroll');
    await expect.poll(() => scrollBody.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    await scrollBody.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await expect.poll(() => scrollBody.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await expect(title).toBeInViewport({ ratio: 1 }); await expect(view).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0); await expect(opener).toBeFocused();
    await opener.click();
    await expect(dialog.getByLabel('지역 필터', { exact: true })).toHaveValue('서울');
    await expect(dialog.getByLabel('공급 방식 필터', { exact: true })).toHaveValue('HAPPY_HOUSING');
    await expect(dialog.getByLabel('접수 상태 필터', { exact: true })).toHaveValue('open');
    await expect(maximum).toHaveValue('60');
    const close = dialog.getByRole('button', { name: '닫기', exact: true });
    await close.focus(); await close.press('Shift+Tab');
    await expect(view).toBeFocused();
    await dialog.getByRole('button', { name: '필터 초기화', exact: true }).click();
    await expect(dialog.getByLabel('지역 필터', { exact: true })).toHaveValue('전체');
    await expect(dialog.getByLabel('공급 방식 필터', { exact: true })).toHaveValue('');
    await expect(dialog.getByLabel('접수 상태 필터', { exact: true })).toHaveValue('all');
    await expect(maximum).toHaveValue('');
    await expect(view).toBeEnabled();
    await view.click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('region', { name: '청약 검색 결과', exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]); expect(writes).toEqual([]);
    await opener.click();
    await page.screenshot({ path: testInfo.outputPath(`filter-a-mobile-${width}.png`), fullPage: false });
  });
}
