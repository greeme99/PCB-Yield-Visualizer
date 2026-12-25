import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * 플레이북·사용설명서 E2E (G-01 ~ G-07)
 * e2e-playbook 스킬 7단계: 메뉴에서 열리고, 데모 열기가 분석 화면을 데모 조건으로 바꾸는지 확인한다.
 */

const result = (page: Page, label: string) =>
  page.locator('.result-card').filter({ has: page.locator('.result-label', { hasText: label }) }).locator('.result-value');
const nav = (page: Page, name: string) => page.getByRole('navigation', { name: '주 메뉴' }).getByRole('button', { name, exact: true });
const card = (page: Page, id: string) => page.locator(`article#${id}`);

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PCB Panel Yield Visualizer' })).toBeVisible();
});

test('G-01 상단 메뉴로 플레이북을 열면 사례 12건이 보임 @smoke', async ({ page }) => {
  await nav(page, '플레이북').click();
  await expect(page.getByRole('heading', { name: 'PCB 패널 배열·원판 선택 현장 적용' })).toBeVisible();
  await expect(page.locator('article.doc-card')).toHaveCount(12);
  await expect(nav(page, '플레이북')).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(/#playbook$/);
  await expect(page.locator('.status-badge')).toHaveCount(0);
});

test('G-02 데모 열기(PB1-03)는 분석 화면을 수동 5×4 배치 불가로 엶', async ({ page }) => {
  await nav(page, '플레이북').click();
  await card(page, 'PB1-03').getByRole('button', { name: '데모 열기' }).click();
  await expect(nav(page, '분석')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.status-badge')).toHaveText('배치 불가');
  await expect(page.getByRole('button', { name: '수동 고정' })).toHaveAttribute('aria-pressed', 'true');
  await expect(result(page, '초과 가로/세로')).toHaveText('243 mm / 0 mm');
});

test('G-03 데모 열기(PB1-02)는 점보 원판·정방향 고정 15 PCS', async ({ page }) => {
  await nav(page, '플레이북').click();
  await card(page, 'PB1-02').getByRole('button', { name: '데모 열기' }).click();
  await expect(result(page, '총 수량')).toHaveText('15 PCS');
  await expect(result(page, '배열')).toHaveText('5 x 3');
  await expect(page.locator('#cfg-rotate')).toBeFocused();
});

test('G-04 데모 열기 뒤 다른 사례는 기본 조건에서 다시 시작(PB1-03 → PB1-04)', async ({ page }) => {
  await nav(page, '플레이북').click();
  await card(page, 'PB1-03').getByRole('button', { name: '데모 열기' }).click();
  await expect(page.locator('.status-badge')).toHaveText('배치 불가');
  await nav(page, '플레이북').click();
  await card(page, 'PB1-04').getByRole('button', { name: '데모 열기' }).click();
  await expect(page.locator('.status-badge')).toHaveText('정상 계산');
  await expect(result(page, '총 수량')).toHaveText('16 PCS');
  await expect(page.getByRole('tab', { name: '최적화 가이드' })).toHaveAttribute('aria-selected', 'true');
});

test('G-05 사용설명서 경로 링크는 분석 화면의 해당 탭을 엶', async ({ page }) => {
  await nav(page, '사용설명서').click();
  await expect(page.getByRole('heading', { name: '사용설명서', level: 2 })).toBeVisible();
  await expect(page.locator('article.doc-card')).toHaveCount(8);
  await card(page, 'M-05').getByRole('button', { name: '판정 패널 › 이력·프리셋' }).click();
  await expect(page.getByRole('tab', { name: '이력·프리셋' })).toHaveAttribute('aria-selected', 'true');
});

test('G-06 주소 #manual 로 바로 열고, 분석으로 돌아와도 입력값 유지', async ({ page }) => {
  await page.locator('.field').filter({ has: page.locator('label', { hasText: /^제품 GAP/ }) }).locator('input').fill('3');
  await page.goto('./#manual');
  await expect(page.getByRole('heading', { name: '사용설명서', level: 2 })).toBeVisible();
  await nav(page, '분석').click();
  await expect(page).not.toHaveURL(/#/);
  await expect(page.locator('.field').filter({ has: page.locator('label', { hasText: /^제품 GAP/ }) }).locator('input')).toHaveValue('3');
});

for (const [view, theme, label] of [
  ['플레이북', 'light', 'Light'],
  ['플레이북', 'dark', 'Dark'],
  ['사용설명서', 'blueGray', 'Blue-Gray']
] as const) {
  test(`G-07 ${view} · ${theme} 접근성 위반 0건`, async ({ page }) => {
    if (theme !== 'light') await page.getByRole('button', { name: label, exact: true }).click();
    await nav(page, view).click();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}곳 (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
    expect(summary, summary.join('\n')).toEqual([]);
  });
}
