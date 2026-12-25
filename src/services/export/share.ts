// F-30·F-31: CSV 내보내기, 설정 파일(JSON), 링크(URL 파라미터) 공유
import { DEFAULT_CONFIG, getMargins } from '../../features/yield-calc/calculate';
import type { OptimizationGuide, PanelConfig, PlacementMode, YieldResult } from '../../features/yield-calc/types';

const APP_ID = 'pcb-yield-visualizer';

export interface SharedSetup {
  config: PanelConfig;
  placementMode: PlacementMode;
}

// ---------- 링크 공유 ----------

const num = (value: string | null) => {
  if (value === null || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

/** 현재 설정을 읽을 수 있는 짧은 쿼리 문자열로 만든다(mm 기준) */
export function toShareQuery({ config, placementMode }: SharedSetup): string {
  const p = new URLSearchParams();
  p.set('panel', config.panelPreset);
  if (config.panelPreset === 'custom') {
    p.set('pw', String(config.panelW));
    p.set('ph', String(config.panelH));
  }
  p.set('w', String(config.partW));
  p.set('h', String(config.partH));
  p.set('gap', String(config.gap));
  if (config.marginMode === 'custom') {
    const m = getMargins(config);
    p.set('m', [m.top, m.bottom, m.left, m.right].join(','));
  } else {
    p.set('loss', String(config.borderLoss));
  }
  p.set('rot', config.rotateMode);
  p.set('unit', config.unit);
  if (placementMode === 'manual') {
    p.set('mode', 'manual');
    p.set('cols', String(config.manualCols));
    p.set('rows', String(config.manualRows));
  }
  return p.toString();
}

export function buildShareUrl(setup: SharedSetup, location: { origin: string; pathname: string }) {
  return `${location.origin}${location.pathname}?${toShareQuery(setup)}`;
}

/** 쿼리 문자열에서 설정을 읽는다. 공유 링크가 아니면 null. 잘못된 값은 기본값으로 둔다 */
export function fromShareQuery(search: string): SharedSetup | null {
  const p = new URLSearchParams(search);
  if (!p.has('w') || !p.has('h')) return null;
  const config: PanelConfig = { ...DEFAULT_CONFIG };
  const panel = p.get('panel');
  if (panel === '1000x1000' || panel === '1200x1000') {
    config.panelPreset = panel;
    config.panelW = panel === '1000x1000' ? 1000 : 1200;
    config.panelH = 1000;
  } else if (panel === 'custom') {
    config.panelPreset = 'custom';
    config.panelW = num(p.get('pw')) ?? config.panelW;
    config.panelH = num(p.get('ph')) ?? config.panelH;
  }
  config.partW = num(p.get('w')) ?? config.partW;
  config.partH = num(p.get('h')) ?? config.partH;
  config.gap = num(p.get('gap')) ?? config.gap;
  config.borderLoss = num(p.get('loss')) ?? config.borderLoss;
  const m = (p.get('m') ?? '').split(',').map((v) => num(v));
  if (m.length === 4 && m.every((v) => v !== undefined)) {
    config.marginMode = 'custom';
    [config.marginTop, config.marginBottom, config.marginLeft, config.marginRight] = m as number[];
  }
  const rot = p.get('rot');
  if (rot === 'auto' || rot === '0' || rot === '90') config.rotateMode = rot;
  const unit = p.get('unit');
  if (unit === 'mm' || unit === 'inch') config.unit = unit;
  const placementMode: PlacementMode = p.get('mode') === 'manual' ? 'manual' : 'auto';
  if (placementMode === 'manual') {
    config.manualCols = num(p.get('cols')) ?? config.manualCols;
    config.manualRows = num(p.get('rows')) ?? config.manualRows;
  }
  return { config, placementMode };
}

// ---------- 설정 파일(JSON) ----------

export function toSetupJson(setup: SharedSetup): string {
  return JSON.stringify({ app: APP_ID, version: 1, savedAt: new Date().toISOString(), ...setup }, null, 2);
}

const NUMBER_KEYS: (keyof PanelConfig)[] = ['panelW', 'panelH', 'partW', 'partH', 'borderLoss', 'gap', 'manualCols', 'manualRows', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight'];

/** 설정 파일을 읽는다. 이 앱 파일이 아니거나 값이 깨졌으면 오류 문구를 던진다 */
export function fromSetupJson(text: string): SharedSetup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('JSON 형식이 아닌 파일입니다.');
  }
  const obj = data as { app?: unknown; config?: Record<string, unknown>; placementMode?: unknown };
  if (!obj || obj.app !== APP_ID || typeof obj.config !== 'object' || obj.config === null) {
    throw new Error('PCB Yield Visualizer 설정 파일이 아닙니다.');
  }
  const config: PanelConfig = { ...DEFAULT_CONFIG };
  for (const key of NUMBER_KEYS) {
    const v = obj.config[key];
    if (v === undefined) continue;
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`설정 값이 올바르지 않습니다: ${key}`);
    (config[key] as number) = v;
  }
  const c = obj.config;
  if (c.panelPreset === '1000x1000' || c.panelPreset === '1200x1000' || c.panelPreset === 'custom') config.panelPreset = c.panelPreset;
  if (c.rotateMode === 'auto' || c.rotateMode === '0' || c.rotateMode === '90') config.rotateMode = c.rotateMode;
  if (c.unit === 'mm' || c.unit === 'inch') config.unit = c.unit;
  if (c.marginMode === 'uniform' || c.marginMode === 'custom') config.marginMode = c.marginMode;
  return { config, placementMode: obj.placementMode === 'manual' ? 'manual' : 'auto' };
}

