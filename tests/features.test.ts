// 기능정의서 보완 항목 단위 테스트: F-21 비대칭 여백, F-30 CSV, F-31 링크·설정 파일
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calculateOptimizationGuide, calculateYield, DEFAULT_CONFIG, getMargins } from '../src/features/yield-calc/calculate';
import { evaluate } from '../src/features/yield-calc/evaluate';
import type { PanelConfig } from '../src/features/yield-calc/types';
import { hasBlockingIssue, validateConfig } from '../src/features/validation/validate';
import { fromSetupJson, fromShareQuery, toResultCsv, toSetupJson, toShareQuery } from '../src/services/export/share';

const custom = (t: number, b: number, l: number, r: number): PanelConfig => ({
  ...DEFAULT_CONFIG,
  marginMode: 'custom',
  marginTop: t,
  marginBottom: b,
  marginLeft: l,
  marginRight: r
});

describe('F-21 상·하·좌·우 여백', () => {
  it('네 변이 같으면 외곽 로스와 결과가 같다(속성)', () =>
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 60 }), fc.integer({ min: 20, max: 400 }), fc.integer({ min: 20, max: 400 }), (loss, w, h) => {
        const uniform = calculateYield({ ...DEFAULT_CONFIG, borderLoss: loss, partW: w, partH: h });
        const sides = calculateYield({ ...custom(loss, loss, loss, loss), partW: w, partH: h });
        expect(sides).toEqual(uniform);
      })
    ));

  it('왼쪽 여백만 넓히면 유효영역 가로만 줄어든다', () => {
    const r = calculateYield(custom(5, 5, 30, 5));
    expect(r.effectiveW).toBe(1000 - 35);
    expect(r.effectiveH).toBe(990);
    expect(r.fit.cols).toBe(3); // 965 + 2 < 4 x 247
    expect(r.fit.count).toBe(12);
  });

  it('여백 7·7·7·7은 16 PCS, 한 변만 8로 넓혀도 한 줄이 빠진다', () => {
    expect(calculateYield(custom(7, 7, 7, 7)).fit.count).toBe(16);
    expect(calculateYield(custom(7, 7, 8, 7)).fit.count).toBe(12);
  });

  it('외곽 로스 값은 같게 모드에서만 쓰인다', () => {
    expect(getMargins({ ...custom(1, 2, 3, 4), borderLoss: 50 })).toEqual({ top: 1, bottom: 2, left: 3, right: 4 });
    expect(getMargins({ ...DEFAULT_CONFIG, borderLoss: 9 })).toEqual({ top: 9, bottom: 9, left: 9, right: 9 });
  });

  it('음수 여백·유효영역 없음은 오류로 막는다', () => {
    const neg = validateConfig(custom(-1, 5, 5, 5));
    expect(neg.some((i) => i.field === 'marginTop' && i.severity === 'error')).toBe(true);
    const tooBig = validateConfig(custom(5, 5, 600, 400));
    expect(tooBig.some((i) => i.message.includes('여백가 너무 커서'))).toBe(true);
    expect(hasBlockingIssue(tooBig)).toBe(true);
    expect(evaluate(custom(5, 5, 600, 400)).status).toBe('impossible');
  });

  it('최적화 가이드도 변별 여백을 따른다', () => {
    const guide = calculateOptimizationGuide(custom(5, 5, 30, 5));
    // 가로 3줄 → 4줄: (965 + 2) / 4 - 2 = 239.75 → 1mm 간격으로 239
    expect(guide.widthAdd?.value).toBe(239);
    expect(guide.widthAdd?.count).toBe(16);
  });
});

