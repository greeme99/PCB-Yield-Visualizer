import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { calculateYield, DEFAULT_CONFIG } from '../src/features/yield-calc/calculate';
import { allScenarios } from '../src/guides/playbooks';

/**
 * 기능 보완 시나리오 (F-01 ~ F-12)와 기존 기능 빈칸 시나리오 (C-01 ~ C-09)
 * F: 기능정의서 v1.1 중 이번에 채운 기능(F-21 비대칭 여백, F-26 수동 미리보기, F-29 조건 비교, F-19·20 제품별 비교, F-30 CSV·인쇄, F-31 링크·설정 파일)
 * C: 이미 있던 기능 중 자동 시나리오가 없던 것(직접 입력 원판, 휠·키보드 확대, 드래그 이동, 도움말 Esc, 탭 키보드, 플레이북 데모 전체, 모바일)
 */

const field = (page: Page, label: RegExp) => page.locator('.field').filter({ has: page.locator('label', { hasText: label }) });
const input = (page: Page, label: RegExp) => field(page, label).locator('input');
const result = (page: Page, label: string) =>
  page.locator('.result-card').filter({ has: page.locator('.result-label', { hasText: label }) }).locator('.result-value');
const badge = (page: Page) => page.locator('.status-badge');
const openTab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
const compareRow = (page: Page, label: string) => page.locator('.compare-table tbody tr').filter({ has: page.locator('th', { hasText: label }) }).first();

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PCB Panel Yield Visualizer' })).toBeVisible();
});

