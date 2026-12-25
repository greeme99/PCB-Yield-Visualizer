import { expect, test, type Page } from '@playwright/test';

/**
 * PCB Yield Visualizer E2E 시나리오 35건 (정상 14 · 화면 구성 5 · 예외 8 · 경계 8)
 *
 * 시나리오 ID는 검증 보고서(2026-12-25)의 표와 같습니다.
 * 처음에는 알려진 결함(D-01~D-07) 9건을 test.fail로 표시했으나,
 * 결함 수정 후 모두 정상 회귀 테스트로 전환했습니다.
 */

// ---------- 공통 헬퍼 ----------

const field = (page: Page, label: RegExp) =>
  page.locator('.field').filter({ has: page.locator('label', { hasText: label }) });

const input = (page: Page, label: RegExp) => field(page, label).locator('input');
const select = (page: Page, label: RegExp) => field(page, label).locator('select');

const result = (page: Page, label: string | RegExp) =>
  page.locator('.result-card').filter({ has: page.locator('.result-label', { hasText: label }) }).locator('.result-value');

const badge = (page: Page) => page.locator('.status-badge');
const messages = (page: Page) => page.locator('.message');
const historyRows = (page: Page) => page.locator('.history-row');

const W = /^제품 W/;
const H = /^제품 H/;
const LOSS = /^외곽 로스/;
const GAP = /^제품 GAP/;

async function expectSummary(page: Page, s: { count?: string; simple?: string; process?: string; array?: string; remain?: string }) {
  if (s.count) await expect(result(page, '총 수량')).toHaveText(s.count);
  if (s.simple) await expect(result(page, '단순 수율')).toHaveText(s.simple);
  if (s.process) await expect(result(page, '실공정 수율')).toHaveText(s.process);
  if (s.array) await expect(result(page, '배열')).toHaveText(s.array);
  if (s.remain) await expect(result(page, '가로/세로')).toHaveText(s.remain);
}

/** 키보드로 한 글자씩 입력(사용자 타이핑 재현). 기존 값은 전체 선택 후 덮어씀. */
async function typeLikeUser(page: Page, label: RegExp, text: string) {
  const el = input(page, label);
  await el.click();
  await el.press('ControlOrMeta+a');
  await el.pressSequentially(text, { delay: 50 });
}

/** 오른쪽 판정 패널의 탭 열기(가이드 / 이력·프리셋 / 용어·계산식) */
const openTab = (page: Page, name: string) => page.getByRole('tab', { name }).click();

/** 이력은 조건 변경 0.7초 후 저장되므로 그보다 조금 더 기다림 */
const waitHistory = (page: Page) => page.waitForTimeout(1000);

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PCB Panel Yield Visualizer' })).toBeVisible();
});

// ---------- 정상 흐름 (N) ----------

