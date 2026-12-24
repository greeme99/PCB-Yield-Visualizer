import { beforeEach, describe, expect, it } from 'vitest';
import { calculateOptimizationGuide, calculateYield, DEFAULT_CONFIG } from '../src/features/yield-calc/calculate';
import { formatInputValue, formatLength } from '../src/features/yield-calc/units';

describe('알려진 결함 회귀 테스트', () => {
  it('D-05: 수율이 90%를 넘어도 상태는 정상(ok)', () => {
    const result = calculateYield(DEFAULT_CONFIG);
    expect(result.efficiency).toBeGreaterThan(90);
    expect(result.status).toBe('ok');
  });

  it('D-04: mm 입력칸과 표시는 소수를 반올림해 버리지 않음', () => {
    expect(formatInputValue(1.5, 'mm')).toBe('1.5');
    expect(formatInputValue(245, 'mm')).toBe('245');
    expect(formatInputValue(245, 'inch')).toBe('9.646');
    expect(formatLength(1.5, 'mm')).toBe('1.5 mm');
  });

  it('D-09: inch 모드 가이드는 0.01 inch 단위로 찾음', () => {
    const guide = calculateOptimizationGuide({ ...DEFAULT_CONFIG, unit: 'inch' });
    const steps = (guide.widthLimit?.delta ?? 0) / 0.254;
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
    expect(guide.widthLimit?.count).toBe(16);
  });

  it('D-09: mm 모드 가이드 결과는 기존과 같음', () => {
    const guide = calculateOptimizationGuide(DEFAULT_CONFIG);
    expect(guide.widthAdd?.value).toBe(196);
    expect(guide.widthLimit?.value).toBe(246);
  });
});

describe('D-06: 이력 중복 방지', () => {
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

  it('같은 조건을 연달아 저장하면 1건만 남고, 배열 방식도 기록됨', async () => {
    const { useAppStore } = await import('../src/stores/appStore');
    useAppStore.setState({ history: [], config: DEFAULT_CONFIG, placementMode: 'auto' });
    useAppStore.getState().addHistory();
    useAppStore.getState().addHistory();
    expect(useAppStore.getState().history).toHaveLength(1);

    useAppStore.setState({ placementMode: 'manual' });
    useAppStore.getState().addHistory();
    const history = useAppStore.getState().history;
    expect(history).toHaveLength(2);
    expect(history[0].placementMode).toBe('manual');

    useAppStore.getState().applyConfig(history[1].config, history[1].placementMode);
    expect(useAppStore.getState().placementMode).toBe('auto');
  });
});