test.describe('기능 보완 (F)', () => {
  test('F-01 상·하·좌·우 여백을 따로 넣으면 그 변만 줄어든다 @smoke', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByLabel('상·하·좌·우 여백 따로 입력').check();
    // 켜는 순간 네 변은 지금 외곽 로스(5 mm)로 채워져 결과가 그대로
    await expect(input(page, /^위 여백/)).toHaveValue('5');
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
    await expect(page.locator('.field', { hasText: '변별 여백 사용 중' })).toBeVisible();
    await input(page, /^왼쪽 여백/).fill('30');
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
    await expect(result(page, '배열')).toHaveText('3 x 4');
    await expect(result(page, '남은 가로/세로')).toHaveText('226 mm / 4 mm');
    await page.getByLabel('상·하·좌·우 여백 따로 입력').uncheck();
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
  });

  test('F-02 음수 여백은 그 칸 아래 오류로 막는다', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByLabel('상·하·좌·우 여백 따로 입력').check();
    await input(page, /^위 여백/).fill('-1');
    await expect(field(page, /^위 여백/).locator('.message')).toContainText('위 여백은 0 이상');
    await expect(badge(page)).toHaveText('배치 불가');
  });

  test('F-03 비대칭 여백은 새로고침 후에도 유지된다', async ({ page }) => {
    await page.getByText('고급 공정 옵션').click();
    await page.getByLabel('상·하·좌·우 여백 따로 입력').check();
    await input(page, /^왼쪽 여백/).fill('30');
    await page.reload();
    await expect(page.getByLabel('상·하·좌·우 여백 따로 입력')).toBeChecked();
    await expect(result(page, '총 수량')).toHaveText('12 PCS');
  });

  test('F-04 조건 A를 고정하고 값을 바꾸면 차이가 나란히 보인다', async ({ page }) => {
    await openTab(page, '비교');
    await page.getByRole('button', { name: '현재 조건을 A로 고정' }).click();
    await input(page, /^제품 W/).fill('196');
    await expect(compareRow(page, '총 수량')).toContainText('16 PCS');
    await expect(compareRow(page, '총 수량')).toContainText('20 PCS');
    await expect(compareRow(page, '총 수량').locator('td').nth(2)).toHaveText('+4');
    // 245×245×16 과 196×245×20 은 면적 합이 같아 수율 차이가 없음
    await expect(compareRow(page, '단순 수율').locator('td').nth(2)).toHaveText('0.0%p');
    await page.getByRole('button', { name: 'A 조건 적용' }).click();
    await expect(input(page, /^제품 W/)).toHaveValue('245');
    await page.getByRole('button', { name: '비교 해제' }).click();
    await expect(page.getByRole('button', { name: '현재 조건을 A로 고정' })).toBeVisible();
  });

  test('F-05 제품별 비교: 등록·최대 표시·적용·삭제', async ({ page }) => {
    await openTab(page, '비교');
    await page.getByLabel('제품명').fill('보드A');
    await page.getByLabel('비교 W (mm)').fill('300');
    await page.getByLabel('비교 H (mm)').fill('150');
    await page.getByRole('button', { name: '제품 추가', exact: true }).click();
    await page.getByRole('button', { name: '현재 제품 추가' }).click();
    const rows = page.locator('.product-table tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('18 PCS');
    await expect(rows.nth(0)).toHaveClass(/best/);
    await expect(rows.nth(1)).toContainText('16 PCS');
    await page.getByRole('button', { name: '보드A 적용' }).click();
    await expect(input(page, /^제품 W/)).toHaveValue('300');
    await expect(result(page, '총 수량')).toHaveText('18 PCS');
    await page.getByRole('button', { name: '보드A 삭제' }).click();
    await expect(rows).toHaveCount(1);
  });

  test('F-06 제품 등록은 이름과 10mm 이상 크기가 있어야 한다', async ({ page }) => {
    await openTab(page, '비교');
    await page.getByLabel('비교 W (mm)').fill('300');
    await page.getByLabel('비교 H (mm)').fill('150');
    await page.getByRole('button', { name: '제품 추가', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('제품명을 입력하세요.');
    await page.getByLabel('제품명').fill('작은 보드');
    await page.getByLabel('비교 H (mm)').fill('5');
    await page.getByRole('button', { name: '제품 추가', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('10mm 이상');
    await expect(page.locator('.product-table')).toHaveCount(0);
  });

  test('F-07 CSV 저장 파일에 입력·결과·가이드가 들어 있다', async ({ page }) => {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV 저장' }).click()]);
    expect(download.suggestedFilename()).toBe('PCB_Yield_Result.csv');
    const text = await readFile((await download.path())!, 'utf-8');
    expect(text).toContain('결과,총 수량 (PCS),16');
    expect(text).toContain('결과,단순 수율 (%),96.0');
    expect(text).toContain('가이드,가로 1줄 추가 제품 W (mm),196');
  });

  test('F-08 설정 파일로 저장했다가 다시 열면 같은 조건으로 돌아온다', async ({ page }) => {
    await input(page, /^제품 GAP/).fill('3');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '설정 파일 저장' }).click()]);
    expect(download.suggestedFilename()).toBe('PCB_Yield_Setup.json');
    const path = (await download.path())!;
    await input(page, /^제품 GAP/).fill('2');
    await input(page, /^제품 W/).fill('100');
    // 제품 W 칸에 포커스가 남은 채로 파일을 열어도 새 값이 보여야 함(X-04)
    await expect(input(page, /^제품 W/)).toBeFocused();
    await page.getByLabel('설정 파일 선택').setInputFiles(path);
    await expect(input(page, /^제품 GAP/)).toHaveValue('3');
    await expect(input(page, /^제품 W/)).toHaveValue('245');
    await expect(page.getByRole('status').filter({ hasText: '설정 파일을 불러왔어요' })).toBeVisible();
  });

  test('F-09 다른 파일을 열면 이유를 알려 주고 조건은 그대로', async ({ page }) => {
    await page.getByLabel('설정 파일 선택').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') });
    await expect(page.getByRole('alert')).toContainText('설정 파일이 아닙니다');
    await expect(result(page, '총 수량')).toHaveText('16 PCS');
  });

  test('F-10 링크 복사 후 그 링크로 열면 같은 조건, 주소에서 조건은 지워진다', async ({ page }) => {
    await input(page, /^제품 W/).fill('196');
    await page.getByRole('button', { name: '링크 복사' }).click();
    const link = await page.getByLabel('공유 링크').inputValue();
    expect(link).toContain('w=196');
    await page.evaluate(() => localStorage.clear());
    await page.goto(link);
    await expect(result(page, '총 수량')).toHaveText('20 PCS');
    await expect(input(page, /^제품 W/)).toHaveValue('196');
    expect(new URL(page.url()).search).toBe('');
  });

  test('F-11 리포트 인쇄: 인쇄 창을 열고, 인쇄 화면에는 조작 버튼이 없다', async ({ page }) => {
    await page.evaluate(() => {
      (window as unknown as { printed: number }).printed = 0;
      window.print = () => { (window as unknown as { printed: number }).printed += 1; };
    });
    await page.getByRole('button', { name: '리포트 인쇄' }).click();
    expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.export-panel')).toBeHidden();
    await expect(page.locator('.canvas-toolbar')).toBeHidden();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('.result-card').first()).toBeVisible();
  });

  test('F-12 수동 모드 미리보기: 놓을 수 있는 곳과 없는 곳을 알려 준다', async ({ page }) => {
    await page.getByRole('button', { name: '수동 고정' }).click();
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(box.x + 130, box.y + 130);
    await expect(page.locator('.statusbar')).toContainText('배치 가능 · 여유 오른쪽');
    await page.mouse.move(box.x + box.width - 110, box.y + 130);
    await expect(page.locator('.statusbar')).toContainText('배치 불가 · 유효영역 밖');
  });
});

for (const [theme, label] of [['light', 'Light'], ['dark', 'Dark'], ['blueGray', 'Blue-Gray']] as const) {
  test(`F-13 ${theme}: 비교 탭·네 변 여백·공유 링크 칸 접근성 위반 0건`, async ({ page }) => {
    if (theme !== 'light') await page.getByRole('button', { name: label, exact: true }).click();
    await page.getByText('고급 공정 옵션').click();
    await page.getByLabel('상·하·좌·우 여백 따로 입력').check();
    await page.getByRole('button', { name: '링크 복사' }).click();
    await openTab(page, '비교');
    await page.getByRole('button', { name: '현재 조건을 A로 고정' }).click();
    await page.getByRole('button', { name: '현재 제품 추가' }).click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}곳 (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
    expect(summary, summary.join('\n')).toEqual([]);
  });
}