test.describe('정상 흐름', () => {
  test('N-01 초기 로드 기본값 @smoke', async ({ page }) => {
    await expectSummary(page, { count: '16 PCS', simple: '96.0%', process: '98.0%', array: '4 x 4', remain: '4 mm / 4 mm' });
  });

  test('N-02 점보 원판 전환', async ({ page }) => {
    await input(page, W).fill('196');
    await select(page, /^원판 규격/).selectOption('1200x1000');
    await expectSummary(page, { count: '24 PCS', process: '97.8%', array: '6 x 4' });
  });

  test('N-03 회전 자동 선택', async ({ page }) => {
    await select(page, /^원판 규격/).selectOption('1200x1000');
    await input(page, W).fill('200');
    await input(page, H).fill('250');
    await expectSummary(page, { count: '16 PCS', array: '4 x 4', remain: '184 mm / 184 mm' });
    await expect(page.getByText('자동: 90도 선택')).toBeVisible();
  });

  test('N-04 정방향 고정', async ({ page }) => {
    await select(page, /^원판 규격/).selectOption('1200x1000');
    await input(page, W).fill('200');
    await input(page, H).fill('250');
    await select(page, /^회전 옵션/).selectOption('0');
    await expectSummary(page, { count: '15 PCS', array: '5 x 3', remain: '182 mm / 236 mm' });
  });

  test('N-05 90도 고정', async ({ page }) => {
    await select(page, /^원판 규격/).selectOption('1200x1000');
    await input(page, W).fill('200');
    await input(page, H).fill('250');
    await select(page, /^회전 옵션/).selectOption('90');
    await expectSummary(page, { count: '16 PCS', array: '4 x 4' });
    await expect(page.locator('.statusbar')).toContainText('90도 적용');
  });

  test('N-06 최적화 가이드 적용 @smoke', async ({ page }) => {
    await page.locator('.guide-card').filter({ hasText: '가로 1줄 추가 가능' }).getByRole('button').click();
    await expect(input(page, W)).toHaveValue('196');
    await expectSummary(page, { count: '20 PCS', array: '5 x 4', remain: '2 mm / 4 mm' });
  });

  test('N-07 수동 배열 3x2', async ({ page }) => {
    await page.getByRole('button', { name: '수동 고정' }).click();
    await input(page, /^수동 가로 수량/).fill('3');
    await input(page, /^수동 세로 수량/).fill('2');
    await expectSummary(page, { count: '6 PCS', array: '3 x 2', remain: '251 mm / 498 mm' });
  });

  test('N-08 단위 inch 전환', async ({ page }) => {
    await select(page, /^단위/).selectOption('inch');
    await expect(input(page, W)).toHaveValue('9.646');
    await expectSummary(page, { count: '16 PCS', remain: '0.157 in / 0.157 in' });
  });

  test('N-09 테마와 입력값이 새로고침 후 유지', async ({ page }) => {
    await page.getByRole('button', { name: /Dark/ }).click();
    await input(page, W).fill('200');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(input(page, W)).toHaveValue('200');
  });

  test('N-10 프리셋 저장', async ({ page }) => {
    page.once('dialog', (dialog) => dialog.accept('E2E-프리셋'));
    await page.getByRole('button', { name: '프리셋 저장' }).click();
    await expect(historyRows(page).filter({ hasText: 'E2E-프리셋' })).toBeVisible();
  });

  test('N-11 이력 재적용', async ({ page }) => {
    await input(page, W).fill('200');
    await waitHistory(page);
    await input(page, W).fill('245');
    await waitHistory(page);
    await openTab(page, '이력·프리셋');
    await historyRows(page).filter({ hasText: '200 mm x 245 mm' }).first().click();
    await expect(input(page, W)).toHaveValue('200');
  });

  test('N-12 초기화', async ({ page }) => {
    await input(page, W).fill('200');
    await page.getByRole('button', { name: '확대' }).click();
    await page.getByRole('button', { name: '초기화' }).click();
    await expect(input(page, W)).toHaveValue('245');
    await expect(page.getByText('배율 100%')).toBeVisible();
    await expectSummary(page, { count: '16 PCS' });
  });

  test('N-13 확대', async ({ page }) => {
    await page.getByRole('button', { name: '확대' }).click();
    await expect(page.getByText('배율 110%')).toBeVisible();
    await expect(page.locator('.statusbar')).toContainText('Zoom 110%');
  });

  test('N-14 PNG 저장', async ({ page }) => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PNG 저장' }).click();
    expect((await download).suggestedFilename()).toBe('PCB_Layout.png');
  });
});

// ---------- 화면 구성 (L): 3단 레이아웃 개편 ----------

test.describe('화면 구성', () => {
  test('L-01 입력·캔버스·판정 패널 3단과 상태 스트립 @smoke', async ({ page }) => {
    await expect(page.getByRole('complementary', { name: '입력' })).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('complementary', { name: '판정 패널' })).toBeVisible();
    const strip = page.locator('.status-strip');
    await expect(strip).toContainText('정상 계산');
    await expect(strip).toContainText('16 PCS');
    await expect(strip).toContainText('4 x 4');
  });

  test('L-02 헤더 칩이 현재 조건을 보여 주고 누르면 해당 칸으로 이동', async ({ page }) => {
    await page.getByRole('button', { name: '단위 mm' }).click();
    await expect(select(page, /^단위/)).toBeFocused();
    await select(page, /^회전 옵션/).selectOption('90');
    await expect(page.getByRole('button', { name: '90도 고정' })).toBeVisible();
  });

  test('L-03 오류는 해당 입력칸 바로 아래에 표시', async ({ page }) => {
    await input(page, GAP).fill('-1');
    await expect(field(page, GAP).locator('.message')).toContainText('제품 간격은 0 이상');
    await expect(input(page, GAP)).toHaveAttribute('aria-invalid', 'true');
  });

  test('L-04 판정 패널 탭 전환과 범례 표시', async ({ page }) => {
    await openTab(page, '용어·계산식');
    await expect(page.getByText('제품 면적 합 ÷ 유효영역 면적 × 100')).toBeVisible();
    await page.getByRole('button', { name: '범례' }).click();
    await expect(page.locator('.legend-popover')).toContainText('외곽 로스');
  });

  test('L-05 가이드 카드에 현재 대비 늘어나는 수량 표시', async ({ page }) => {
    await expect(page.locator('.guide-card').filter({ hasText: '가로 1줄 추가 가능' })).toContainText('16 → 20 PCS');
  });
});

// ---------- 예외 흐름 (E) ----------

