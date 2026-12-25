import { defineConfig, devices } from '@playwright/test';

/**
 * E2E_BASE_URL을 주면 배포된 사이트를 대상으로 실행(배포 후 스모크 테스트)하고,
 * 없으면 로컬 개발 서버를 띄워 실행합니다.
 */
const liveUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  expect: {
    // 화면 회귀: 안티앨리어싱 차이 정도만 허용
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' }
  },
  webServer: liveUrl
    ? undefined
    : {
        command: 'npm run dev -- --port 4173',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: true
      },
  use: {
    baseURL: liveUrl ?? 'http://127.0.0.1:4173',
    trace: 'on-first-retry'
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } }
  ]
});