describe('F-31 링크 공유', () => {
  it('기본 조건을 링크로 만들고 다시 읽으면 같다', () => {
    const q = toShareQuery({ config: DEFAULT_CONFIG, placementMode: 'auto' });
    expect(q).toBe('panel=1000x1000&w=245&h=245&gap=2&loss=5&rot=auto&unit=mm');
    expect(fromShareQuery(`?${q}`)).toEqual({ config: DEFAULT_CONFIG, placementMode: 'auto' });
  });

  it('직접 입력 원판·변별 여백·수동 배열·inch도 왕복한다', () => {
    const config: PanelConfig = { ...custom(10, 6, 12, 8), panelPreset: 'custom', panelW: 600, panelH: 500, partW: 96.5, partH: 120, gap: 2.5, rotateMode: '90', unit: 'inch', manualCols: 3, manualRows: 2 };
    const back = fromShareQuery(toShareQuery({ config, placementMode: 'manual' }));
    expect(back).toEqual({ config, placementMode: 'manual' });
  });

  it('공유 링크가 아니면 null, 잘못된 값은 기본값으로 둔다', () => {
    expect(fromShareQuery('')).toBeNull();
    expect(fromShareQuery('?utm=x')).toBeNull();
    const back = fromShareQuery('?w=abc&h=200&rot=45&unit=cm&panel=999');
    expect(back?.config.partW).toBe(245);
    expect(back?.config.partH).toBe(200);
    expect(back?.config.rotateMode).toBe('auto');
    expect(back?.config.unit).toBe('mm');
    expect(back?.config.panelPreset).toBe('1000x1000');
  });
});

describe('F-31 설정 파일', () => {
  it('저장한 파일을 다시 열면 같은 조건이다', () => {
    const setup = { config: { ...custom(5, 8, 5, 8), partW: 200 }, placementMode: 'manual' as const };
    expect(fromSetupJson(toSetupJson(setup))).toEqual(setup);
  });

  it('다른 파일·깨진 값은 이유와 함께 거절한다', () => {
    expect(() => fromSetupJson('not json')).toThrow('JSON 형식이 아닌');
    expect(() => fromSetupJson('{"app":"other","config":{}}')).toThrow('설정 파일이 아닙니다');
    expect(() => fromSetupJson('{"app":"pcb-yield-visualizer","config":{"partW":"245"}}')).toThrow('partW');
  });

  it('예전 파일에 없는 항목은 기본값으로 채운다', () => {
    const old = JSON.stringify({ app: 'pcb-yield-visualizer', version: 1, config: { partW: 200, partH: 150 } });
    expect(fromSetupJson(old).config).toEqual({ ...DEFAULT_CONFIG, partW: 200, partH: 150 });
  });
});

describe('F-30 CSV', () => {
  it('입력·결과·가이드를 담고 한글이 깨지지 않게 BOM으로 시작한다', () => {
    const csv = toResultCsv({ config: DEFAULT_CONFIG, placementMode: 'auto' }, evaluate(DEFAULT_CONFIG), calculateOptimizationGuide(DEFAULT_CONFIG), new Date('2026-12-25T00:00:00Z'));
    expect(csv.startsWith('\uFEFF구분,항목,값\n')).toBe(true);
    expect(csv).toContain('결과,총 수량 (PCS),16');
    expect(csv).toContain('결과,단순 수율 (%),96.0');
    expect(csv).toContain('결과,실공정 수율 (%),98.0');
    expect(csv).toContain('가이드,가로 1줄 추가 제품 W (mm),196');
    expect(csv).toContain('정보,작성 시각,2026-12-25T00:00:00.000Z');
  });

  it('배치 불가면 수율을 비우고 가이드를 넣지 않는다', () => {
    const cfg = { ...DEFAULT_CONFIG, manualCols: 5 };
    const csv = toResultCsv({ config: cfg, placementMode: 'manual' }, evaluate(cfg, 'manual'), calculateOptimizationGuide(cfg));
    expect(csv).toContain('결과,판정,배치 불가');
    expect(csv).toContain('결과,단순 수율 (%),\n');
    expect(csv).toContain('결과,초과 가로 (mm),243');
    expect(csv).not.toContain('가이드,');
  });
});
