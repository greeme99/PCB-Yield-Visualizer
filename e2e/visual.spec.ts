import { expect, test, type Page } from '@playwright/test';

/**
 * 배포 품질 게이트 ① 화면 회귀 테스트
 *
 * - V-01: 테마 3종 × 화면 크기 2종(PC 1440x900, 모바일 390x844) 캡처를 기준 이미지와 비교
 * - V-02~V-03: 3단 개편 때 배포 후에야 발견한 화면 문제(툴바 가림, 캔버스 넘침)를 구조로 확인
 *
 * 기준 이미지는 e2e/visual.spec.ts-snapshots/ 에 있으며 CI(ubuntu-24.04 · Chromium)에서 만든 것입니다.
 * 의도적으로 화면을 바꿨다면 `npx playwright test e2e/visual.spec.ts --update-snapshots` 로 다시 만듭니다.
 */

const themes = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['blueGray', 'Blue-Gray']
] as const;

const viewports = [
  ['desktop', { width: 1440, height: 900 }],
  ['mobile', { width: 390, height: 844 }]
] as const;

/** 외부 웹폰트를 막아 어느 실행에서나 같은 글꼴로 그려지게 함 */
async function openStable(page: Page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'PCB Panel Yield Visualizer' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test.describe('화면 회귀', () => {
  for (const [vpName, size] of viewports) {
    for (const [theme, label] of themes) {
      test(`V-01 ${theme} · ${vpName} 화면이 기준과 같음`, async ({ page }) => {
        await page.setViewportSize(size);
        await openStable(page);
        if (theme !== 'light') await page.getByRole('button', { name: label, exact: true }).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page).toHaveScreenshot(`${theme}-${vpName}.png`, { fullPage: true });
      });
    }
  }

  for (const size of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
    test(`V-02 ${size.width}x${size.height}에서 캔버스 툴바·상태바가 스크롤 없이 보임`, async ({ page }) => {
      await page.setViewportSize(size);
      await openStable(page);
      for (const selector of ['.floating-toolbar', '.statusbar']) {
        const box = await page.locator(selector).boundingBox();
        expect(box, selector).not.toBeNull();
        expect(box!.y + box!.height, `${selector} 아래쪽`).toBeLessThanOrEqual(size.height);
      }
    });

    test(`V-03 ${size.width}x${size.height}에서 100% 배율 원판이 캔버스 칸 안에 들어옴`, async ({ page }) => {
      await page.setViewportSize(size);
      await openStable(page);
      const overflow = await page.locator('.canvas-viewport').evaluate((el) => ({
        x: el.scrollWidth - el.clientWidth,
        y: el.scrollHeight - el.clientHeight
      }));
      expect(overflow.x).toBeLessThanOrEqual(1);
      expect(overflow.y).toBeLessThanOrEqual(1);
    });
  }
});
