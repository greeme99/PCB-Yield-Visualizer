// F-30·F-31: CSV 내보내기, 설정 파일(JSON), 링크(URL 파라미터) 공유
import { DEFAULT_CONFIG, getMargins } from '../../features/yield-calc/calculate';
import type { FreePart, KeepOut, MixItem, OptimizationGuide, PanelConfig, PlacementMode, YieldResult } from '../../features/yield-calc/types';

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
  // 금지구역 ko=x:y:w:h;…  자유 배치 fp=x:y:r;…  혼합 mx=이름:w:h:수량;…
  if (config.keepOuts?.length) p.set('ko', config.keepOuts.map((k) => [k.x, k.y, k.w, k.h].join(':')).join(';'));
  if (placementMode === 'free') {
    p.set('mode', 'free');
    p.set('fp', config.freeParts.map((f) => [f.x, f.y, f.rotated ? 1 : 0].join(':')).join(';'));
  }
  if (placementMode === 'mix') {
    p.set('mode', 'mix');
    p.set('mx', config.mixItems.map((m) => [cleanName(m.name), m.partW, m.partH, m.qty].join(':')).join(';'));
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
  const mode = p.get('mode');
  const placementMode: PlacementMode = mode === 'manual' || mode === 'free' || mode === 'mix' ? mode : 'auto';
  if (placementMode === 'manual') {
    config.manualCols = num(p.get('cols')) ?? config.manualCols;
    config.manualRows = num(p.get('rows')) ?? config.manualRows;
  }
  const groups = (key: string) => (p.get(key) ?? '').split(';').filter(Boolean).map((g) => g.split(':'));
  config.keepOuts = groups('ko')
    .map((g) => g.map((v) => num(v)))
    .filter((g): g is number[] => g.length === 4 && g.every((v) => v !== undefined))
    .map(([x, y, w, h]) => ({ x, y, w, h }))
    .slice(0, 8);
  config.freeParts = groups('fp')
    .filter((g) => g.length === 3 && num(g[0]) !== undefined && num(g[1]) !== undefined)
    .map((g) => ({ x: num(g[0])!, y: num(g[1])!, rotated: g[2] === '1' }))
    .slice(0, 500);
  config.mixItems = groups('mx')
    .filter((g) => g.length === 4 && g[0].trim() && [g[1], g[2], g[3]].every((v) => num(v) !== undefined))
    .map((g) => ({ name: g[0].trim().slice(0, 20), partW: num(g[1])!, partH: num(g[2])!, qty: Math.max(0, Math.floor(num(g[3])!)) }))
    .slice(0, 6);
  return { config, placementMode };
}

/** 링크 구분자(: ;)는 제품명에서 뺀다 */
const cleanName = (name: string) => name.replace(/[:;]/g, ' ').trim().slice(0, 20);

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
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const list = <T>(key: string, max: number, ok: (v: Record<string, unknown>) => boolean, map: (v: Record<string, unknown>) => T): T[] => {
    const raw = c[key];
    if (raw === undefined) return [];
    if (!Array.isArray(raw) || !raw.every((v) => v && typeof v === 'object' && ok(v as Record<string, unknown>))) throw new Error(`설정 값이 올바르지 않습니다: ${key}`);
    return raw.slice(0, max).map((v) => map(v as Record<string, unknown>));
  };
  config.keepOuts = list<KeepOut>('keepOuts', 8, (v) => [v.x, v.y, v.w, v.h].every(finite), (v) => ({ x: v.x as number, y: v.y as number, w: v.w as number, h: v.h as number }));
  config.freeParts = list<FreePart>('freeParts', 500, (v) => finite(v.x) && finite(v.y), (v) => ({ x: v.x as number, y: v.y as number, rotated: v.rotated === true }));
  config.mixItems = list<MixItem>('mixItems', 6, (v) => typeof v.name === 'string' && finite(v.partW) && finite(v.partH) && finite(v.qty), (v) => ({ name: String(v.name).slice(0, 20), partW: v.partW as number, partH: v.partH as number, qty: Math.max(0, Math.floor(v.qty as number)) }));
  const pm = obj.placementMode;
  return { config, placementMode: pm === 'manual' || pm === 'free' || pm === 'mix' ? pm : 'auto' };
}

// ---------- CSV ----------

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** 입력 조건·계산 결과·최적화 가이드 표(구분, 항목, 값) — CSV와 엑셀 파일이 함께 씀 */
export function resultRows(setup: SharedSetup, result: YieldResult, guide: OptimizationGuide, now = new Date()): [string, string, string | number][] {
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
    ['입력', '배열 방식', { auto: '자동', manual: `수동 ${config.manualCols} x ${config.manualRows}`, free: `자유 배치 ${config.freeParts.length}장`, mix: '혼합 배치' }[placementMode]],
    ...(config.keepOuts ?? []).map((k, i): [string, string, string] => ['입력', `금지구역 ${i + 1} (mm)`, `x ${k.x}, y ${k.y}, ${k.w} x ${k.h}`]),
    ['결과', '판정', { ok: '정상 계산', warning: '주의 필요', impossible: '배치 불가' }[result.status]],
    ['결과', '총 수량 (PCS)', result.fit.count],
    ['결과', '배열', result.layoutLabel],
    ['결과', '회전', result.isRotated ? '90도' : '정방향'],
    ['결과', '단순 수율 (%)', impossible ? '' : result.efficiency.toFixed(1)],
    ['결과', '실공정 수율 (%)', impossible ? '' : result.processEfficiency.toFixed(1)],
    ['결과', '유효영역 (mm)', `${result.effectiveW} x ${result.effectiveH}`],
    ['결과', '남은 가로 (mm)', impossible ? '' : result.remainingW],
    ['결과', '남은 세로 (mm)', impossible ? '' : result.remainingH],
    ['결과', '초과 가로 (mm)', result.overflowW],
    ['결과', '초과 세로 (mm)', result.overflowH],
    ['결과', '금지구역 때문에 빠진 칸', result.excludedCount],
    ...(result.mix ?? []).map((line): [string, string, string] => ['혼합', `${line.name} (${line.partW} x ${line.partH} mm)`, `목표 ${line.target > 0 ? line.target : '최대'} · 배치 ${line.count}`])
  ];
  const g = (label: string, item: OptimizationGuide['widthAdd']) => {
    rows.push(['가이드', `${label} (mm)`, item ? item.value : '범위 외']);
    rows.push(['가이드', `${label} 수량 (PCS)`, item ? item.count : '']);
  };
  if (!impossible && (placementMode === 'auto' || placementMode === 'manual')) {
    g('가로 1줄 추가 제품 W', guide.widthAdd);
    g('가로 수량 한계 제품 W', guide.widthLimit);
    g('세로 1줄 추가 제품 H', guide.heightAdd);
    g('세로 수량 한계 제품 H', guide.heightLimit);
  }
  return rows;
}

/** CSV: 엑셀에서 한글이 깨지지 않도록 BOM을 붙인다 */
export function toResultCsv(setup: SharedSetup, result: YieldResult, guide: OptimizationGuide, now = new Date()): string {
  const rows = resultRows(setup, result, guide, now);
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
