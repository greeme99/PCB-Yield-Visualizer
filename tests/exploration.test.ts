import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/features/yield-calc/calculate';

/**
 * 플레이북 B ② 탐색으로 찾은 결함을 먼저 실패 테스트로 고정(2026-12-25)
 * X-01 수동 배열이 넘친 상태(배치 불가)가 이력에 수율 120%로 저장됨
 * X-02 초기화해도 배열 방식이 수동으로 남음
 * X-03 프리셋이 배열 방식(수동 가로·세로)을 저장하지 않아 다시 적용하면 자동으로 계산됨
 */

beforeEach(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear()
    }
  });
});

async function freshStore() {
  const { useAppStore } = await import('../src/stores/appStore');
  useAppStore.setState({ history: [], presets: [], config: DEFAULT_CONFIG, placementMode: 'auto', zoom: 1 });
  return useAppStore;
}

describe('탐색 결함 회귀', () => {
  it('X-01 배치 불가 상태는 이력에 수율 대신 0%·배치 불가로 남음', async () => {
    const store = await freshStore();
    store.setState({ placementMode: 'manual', config: { ...DEFAULT_CONFIG, manualCols: 5, manualRows: 4 } });
    store.getState().addHistory();
    const [latest] = store.getState().history;
    expect(latest.efficiency).toBeLessThanOrEqual(100);
    expect(latest.impossible).toBe(true);
  });

  it('X-02 초기화하면 배열 방식도 자동으로 돌아감', async () => {
    const store = await freshStore();
    store.getState().setPlacementMode('manual');
    store.getState().resetConfig();
    expect(store.getState().placementMode).toBe('auto');
  });

  it('X-03 프리셋은 배열 방식까지 저장하고 다시 적용함', async () => {
    const store = await freshStore();
    store.setState({ placementMode: 'manual', config: { ...DEFAULT_CONFIG, manualCols: 3, manualRows: 2 } });
    store.getState().savePreset('수동 3x2');
    const [preset] = store.getState().presets;
    expect(preset.placementMode).toBe('manual');
    store.setState({ placementMode: 'auto' });
    store.getState().applyConfig(preset.config, preset.placementMode);
    expect(store.getState().placementMode).toBe('manual');
  });
});
