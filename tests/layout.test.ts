// 혼합 배치 · 금지구역 · 자유 배치 · 엑셀 저장 단위 테스트
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calculateOptimizationGuide, calculateYield, DEFAULT_CONFIG, getMargins } from '../src/features/yield-calc/calculate';
import { activeKeepOuts, effectiveArea, insideArea, packMix, snapFreePart, tooClose, twoBlockFill } from '../src/features/yield-calc/layout';
import type { PanelConfig } from '../src/features/yield-calc/types';
import { validateConfig } from '../src/features/validation/validate';
import { fromSetupJson, fromShareQuery, toSetupJson, toShareQuery } from '../src/services/export/share';
import { buildWorkbook, crc32 } from '../src/services/export/xlsx';

const area = effectiveArea(1000, 1000, getMargins(DEFAULT_CONFIG));
const MIX: PanelConfig['mixItems'] = [
  { name: '메인', partW: 245, partH: 245, qty: 12 },
  { name: '서브', partW: 120, partH: 80, qty: 0 }
];

/** 놓인 제품끼리, 금지구역과 GAP 이상 떨어지고 유효영역 안인지(여백 안에만 있는 금지구역은 여백이 간격 역할을 하므로 제외) */
function expectSound(c: PanelConfig, mode: 'auto' | 'free' | 'mix') {
  const r = calculateYield(c, mode);
  const a = effectiveArea(c.panelW, c.panelH, getMargins(c));
  r.placements.forEach((p, i) => {
    expect(insideArea(p, a)).toBe(true);
    for (const k of activeKeepOuts(c.keepOuts, a)) expect(tooClose(p, k, c.gap)).toBe(false);
    r.placements.forEach((q, j) => { if (j > i) expect(tooClose(p, q, c.gap)).toBe(false); });
  });
  return r;
}

describe('원판 안쪽 금지구역', () => {
  it('원판 한가운데 30×30 구역은 네 칸에 걸려 16 → 12 PCS', () => {
    const r = expectSound({ ...DEFAULT_CONFIG, keepOuts: [{ x: 485, y: 485, w: 30, h: 30 }] }, 'auto');
    expect(r.fit.count).toBe(12);
    expect(r.excludedCount).toBe(4);
    expect(r.layoutLabel).toBe('4 x 4');
    expect(r.efficiency.toFixed(1)).toBe('72.0');
  });

  it('왼쪽 레일 가까이(x 40)로 옮기면 두 칸만 빠져 14 PCS', () => {
    expect(calculateYield({ ...DEFAULT_CONFIG, keepOuts: [{ x: 40, y: 480, w: 40, h: 40 }] }).fit.count).toBe(14);
  });

  it('여백(레일) 안에만 있는 구역은 무시한다(속성 테스트가 찾은 모서리 사례 포함)', () => {
    expect(calculateYield({ ...DEFAULT_CONFIG, keepOuts: [{ x: 0, y: 400, w: 5, h: 30 }] }).fit.count).toBe(16);
    const c: PanelConfig = { ...DEFAULT_CONFIG, gap: 1, keepOuts: [{ x: 0, y: 0, w: 5, h: 5 }], mixItems: [{ name: 'P0', partW: 40, partH: 40, qty: 0 }] };
    const r = calculateYield(c, 'mix');
    expect(r.placements[0]).toMatchObject({ x: 5, y: 5 });
  });

  it('자동 회전은 금지구역을 뺀 수량으로 방향을 고른다', () => {
    const c: PanelConfig = { ...DEFAULT_CONFIG, partW: 200, partH: 250, keepOuts: [{ x: 5, y: 5, w: 400, h: 200 }] };
    const auto = calculateYield(c);
    const normal = calculateYield({ ...c, rotateMode: '0' });
    const rotated = calculateYield({ ...c, rotateMode: '90' });
    expect(auto.fit.count).toBe(Math.max(normal.fit.count, rotated.fit.count));
  });

  it('원판 밖·크기 0 구역은 오류', () => {
    const out = validateConfig({ ...DEFAULT_CONFIG, keepOuts: [{ x: 990, y: 10, w: 30, h: 30 }] });
    expect(out.some((i) => i.field === 'keepOuts' && i.message.includes('원판 밖'))).toBe(true);
    const zero = validateConfig({ ...DEFAULT_CONFIG, keepOuts: [{ x: 10, y: 10, w: 0, h: 30 }] });
    expect(zero.some((i) => i.field === 'keepOuts' && i.message.includes('1mm 이상'))).toBe(true);
  });

  it('최적화 가이드도 금지구역을 따른다', () => {
    const g = calculateOptimizationGuide({ ...DEFAULT_CONFIG, keepOuts: [{ x: 485, y: 485, w: 30, h: 30 }] });
    expect(g.widthAdd?.count).toBeGreaterThan(12);
  });
});

