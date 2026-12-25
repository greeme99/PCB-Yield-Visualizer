import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/**
 * 혼합 배치 · 원판 안쪽 금지구역 · 자유 배치(배치안 저장) · 엑셀 저장 (H-01 ~ H-12)
 */

const field = (page: Page, label: RegExp) => page.locator('.field').filter({ has: page.locator('label', { hasText: label }) });
const input = (page: Page, label: RegExp) => field(page, label).locator('input');
const result = (page: Page, label: string) =>
  page.locator('.result-card').filter({ has: page.locator('.result-label', { hasText: label }) }).locator('.result-value');
const badge = (page: Page) => page.locator('.status-badge');
const mixRow = (page: Page, name: string) => page.locator('.mix-result tbody tr').filter({ has: page.locator('th', { hasText: name }) });

/** 원판 mm 좌표를 화면 좌표로(캔버스 둘레 여유 100px, 100% 배율) */
async function panelToScreen(page: Page, x: number, y: number, panelW = 1000) {
  const box = (await page.locator('canvas').boundingBox())!;
  const scale = (box.width - 200) / panelW;
  return { x: box.x + 100 + x * scale, y: box.y + 100 + y * scale };
}

async function addMix(page: Page, name: string, w: string, h: string, qty: string) {
  await page.getByLabel('혼합 제품명').fill(name);
  await page.getByLabel('혼합 W (mm)').fill(w);
  await page.getByLabel('혼합 H (mm)').fill(h);
  await page.getByLabel('목표 수량', { exact: true }).fill(qty);
  await page.getByRole('button', { name: '혼합 제품 추가' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PCB Panel Yield Visualizer' })).toBeVisible();
});

test.describe('원판 안쪽 금지구역', () => {
  test('H-01 한가운데 30×30 구역은 네 칸을 빼고, 레일 쪽으로 옮기면 두 칸만 빠진다 @smoke', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByRole('button', { name: '금지구역 추가' }).click();
    await expect(input(page, /^구역1 X/)).toHaveValue('485');
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
    await expect(page.getByText('금지구역 때문에 4칸 제외')).toBeVisible();
    await input(page, /^구역1 X/).fill('40');
    await input(page, /^구역1 Y/).fill('480');
    await input(page, /^구역1 가로/).fill('40');
    await input(page, /^구역1 세로/).fill('40');
    await expect(result(page, '총 수량')).toHaveText('14 PCS');
    await page.getByRole('button', { name: '구역 1 삭제' }).click();
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
  });

  test('H-02 원판 밖으로 나가는 구역은 오류로 막는다', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByRole('button', { name: '금지구역 추가' }).click();
    await input(page, /^구역1 X/).fill('990');
    await expect(page.getByText('금지구역 1이 원판 밖으로 나갑니다.')).toBeVisible();
    await expect(badge(page)).toHaveText('배치 불가');
  });
});

test.describe('자유 배치', () => {
  test('H-03 200×250: 격자 12 PCS → 최대 채우기 15 PCS', async ({ page }) => {
    await input(page, /^제품 W/).fill('200');
    await input(page, /^제품 H/).fill('250');
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await expect(badge(page)).toHaveText('배치 불가');
    await page.getByRole('button', { name: '최대 채우기' }).click();
    await expect(result(page, '총 수량')).toHaveText('15 PCS');
    await expect(result(page, '배열')).toHaveText('자유 15장');
    await expect(result(page, '단순 수율')).toHaveText('75.0%');
    await expect(badge(page)).toHaveText('정상 계산');
  });

  test('H-04 캔버스를 누르면 지우고, 빈 곳을 누르면 다시 놓는다', async ({ page }) => {
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '격자 배치 가져오기' }).click();
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
    // 첫 번째 제품(왼쪽 위, 5~250 mm) 한가운데를 누르면 지워짐
    const center = await panelToScreen(page, 127, 127);
    await page.mouse.click(center.x, center.y);
    await expect(result(page, '총 수량')).toHaveText('15 PCS');
    // 같은 자리 왼쪽 위 근처를 누르면 가장자리에 붙어 다시 놓임
    const corner = await panelToScreen(page, 12, 12);
    await page.mouse.move(corner.x, corner.y);
    await expect(page.locator('.statusbar')).toContainText('누르면 여기에 놓기');
    await page.mouse.click(corner.x, corner.y);
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
    await expect(badge(page)).toHaveText('정상 계산');
  });

  test('H-05 금지구역 위나 겹치는 자리는 놓지 않는다', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByRole('button', { name: '금지구역 추가' }).click();
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '격자 배치 가져오기' }).click();
    // 금지구역에 걸린 4칸이 빠진 격자 12장. 구역 한가운데는 제품 위가 아니고, 어디에 붙여도 구역과 겹침
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
    const zone = await panelToScreen(page, 500, 500);
    await page.mouse.move(zone.x, zone.y);
    await expect(page.locator('.statusbar')).toContainText('여기에는 놓을 수 없음');
    await page.mouse.click(zone.x, zone.y);
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
  });

  test('H-14 마우스를 올려 상태줄 안내가 바뀌어도 캔버스 크기가 그대로다(X-05)', async ({ page }) => {
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '격자 배치 가져오기' }).click();
    const before = (await page.locator('canvas').boundingBox())!;
    const point = await panelToScreen(page, 127, 127);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('.statusbar')).toContainText('누르면 이 제품 지우기');
    const after = (await page.locator('canvas').boundingBox())!;
    expect(Math.round(after.width)).toBe(Math.round(before.width));
    expect(Math.round(after.height)).toBe(Math.round(before.height));
  });

  test('H-06 배치안 저장 → 초기화 → 이력·프리셋에서 다시 열기', async ({ page }) => {
    await input(page, /^제품 W/).fill('200');
    await input(page, /^제품 H/).fill('250');
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '최대 채우기' }).click();
    page.once('dialog', (dialog) => dialog.accept('A사 15장안'));
    await page.getByRole('button', { name: '배치안 저장' }).click();
    await expect(page.getByRole('tab', { name: '이력·프리셋' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: '초기화' }).click();
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
    await page.getByRole('button', { name: /A사 15장안/ }).click();
    await expect(result(page, '배열')).toHaveText('자유 15장');
    await expect(page.getByRole('button', { name: '자유 배치', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('H-07 제품을 키워 겹치게 되면 빨간 표시와 배치 불가', async ({ page }) => {
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '격자 배치 가져오기' }).click();
    await input(page, /^제품 W/).fill('300');
    await expect(badge(page)).toHaveText('배치 불가');
    await expect(page.getByText(/장이 겹치거나 영역·금지구역에 걸려 있어요/)).toBeVisible();
  });
});