test.describe('기존 기능 빈칸 (C)', () => {
  test('C-01 원판 직접 입력 600 x 500', async ({ page }) => {
    await page.getByLabel('원판 규격').selectOption('custom');
    await input(page, /^원판 W/).fill('600');
    await input(page, /^원판 H/).fill('500');
    await expect(result(page, '총 수량')).toHaveText('2 PCS');
    await expect(result(page, '배열')).toHaveText('2 x 1');
    await expect(page.getByRole('button', { name: /원판 600 mm x 500 mm/ })).toBeVisible();
  });

  test('C-02 캔버스 위에서 마우스 휠로 확대·축소', async ({ page }) => {
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -100);
    await expect(page.getByText('배율 110%')).toBeVisible();
    await page.mouse.wheel(0, 100);
    await expect(page.getByText('배율 100%')).toBeVisible();
  });

  test('C-03 캔버스 키보드: + 확대, - 축소, 0 복귀', async ({ page }) => {
    const region = page.getByRole('region', { name: '패널 배치 캔버스' });
    await region.focus();
    await page.keyboard.press('+');
    await page.keyboard.press('+');
    await expect(page.getByText('배율 120%')).toBeVisible();
    await page.keyboard.press('-');
    await expect(page.getByText('배율 110%')).toBeVisible();
    await page.keyboard.press('0');
    await expect(page.getByText('배율 100%')).toBeVisible();
  });

  test('C-04 확대한 캔버스를 끌어서 이동', async ({ page }) => {
    const region = page.getByRole('region', { name: '패널 배치 캔버스' });
    await page.getByRole('slider').fill('250');
    await expect(page.getByText('배율 250%')).toBeVisible();
    const before = await region.evaluate((el) => el.scrollLeft);
    const box = (await region.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 150, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
  });

  test('C-05 도움말은 Esc로 닫힌다', async ({ page }) => {
    await page.getByRole('button', { name: '도움말' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('C-06 판정 패널 탭은 ←/→ 키로 옮겨 간다', async ({ page }) => {
    await page.getByRole('tab', { name: '최적화 가이드' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: '이력·프리셋' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: '이력·프리셋' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: '용어·계산식' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: '최적화 가이드' })).toHaveAttribute('aria-selected', 'true');
  });

  test('C-07 예전에 저장한 프리셋(여백 항목 없음)도 그대로 적용된다', async ({ page }) => {
    await page.evaluate((cfg) => {
      const { marginMode, marginTop, marginBottom, marginLeft, marginRight, ...old } = cfg;
      void marginMode; void marginTop; void marginBottom; void marginLeft; void marginRight;
      localStorage.setItem('pcb-yield:presets', JSON.stringify([{ id: 'p1', name: '예전 프리셋', config: { ...old, partW: 196 } }]));
    }, DEFAULT_CONFIG);
    await page.reload();
    await openTab(page, '이력·프리셋');
    await page.getByRole('button', { name: /예전 프리셋/ }).click();
    await expect(result(page, '총 수량')).toHaveText('20 PCS');
    await expect(badge(page)).toHaveText('정상 계산');
  });

  for (const s of allScenarios()) {
    test(`C-08 플레이북 ${s.id} 데모 열기 결과가 엔진 계산과 같다`, async ({ page }) => {
      const expected = calculateYield({ ...DEFAULT_CONFIG, ...s.demo.config }, s.demo.placementMode ?? 'auto');
      await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('button', { name: '플레이북', exact: true }).click();
      await page.locator(`article#${s.id}`).getByRole('button', { name: '데모 열기' }).click();
      await expect(badge(page)).toHaveText(expected.status === 'impossible' ? '배치 불가' : '정상 계산');
      await expect(result(page, '배열')).toHaveText(expected.layoutLabel);
      await expect(result(page, '총 수량')).toHaveText(`${expected.fit.count} PCS`);
    });
  }

  test('C-09 모바일(390px): 한 열로 쌓이고 메뉴·비교·내보내기를 쓸 수 있다', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const input = page.getByRole('complementary', { name: '입력' });
    const panel = page.getByRole('complementary', { name: '판정 패널' });
    const a = (await input.boundingBox())!;
    const b = (await panel.boundingBox())!;
    expect(b.y).toBeGreaterThan(a.y + a.height - 1);
    expect(a.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await openTab(page, '비교');
    await page.getByRole('button', { name: '현재 조건을 A로 고정' }).click();
    await expect(page.locator('.compare-table')).toBeVisible();
    await expect(page.getByRole('button', { name: 'CSV 저장' })).toBeVisible();
    await page.getByRole('navigation', { name: '주 메뉴' }).getByRole('button', { name: '사용설명서', exact: true }).click();
    await expect(page.getByRole('heading', { name: '사용설명서', level: 2 })).toBeVisible();
  });
});
