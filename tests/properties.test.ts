import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calculateOptimizationGuide, calculateYield, DEFAULT_CONFIG } from '../src/features/yield-calc/calculate';
import { hasBlockingIssue, validateConfig } from '../src/features/validation/validate';
import { formatInputValue, fromDisplayLength, toDisplayLength } from '../src/features/yield-calc/units';
import type { PanelConfig } from '../src/features/yield-calc/types';

/**
 * 플레이북 B ① 속성 기반 테스트(property-based test)
 * 무작위로 만든 "유효한" 입력 수천 개에 대해, 항상 성립해야 하는 계산 규칙을 확인합니다.
 * 실패하면 fast-check가 규칙을 깨는 가장 작은 입력을 찾아 보여 줍니다(=새 결함 후보).
 */

const EPS = 1e-6;
const RUNS = { numRuns: 2000 };

/** 앱 검증 규칙(원판 ≥100, 제품 ≥10, 로스·GAP ≥0)을 지키는 설정 */
const validConfig = fc
  .record({
    panelW: fc.integer({ min: 100, max: 2000 }),
    panelH: fc.integer({ min: 100, max: 2000 }),
    partW: fc.double({ min: 10, max: 600, noNaN: true }),
    partH: fc.double({ min: 10, max: 600, noNaN: true }),
    borderLoss: fc.double({ min: 0, max: 40, noNaN: true }),
    gap: fc.double({ min: 0, max: 20, noNaN: true }),
    manualCols: fc.integer({ min: 0, max: 12 }),
    manualRows: fc.integer({ min: 0, max: 12 }),
    rotateMode: fc.constantFrom<PanelConfig['rotateMode']>('auto', '0', '90'),
    unit: fc.constantFrom<PanelConfig['unit']>('mm', 'inch')
  })
  .map((c): PanelConfig => ({ ...DEFAULT_CONFIG, ...c, panelPreset: 'custom' }));

describe('계산 규칙(자동 배열)', () => {
  it('P-01 배치한 제품이 유효영역을 넘지 않음(사용 폭·높이, 면적)', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const r = calculateYield(c);
        expect(r.usedW).toBeLessThanOrEqual(r.effectiveW + EPS);
        expect(r.usedH).toBeLessThanOrEqual(r.effectiveH + EPS);
        expect(r.fit.count * c.partW * c.partH).toBeLessThanOrEqual(r.effectiveW * r.effectiveH + EPS);
      }),
      RUNS
    );
  });

  it('P-02 수율은 0~100% 범위', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const r = calculateYield(c);
        expect(r.efficiency).toBeGreaterThanOrEqual(0);
        expect(r.efficiency).toBeLessThanOrEqual(100 + EPS);
        expect(r.processEfficiency).toBeLessThanOrEqual(100 + EPS);
        expect(r.processEfficiency + EPS).toBeGreaterThanOrEqual(r.efficiency);
      }),
      RUNS
    );
  });

  it('P-03 자동 회전 수량은 정방향·90도 고정 중 큰 값과 같음', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const auto = calculateYield({ ...c, rotateMode: 'auto' }).fit.count;
        const normal = calculateYield({ ...c, rotateMode: '0' }).fit.count;
        const rotated = calculateYield({ ...c, rotateMode: '90' }).fit.count;
        expect(auto).toBe(Math.max(normal, rotated));
      }),
      RUNS
    );
  });

  it('P-04 제품을 줄이면 수량이 줄지 않음(단조성)', () => {
    return fc.assert(
      fc.property(validConfig, fc.double({ min: 0, max: 50, noNaN: true }), (c, shrink) => {
        const smaller = { ...c, partW: Math.max(10, c.partW - shrink) };
        expect(calculateYield(smaller).fit.count).toBeGreaterThanOrEqual(calculateYield(c).fit.count);
      }),
      RUNS
    );
  });

  it('P-05 한 줄을 더 넣을 공간이 남지 않음(최대 배치)', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const r = calculateYield(c);
        if (r.fit.count === 0) return;
        expect(r.remainingW).toBeLessThan(r.fit.partW + c.gap + EPS);
        expect(r.remainingH).toBeLessThan(r.fit.partH + c.gap + EPS);
      }),
      RUNS
    );
  });

  it('P-06 정상 판정이면 1개 이상 배치되고, 유효한 입력은 검증 오류가 없음', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const r = calculateYield(c);
        if (r.status === 'ok') expect(r.fit.count).toBeGreaterThan(0);
        const fitsInside = c.borderLoss * 2 < Math.min(c.panelW, c.panelH);
        if (fitsInside) expect(hasBlockingIssue(validateConfig(c))).toBe(false);
      }),
      RUNS
    );
  });
});

describe('계산 규칙(수동 배열)', () => {
  it('P-07 수량은 가로 × 세로, 넘치면 반드시 배치 불가', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const r = calculateYield(c, 'manual');
        expect(r.fit.count).toBe(r.fit.cols * r.fit.rows);
        const overflow = r.overflowW > EPS || r.overflowH > EPS;
        if (overflow) expect(r.status).toBe('impossible');
        if (r.status === 'ok') expect(r.usedW).toBeLessThanOrEqual(r.effectiveW + EPS);
      }),
      RUNS
    );
  });
});

describe('최적화 가이드', () => {
  it('P-08 "1줄 추가" 제안은 더 작은 크기에서 수량이 실제로 늘어남', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const base = calculateYield(c).fit.count;
        const g = calculateOptimizationGuide(c);
        for (const [item, field] of [[g.widthAdd, 'partW'], [g.heightAdd, 'partH']] as const) {
          if (!item) continue;
          expect(item.value).toBeLessThan(c[field]);
          expect(calculateYield({ ...c, [field]: item.value }).fit.count).toBe(item.count);
          expect(item.count).toBeGreaterThan(base);
        }
      }),
      { numRuns: 300 }
    );
  });

  it('P-09 "수량 한계" 제안 크기에서는 현재 수량이 유지됨', () => {
    return fc.assert(
      fc.property(validConfig, (c) => {
        const base = calculateYield(c).fit.count;
        const g = calculateOptimizationGuide(c);
        for (const [item, field] of [[g.widthLimit, 'partW'], [g.heightLimit, 'partH']] as const) {
          if (!item) continue;
          // 가이드는 값을 0.001 단위로 반올림해 제시하므로 그만큼 허용
          expect(item.value).toBeGreaterThanOrEqual(c[field] - 0.0005 - EPS);
          expect(calculateYield({ ...c, [field]: item.value }).fit.count).toBe(base);
        }
      }),
      { numRuns: 300 }
    );
  });
});

describe('단위 변환', () => {
  it('P-10 mm ↔ inch 왕복 변환과 입력칸 표시값이 원래 값을 유지', () => {
    return fc.assert(
      fc.property(fc.double({ min: 0, max: 5000, noNaN: true }), (mm) => {
        expect(fromDisplayLength(toDisplayLength(mm, 'inch'), 'inch')).toBeCloseTo(mm, 6);
        expect(Math.abs(Number(formatInputValue(mm, 'mm')) - mm)).toBeLessThanOrEqual(0.005 + EPS);
        expect(Math.abs(fromDisplayLength(Number(formatInputValue(mm, 'inch')), 'inch') - mm)).toBeLessThanOrEqual(0.0127 + EPS);
      }),
      RUNS
    );
  });
});
