// 플레이북 본문 수치 검증: 데모 설정을 계산 엔진으로 다시 계산해 figures와 같은지 확인한다.
// (e2e-playbook 스킬의 "수치는 앱으로 확인한 값만" 원칙)
import { describe, expect, it } from 'vitest';
import { calculateOptimizationGuide, calculateYield, DEFAULT_CONFIG } from '../src/features/yield-calc/calculate';
import type { PanelConfig, PlacementMode } from '../src/features/yield-calc/types';
import { formatInputValue, formatLength } from '../src/features/yield-calc/units';
import { hasBlockingIssue, validateConfig } from '../src/features/validation/validate';
import { allScenarios, FREE_DEMO, MIX_DEMO, PLAYBOOKS, type PlaybookScenario } from '../src/guides/playbooks';
import { buildWorkbook } from '../src/services/export/xlsx';
import { MANUAL_TOPICS } from '../src/guides/manual';

const JUMBO = { panelPreset: '1200x1000', panelW: 1200, panelH: 1000 } as const;
const run = (patch: Partial<PanelConfig>, mode: PlacementMode = 'auto') => calculateYield({ ...DEFAULT_CONFIG, ...patch }, mode);
const pcs = (n: number) => `${n} PCS`;
const pct = (n: number) => `${n.toFixed(1)}%`;
const arr = (r: ReturnType<typeof run>) => `${r.fit.cols} x ${r.fit.rows}`;
const mm = (n: number) => `${n} mm`;
const byId = (id: string) => allScenarios().find((s) => s.id === id) as PlaybookScenario;
const demoResult = (s: PlaybookScenario) => run(s.demo.config, s.demo.placementMode ?? 'auto');

const expected: Record<string, () => Record<string, string>> = {
  'PB1-09': () => {
    const r = run({ mixItems: MIX_DEMO }, 'mix');
    return { mainCount: pcs(r.mix![0].count), subCount: pcs(r.mix![1].count), totalCount: pcs(r.fit.count), util: pct(r.efficiency) };
  },
  'PB1-10': () => {
    const center = run({ keepOuts: [{ x: 485, y: 485, w: 30, h: 30 }] });
    const nearRail = run({ keepOuts: [{ x: 40, y: 480, w: 40, h: 40 }] });
    return { centerCount: pcs(center.fit.count), excluded: `${center.excludedCount}칸`, nearRailCount: pcs(nearRail.fit.count), baseCount: pcs(run({}).fit.count) };
  },
  'PB1-11': () => {
    const grid = run({ partW: 200, partH: 250 });
    const free = run({ partW: 200, partH: 250, freeParts: FREE_DEMO }, 'free');
    expect(free.status).toBe('ok');
    return { gridCount: pcs(grid.fit.count), gridUtil: pct(grid.efficiency), freeCount: pcs(free.fit.count), freeUtil: pct(free.efficiency) };
  },
  'PB1-12': () => {
    const c = { ...DEFAULT_CONFIG, mixItems: MIX_DEMO };
    const r = calculateYield(c, 'mix');
    const wb = buildWorkbook({ config: c, placementMode: 'mix' }, r, calculateOptimizationGuide(c));
    return { sheets: wb.sheets.map((sh) => sh.name).join(', '), placementRows: `${wb.sheets[1].rows.length - 1}행`, totalCount: pcs(r.fit.count) };
  },
  'PB1-01': () => {
    const regular = run({});
    const jumbo = run({ ...JUMBO });
    return {
      regularCount: pcs(regular.fit.count),
      regularUtil: pct(regular.efficiency),
      jumboCount: pcs(jumbo.fit.count),
      jumboUtil: pct(jumbo.efficiency),
      jumboRemainW: mm(jumbo.remainingW),
      panelsFor1000: `${Math.ceil(1000 / regular.fit.count)}장`
    };
  },
  'PB1-02': () => {
    const normal = run({ ...JUMBO, partW: 200, partH: 250, rotateMode: '0' });
    const auto = run({ ...JUMBO, partW: 200, partH: 250, rotateMode: 'auto' });
    expect(auto.isRotated).toBe(true);
    return {
      normalCount: pcs(normal.fit.count),
      normalArray: arr(normal),
      normalUtil: pct(normal.efficiency),
      rotatedCount: pcs(auto.fit.count),
      rotatedArray: arr(auto),
      rotatedUtil: pct(auto.efficiency)
    };
  },
  'PB1-03': () => {
    const over = run({ manualCols: 5, manualRows: 4 }, 'manual');
    expect(over.status).toBe('impossible');
    const fixed = run({ manualCols: 5, manualRows: 4, partW: 196 }, 'manual');
    expect(fixed.status).toBe('ok');
    return { overflowW: mm(over.overflowW), fixedW: '196 mm', fixedCount: pcs(fixed.fit.count), fixedUtil: pct(fixed.efficiency) };
  },
  'PB1-04': () => {
    const guide = calculateOptimizationGuide(DEFAULT_CONFIG);
    const both = run({ partW: guide.widthAdd!.value, partH: guide.heightAdd!.value });
    return {
      addW: mm(guide.widthAdd!.value),
      addWCount: pcs(guide.widthAdd!.count),
      bothCount: pcs(both.fit.count),
      limitW: mm(guide.widthLimit!.value)
    };
  },
  'PB1-05': () => {
    const at7 = run({ borderLoss: 7 });
    const at8 = run({ borderLoss: 8 });
    return {
      at7Count: pcs(at7.fit.count),
      at7Remain: `${mm(at7.remainingW)} / ${mm(at7.remainingH)}`,
      at8Count: pcs(at8.fit.count),
      at8Array: arr(at8),
      at8Util: pct(at8.efficiency)
    };
  },
  'PB1-06': () => {
    const g3 = run({ gap: 3 });
    const base = run({});
    return {
      count: pcs(g3.fit.count),
      remain: `${mm(g3.remainingW)} / ${mm(g3.remainingH)}`,
      baseRemain: `${mm(base.remainingW)} / ${mm(base.remainingH)}`
    };
  },
  'PB1-07': () => {
    const jumbo = run({ ...JUMBO, partW: 196 });
    const regular = run({ partW: 196 });
    return {
      jumboCount: pcs(jumbo.fit.count),
      jumboArray: arr(jumbo),
      jumboUtil: pct(jumbo.efficiency),
      regularCount: pcs(regular.fit.count),
      regularUtil: pct(regular.efficiency)
    };
  },
  'PB1-08': () => {
    const cfg = { ...DEFAULT_CONFIG, unit: 'inch' as const };
    const r = calculateYield(cfg);
    const guide = calculateOptimizationGuide(cfg);
    return {
      partW: formatInputValue(cfg.partW, 'inch'),
      count: pcs(r.fit.count),
      remain: `${formatLength(r.remainingW, 'inch')} / ${formatLength(r.remainingH, 'inch')}`,
      addW: formatLength(guide.widthAdd!.value, 'inch')
    };
  }
};