describe('자유 배치', () => {
  it('두 블록 채우기: 200×250은 격자 12 PCS보다 많은 15 PCS', () => {
    const parts = twoBlockFill(area, 200, 250, 2, [], true);
    expect(parts).toHaveLength(15);
    const c = { ...DEFAULT_CONFIG, partW: 200, partH: 250, freeParts: parts };
    const r = expectSound(c, 'free');
    expect(r.fit.count).toBe(15);
    expect(r.status).toBe('ok');
    expect(r.efficiency.toFixed(1)).toBe('75.0');
    expect(r.layoutLabel).toBe('자유 15장');
    expect(calculateYield(c, 'auto').fit.count).toBe(12);
  });

  it('겹치거나 영역 밖인 제품은 표시하고 배치 불가', () => {
    const r = calculateYield({ ...DEFAULT_CONFIG, freeParts: [{ x: 5, y: 5, rotated: false }, { x: 100, y: 5, rotated: false }, { x: 900, y: 5, rotated: false }] }, 'free');
    expect(r.invalidCount).toBe(3);
    expect(r.status).toBe('impossible');
  });

  it('누른 자리를 가장자리·이웃 제품 GAP 위치에 붙인다', () => {
    expect(snapFreePart({ x: 9.6, y: 12.2 }, false, 245, 245, 2, area, [], [])).toEqual({ x: 5, y: 5, rotated: false });
    const first = { x: 5, y: 5, w: 245, h: 245 };
    expect(snapFreePart({ x: 255, y: 8 }, false, 245, 245, 2, area, [], [first])).toEqual({ x: 252, y: 5, rotated: false });
    // 겹치는 자리는 놓지 않음
    expect(snapFreePart({ x: 100, y: 100 }, false, 245, 245, 2, area, [], [first])).toBeNull();
    // 금지구역 위도 놓지 않음
    expect(snapFreePart({ x: 400, y: 400 }, false, 245, 245, 2, area, [{ x: 485, y: 485, w: 30, h: 30 }], [])).toBeNull();
  });
});

describe('혼합 배치', () => {
  it('메인 245×245 12개 + 서브 120×80 남는 자리 최대', () => {
    const r = expectSound({ ...DEFAULT_CONFIG, mixItems: MIX }, 'mix');
    expect(r.mix?.map((l) => [l.name, l.count])).toEqual([['메인', 12], ['서브', 22]]);
    expect(r.fit.count).toBe(34);
    expect(r.efficiency.toFixed(1)).toBe('93.2');
    expect(r.status).toBe('ok');
    expect(r.layoutLabel).toBe('혼합 2종');
  });

  it('목표 수량을 못 채우면 주의 필요', () => {
    const r = calculateYield({ ...DEFAULT_CONFIG, mixItems: [{ name: '메인', partW: 245, partH: 245, qty: 17 }] }, 'mix');
    expect(r.mix?.[0].count).toBe(16);
    expect(r.status).toBe('warning');
  });

  it('제품이 없으면 배치 불가', () => {
    expect(calculateYield({ ...DEFAULT_CONFIG, mixItems: [] }, 'mix').status).toBe('impossible');
  });

  it('속성: 어떤 혼합이든 영역 안, 서로·금지구역과 GAP 이상 떨어짐, 목표를 넘지 않음', () =>
    fc.assert(
      fc.property(
        fc.array(fc.record({ w: fc.integer({ min: 40, max: 400 }), h: fc.integer({ min: 40, max: 400 }), qty: fc.integer({ min: 0, max: 6 }) }), { minLength: 1, maxLength: 3 }),
        fc.integer({ min: 0, max: 8 }),
        fc.array(fc.record({ x: fc.integer({ min: 0, max: 900 }), y: fc.integer({ min: 0, max: 900 }), w: fc.integer({ min: 5, max: 100 }), h: fc.integer({ min: 5, max: 100 }) }), { maxLength: 2 }),
        fc.constantFrom<PanelConfig['rotateMode']>('auto', '0', '90'),
        (items, gap, keepOuts, rotateMode) => {
          const c: PanelConfig = { ...DEFAULT_CONFIG, gap, rotateMode, keepOuts, mixItems: items.map((it, i) => ({ name: `P${i}`, partW: it.w, partH: it.h, qty: it.qty })) };
          const r = expectSound(c, 'mix');
          r.mix?.forEach((line) => { if (line.target > 0) expect(line.count).toBeLessThanOrEqual(line.target); });
          expect(r.efficiency).toBeLessThanOrEqual(100);
        }
      ),
      { numRuns: 80 }
    ), 60_000);

  it('패킹은 금지구역을 피해 간다', () => {
    const { placements } = packMix([{ name: 'A', partW: 245, partH: 245, qty: 0 }], area, 2, [{ x: 485, y: 485, w: 30, h: 30 }], true, true);
    expect(placements.length).toBeGreaterThanOrEqual(12);
  });
});