test.describe('혼합 배치', () => {
  test('H-08 메인 12장 + 서브 최대 → 12 / 22, 모두 34 PCS @smoke', async ({ page }) => {
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '메인', '245', '245', '12');
    await addMix(page, '서브', '120', '80', '0');
    await expect(mixRow(page, '메인')).toContainText('12 PCS');
    await expect(mixRow(page, '서브')).toContainText('22 PCS');
    await expect(result(page, '총 수량')).toHaveText('34 PCS');
    await expect(result(page, '단순 수율')).toHaveText('93.2%');
    await expect(result(page, '배열')).toHaveText('혼합 2종');
    await expect(badge(page)).toHaveText('정상 계산');
  });

  test('H-09 목표를 못 채우면 주의 필요와 부족 수량, 순서를 바꾸면 다시 계산', async ({ page }) => {
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '메인', '245', '245', '12');
    await addMix(page, '서브', '120', '80', '30');
    await expect(badge(page)).toHaveText('주의 필요');
    await expect(mixRow(page, '서브')).toContainText('부족');
    await page.getByRole('button', { name: '서브 위로' }).click();
    await expect(mixRow(page, '서브').locator('td').nth(1)).toHaveText('30 PCS');
    await expect(mixRow(page, '메인').locator('td').nth(1)).toHaveText('8 PCS (4 부족)');
  });

  test('H-10 잘못된 혼합 제품은 등록하지 않는다', async ({ page }) => {
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '작은판', '5', '80', '0');
    await expect(page.getByRole('alert')).toContainText('10mm 이상');
    await expect(page.locator('.mix-row')).toHaveCount(0);
  });
});

test.describe('엑셀 저장 · 공유', () => {
  test('H-11 엑셀 저장 파일은 xlsx(ZIP)이고 결과·배치 시트가 있다', async ({ page }) => {
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '메인', '245', '245', '12');
    await addMix(page, '서브', '120', '80', '0');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '엑셀 저장' }).click()]);
    expect(download.suggestedFilename()).toBe('PCB_Yield_Result.xlsx');
    const bytes = await readFile((await download.path())!);
    expect(bytes.subarray(0, 2).toString()).toBe('PK');
    const text = bytes.toString('utf-8');
    expect(text).toContain('xl/worksheets/sheet2.xml');
    expect(text).toContain('name="결과"');
    expect(text).toContain('name="배치"');
    expect(text).toContain('<v>34</v>');
  });

  test('H-12 금지구역·혼합 제품이 링크로 전달된다', async ({ page }) => {
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '메인', '245', '245', '12');
    await addMix(page, '서브', '120', '80', '0');
    await page.getByText('고급 공정 옵션').click();
    await page.getByRole('button', { name: '금지구역 추가' }).click();
    await page.getByRole('button', { name: '링크 복사' }).click();
    const link = await page.getByLabel('공유 링크').inputValue();
    expect(link).toContain('mode=mix');
    expect(link).toContain('ko=485');
    await page.evaluate(() => localStorage.clear());
    await page.goto(link);
    await expect(page.getByRole('button', { name: '혼합 배치', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.mix-row')).toHaveCount(2);
    await expect(input(page, /^구역1 X/)).toHaveValue('485');
  });
});

for (const [theme, label] of [['light', 'Light'], ['dark', 'Dark'], ['blueGray', 'Blue-Gray']] as const) {
  test(`H-13 ${theme}: 금지구역·자유 배치·혼합 배치 화면 접근성 위반 0건`, async ({ page }) => {
    if (theme !== 'light') await page.getByRole('button', { name: label, exact: true }).click();
    await page.getByText('고급 공정 옵션').click();
    await page.getByRole('button', { name: '금지구역 추가' }).click();
    await page.getByRole('button', { name: '자유 배치', exact: true }).click();
    await page.getByRole('button', { name: '격자 배치 가져오기' }).click();
    let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    let summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}곳 (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
    expect(summary, summary.join('\n')).toEqual([]);
    await page.getByRole('button', { name: '혼합 배치', exact: true }).click();
    await addMix(page, '메인', '245', '245', '12');
    await addMix(page, '서브', '120', '80', '30');
    results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}곳 (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
    expect(summary, summary.join('\n')).toEqual([]);
  });
}