describe('Playbook-01 수치 검증', () => {
  for (const scenario of allScenarios()) {
    it(`${scenario.id} 본문 수치 = 엔진 계산값`, () => {
      const calc = expected[scenario.id];
      expect(calc, `${scenario.id} 검증식 없음`).toBeDefined();
      const values = calc();
      expect(scenario.figures).toEqual(values);
      // 결과 문장에 수치가 실제로 들어 있어야 한다(수치만 바꾸고 문장을 안 고치는 실수 방지)
      for (const v of Object.values(values)) {
        const bare = v.replace(/ PCS$| mm$| in$|장$|칸$|행$/, '');
        expect(`${scenario.result} ${scenario.steps.join(' ')}`, `${scenario.id} 결과 문장에 ${v} 없음`).toContain(bare);
      }
    });
  }

  it('데모 설정은 입력 오류 없이 계산된다(PB1-03은 의도한 배치 불가)', () => {
    for (const s of allScenarios()) {
      expect(hasBlockingIssue(validateConfig({ ...DEFAULT_CONFIG, ...s.demo.config }))).toBe(false);
      const r = demoResult(s);
      expect(r.status, s.id).toBe(s.id === 'PB1-03' ? 'impossible' : 'ok');
    }
  });

  it('PB1-03 데모 결과는 수동 고정 배치 불가', () => {
    expect(demoResult(byId('PB1-03')).overflowW).toBeGreaterThan(0);
  });
});

describe('가이드 레지스트리 구조', () => {
  it('사례·장·주제 ID가 겹치지 않는다', () => {
    const ids = [
      ...PLAYBOOKS.map((p) => p.id),
      ...PLAYBOOKS.flatMap((p) => p.chapters.map((c) => c.id)),
      ...allScenarios().map((s) => s.id),
      ...MANUAL_TOPICS.map((t) => t.id)
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('모든 사례가 필수 항목을 채운다', () => {
    for (const s of allScenarios()) {
      expect(s.question && s.setup && s.result && s.meaning && s.decision).toBeTruthy();
      expect(s.steps.length).toBeGreaterThan(0);
      expect(s.tips.length).toBeGreaterThan(0);
      expect(s.path.length).toBeGreaterThan(0);
    }
  });

  it('경로 링크의 focus 대상은 화면에 있는 id만 쓴다', () => {
    const known = new Set(['cfg-panel-preset', 'cfg-unit', 'cfg-rotate', 'cfg-mode-free', 'cfg-mode-mix', 'cfg-keepout-add', 'cfg-export-xlsx', 'tab-guide', 'tab-history', 'tab-compare', 'tab-glossary']);
    const focuses = [...allScenarios().flatMap((s) => s.path), ...MANUAL_TOPICS.flatMap((t) => t.path)]
      .map((p) => p.focus)
      .filter(Boolean) as string[];
    for (const f of focuses) expect(known.has(f), f).toBe(true);
  });
});