describe('공유·파일에 새 항목 포함', () => {
  const setup = {
    config: { ...DEFAULT_CONFIG, keepOuts: [{ x: 485, y: 485, w: 30, h: 30 }], freeParts: [{ x: 5, y: 5, rotated: true }], mixItems: [{ name: '메인:A;B', partW: 245, partH: 245, qty: 12 }] },
    placementMode: 'mix' as const
  };

  it('링크: 금지구역·혼합 제품이 왕복하고, 이름의 구분자는 지운다', () => {
    const back = fromShareQuery(toShareQuery(setup))!;
    expect(back.placementMode).toBe('mix');
    expect(back.config.keepOuts).toEqual(setup.config.keepOuts);
    expect(back.config.mixItems).toEqual([{ name: '메인 A B', partW: 245, partH: 245, qty: 12 }]);
  });

  it('링크: 자유 배치 위치가 왕복한다', () => {
    const back = fromShareQuery(toShareQuery({ ...setup, placementMode: 'free' }))!;
    expect(back.placementMode).toBe('free');
    expect(back.config.freeParts).toEqual([{ x: 5, y: 5, rotated: true }]);
  });

  it('설정 파일: 모든 항목이 왕복하고 깨진 목록은 거절', () => {
    expect(fromSetupJson(toSetupJson(setup))).toEqual(setup);
    expect(() => fromSetupJson('{"app":"pcb-yield-visualizer","config":{"keepOuts":[{"x":"1"}]}}')).toThrow('keepOuts');
  });
});

describe('엑셀(.xlsx) 저장', () => {
  /** ZIP 안의 파일을 꺼내며 CRC를 확인 */
  function unzip(bytes: Uint8Array) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const files: Record<string, string> = {};
    let pos = 0;
    while (view.getUint32(pos, true) === 0x04034b50) {
      const crc = view.getUint32(pos + 14, true);
      const size = view.getUint32(pos + 18, true);
      const nameLen = view.getUint16(pos + 26, true);
      const name = new TextDecoder().decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
      const data = bytes.subarray(pos + 30 + nameLen, pos + 30 + nameLen + size);
      expect(crc32(data)).toBe(crc);
      files[name] = new TextDecoder().decode(data);
      pos += 30 + nameLen + size;
    }
    return files;
  }

  it('시트 "결과"·"배치"가 있고 배치 행 수 = 놓인 제품 수', () => {
    const c = { ...DEFAULT_CONFIG, mixItems: MIX };
    const r = calculateYield(c, 'mix');
    const wb = buildWorkbook({ config: c, placementMode: 'mix' }, r, calculateOptimizationGuide(c));
    expect(wb.sheets.map((s) => s.name)).toEqual(['결과', '배치']);
    expect(wb.sheets[1].rows.length - 1).toBe(34);
    const files = unzip(wb.bytes);
    expect(Object.keys(files)).toContain('xl/worksheets/sheet2.xml');
    expect(files['xl/workbook.xml']).toContain('name="결과"');
    expect(files['xl/worksheets/sheet1.xml']).toContain('<v>34</v>');
    expect(files['xl/worksheets/sheet2.xml']).toContain('서브');
  });

  it('CRC32 기준값', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});