test.describe('예외 흐름', () => {
  test('E-01 외곽 로스 과다', async ({ page }) => {
    await input(page, LOSS).fill('600');
    await expect(messages(page)).toContainText('유효 작업영역이 없습니다');
    await expect(badge(page)).toHaveText('배치 불가');
    await expectSummary(page, { count: '0 PCS' });
  });

  test('E-02 GAP 음수는 계산을 막아야 함 @smoke', async ({ page }) => {
    await input(page, GAP).fill('-1');
    await expect(messages(page)).toContainText('제품 간격은 0 이상');
    await expect(badge(page)).toHaveText('배치 불가', { timeout: 2000 });
  });

  test('E-03 제품 최소치 미만은 계산을 막아야 함', async ({ page }) => {
    await input(page, W).fill('5');
    await expect(messages(page)).toContainText('제품 W는 10mm 이상');
    await expect(badge(page)).toHaveText('배치 불가', { timeout: 2000 });
  });

  test('E-04 제품이 원판보다 큼', async ({ page }) => {
    await input(page, W).fill('1100');
    await expect(messages(page)).toContainText('원판보다 큽니다');
    await expect(badge(page)).toHaveText('배치 불가');
    await expectSummary(page, { count: '0 PCS' });
  });

  test('E-05 수동 배열 초과 시 수율이 100%를 넘지 않아야 함', async ({ page }) => {
    await page.getByRole('button', { name: '수동 고정' }).click();
    await input(page, /^수동 가로 수량/).fill('5');
    await expect(badge(page)).toHaveText('배치 불가');
    // 넘치는 배열은 수율을 계산하지 않고 "—"로 표시
    await expect(result(page, '단순 수율')).toHaveText('—');
    await expect(result(page, '실공정 수율')).toHaveText('—');
  });

  test('E-06 입력칸을 비우면 0으로 계산하지 않아야 함', async ({ page }) => {
    await input(page, W).fill('');
    await expect(result(page, '총 수량')).toHaveText('16 PCS', { timeout: 2000 });
  });

  test('E-07 도움말 표시 @smoke', async ({ page }) => {
    await page.getByRole('button', { name: '도움말' }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 2000 });
  });

  test('E-08 원판 최소치 미만', async ({ page }) => {
    await select(page, /^원판 규격/).selectOption('custom');
    await input(page, /^원판 W/).fill('99');
    // 원판 W 오류와 '제품이 원판보다 큼' 경고가 함께 뜨므로 해당 문구만 골라 확인
    await expect(messages(page).filter({ hasText: '원판 W는 100mm 이상' })).toBeVisible();
    await expect(badge(page)).toHaveText('배치 불가');
  });
});

// ---------- 경계 흐름 (B) ----------

test.describe('경계 흐름', () => {
  test('B-01 가로 수량 한계(246 mm)', async ({ page }) => {
    await input(page, W).fill('246');
    await expectSummary(page, { count: '16 PCS', remain: '0 mm / 4 mm' });
  });

  test('B-02 한계 +1(247 mm)', async ({ page }) => {
    await input(page, W).fill('247');
    await expectSummary(page, { count: '12 PCS', array: '3 x 4', remain: '245 mm / 4 mm' });
  });

  test('B-03 외곽 로스·GAP 0', async ({ page }) => {
    await input(page, W).fill('250');
    await input(page, H).fill('250');
    await input(page, LOSS).fill('0');
    await input(page, GAP).fill('0');
    await expectSummary(page, { count: '16 PCS', simple: '100.0%', remain: '0 mm / 0 mm' });
  });

  test('B-04 높은 수율이 낮은 수율보다 나쁜 상태로 표시되지 않아야 함', async ({ page }) => {
    await expect(badge(page)).not.toHaveText('주의 필요', { timeout: 2000 });
  });

  test('B-05 mm 소수 입력(GAP 1.5)', async ({ page }) => {
    await typeLikeUser(page, GAP, '1.5');
    await expect(input(page, GAP)).toHaveValue('1.5', { timeout: 2000 });
  });

  test('B-06 inch 소수 입력(9.7)', async ({ page }) => {
    await select(page, /^단위/).selectOption('inch');
    await typeLikeUser(page, H, '9.7');
    await expect(input(page, H)).toHaveValue(/^9\.70*$/, { timeout: 2000 });
  });

  test('B-07 이력 최대 8건 유지', async ({ page }) => {
    for (const w of [200, 201, 202, 203, 204, 205, 206, 207, 208, 209]) {
      await input(page, W).fill(String(w));
      await waitHistory(page);
    }
    await openTab(page, '이력·프리셋');
    await expect(historyRows(page)).toHaveCount(8);
  });

  test('B-08 새로고침만으로 이력이 늘지 않아야 함', async ({ page }) => {
    await waitHistory(page);
    await openTab(page, '이력·프리셋');
    const before = await historyRows(page).count();
    expect(before).toBeGreaterThan(0);
    await page.reload();
    await waitHistory(page);
    await openTab(page, '이력·프리셋');
    await expect(historyRows(page)).toHaveCount(before, { timeout: 2000 });
  });
});