// ---------- CSV ----------

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** 입력 조건·계산 결과·최적화 가이드를 한 표로. 엑셀에서 한글이 깨지지 않도록 BOM을 붙인다 */
export function toResultCsv(setup: SharedSetup, result: YieldResult, guide: OptimizationGuide, now = new Date()): string {
  const { config, placementMode } = setup;
  const m = getMargins(config);
  const impossible = result.status === 'impossible';
  const rows: [string, string, string | number][] = [
    ['정보', '작성 시각', now.toISOString()],
    ['입력', '원판 W (mm)', config.panelW],
    ['입력', '원판 H (mm)', config.panelH],
    ['입력', '제품 W (mm)', config.partW],
    ['입력', '제품 H (mm)', config.partH],
    ['입력', '위 여백 (mm)', m.top],
    ['입력', '아래 여백 (mm)', m.bottom],
    ['입력', '왼쪽 여백 (mm)', m.left],
    ['입력', '오른쪽 여백 (mm)', m.right],
    ['입력', '제품 GAP (mm)', config.gap],
    ['입력', '회전 옵션', { auto: '자동', '0': '정방향 고정', '90': '90도 고정' }[config.rotateMode]],
    ['입력', '배열 방식', placementMode === 'manual' ? `수동 ${config.manualCols} x ${config.manualRows}` : '자동'],
    ['결과', '판정', { ok: '정상 계산', warning: '주의 필요', impossible: '배치 불가' }[result.status]],
    ['결과', '총 수량 (PCS)', result.fit.count],
    ['결과', '배열', `${result.fit.cols} x ${result.fit.rows}`],
    ['결과', '회전', result.isRotated ? '90도' : '정방향'],
    ['결과', '단순 수율 (%)', impossible ? '' : result.efficiency.toFixed(1)],
    ['결과', '실공정 수율 (%)', impossible ? '' : result.processEfficiency.toFixed(1)],
    ['결과', '유효영역 (mm)', `${result.effectiveW} x ${result.effectiveH}`],
    ['결과', '남은 가로 (mm)', impossible ? '' : result.remainingW],
    ['결과', '남은 세로 (mm)', impossible ? '' : result.remainingH],
    ['결과', '초과 가로 (mm)', result.overflowW],
    ['결과', '초과 세로 (mm)', result.overflowH]
  ];
  const g = (label: string, item: OptimizationGuide['widthAdd']) => {
    rows.push(['가이드', `${label} (mm)`, item ? item.value : '범위 외']);
    rows.push(['가이드', `${label} 수량 (PCS)`, item ? item.count : '']);
  };
  if (!impossible) {
    g('가로 1줄 추가 제품 W', guide.widthAdd);
    g('가로 수량 한계 제품 W', guide.widthLimit);
    g('세로 1줄 추가 제품 H', guide.heightAdd);
    g('세로 수량 한계 제품 H', guide.heightLimit);
  }
  return `\uFEFF구분,항목,값\n${rows.map((r) => r.map(csvCell).join(',')).join('\n')}\n`;
}

export function downloadText(text: string, filename: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
