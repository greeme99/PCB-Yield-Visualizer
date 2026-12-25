import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * 배포 품질 게이트 ② 접근성 자동 검사(axe-core, WCAG 2.1 A·AA 규칙)
 * 테마 3종 각각에서 위반 0건이어야 통과합니다.
 */

const themes = [
  ['light', 'Light'],
  ['dark', 'Dark'],
  ['blueGray', 'Blue-Gray']
] as const;

for (const [theme, label] of themes) {
  test(`A-01 ${theme} 테마 접근성 위반 0건`, async ({ page }) => {
    await page.goto('./');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    if (theme !== 'light') await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length}곳 (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')})`);
    expect(summary, summary.join('\n')).toEqual([]);
  });
}
