import { activeKeepOuts, checkFreeParts, effectiveArea, gridPlacements, packMix, type Area } from './layout';
import type { KeepOut, Margins, OptimizationGuide, PanelConfig, Placement, PlacementMode, RotateMode, YieldResult } from './types';

export const DEFAULT_CONFIG: PanelConfig = {
  panelPreset: '1000x1000',
  panelW: 1000,
  panelH: 1000,
  partW: 245,
  partH: 245,
  borderLoss: 5,
  gap: 2,
  manualCols: 4,
  manualRows: 4,
  rotateMode: 'auto',
  unit: 'mm',
  marginMode: 'uniform',
  marginTop: 5,
  marginBottom: 5,
  marginLeft: 5,
  marginRight: 5,
  keepOuts: [],
  freeParts: [],
  mixItems: []
};

/** F-21: 네 변의 여백(mm). 같게(uniform)면 외곽 로스를 네 변에 똑같이 쓴다 */
export function getMargins(config: PanelConfig): Margins {
  if (config.marginMode === 'custom') {
    return { top: config.marginTop, bottom: config.marginBottom, left: config.marginLeft, right: config.marginRight };
  }
  return { top: config.borderLoss, bottom: config.borderLoss, left: config.borderLoss, right: config.borderLoss };
}

function fitOne(effectiveW: number, effectiveH: number, partW: number, partH: number, gap: number) {
  const cols = Math.max(0, Math.floor((effectiveW + gap) / (partW + gap)));
  const rows = Math.max(0, Math.floor((effectiveH + gap) / (partH + gap)));
  return { cols, rows, count: cols * rows, partW, partH };
}

function manualFit(cols: number, rows: number, partW: number, partH: number) {
  const safeCols = Math.max(0, Math.floor(cols));
  const safeRows = Math.max(0, Math.floor(rows));
  return { cols: safeCols, rows: safeRows, count: safeCols * safeRows, partW, partH };
}

function chooseAutoFit(config: PanelConfig, effectiveW: number, effectiveH: number, area: Area, keepOuts: KeepOut[]) {
  const normal = fitOne(effectiveW, effectiveH, config.partW, config.partH, config.gap);
  const rotated = fitOne(effectiveW, effectiveH, config.partH, config.partW, config.gap);
  // 금지구역이 있으면 구역에 걸린 칸을 뺀 실제 수량으로 방향을 고름
  const usable = (fit: typeof normal) => (keepOuts.length ? gridPlacements(area, fit.cols, fit.rows, fit.partW, fit.partH, config.gap, keepOuts).placements.length : fit.count);
  if (config.rotateMode === '90' || (config.rotateMode === 'auto' && usable(rotated) > usable(normal))) {
    return { fit: rotated, isRotated: true };
  }
  return { fit: normal, isRotated: false };
}

function chooseManualFit(config: PanelConfig, effectiveW: number, effectiveH: number) {
  const normal = manualFit(config.manualCols, config.manualRows, config.partW, config.partH);
  const rotated = manualFit(config.manualCols, config.manualRows, config.partH, config.partW);
  if (config.rotateMode === '90') return { fit: rotated, isRotated: true };
  if (config.rotateMode === '0') return { fit: normal, isRotated: false };

  const normalUsedW = usedLength(normal.cols, normal.partW, config.gap);
  const normalUsedH = usedLength(normal.rows, normal.partH, config.gap);
  const rotatedUsedW = usedLength(rotated.cols, rotated.partW, config.gap);
  const rotatedUsedH = usedLength(rotated.rows, rotated.partH, config.gap);
  const normalOverflow = Math.max(0, normalUsedW - effectiveW) + Math.max(0, normalUsedH - effectiveH);
  const rotatedOverflow = Math.max(0, rotatedUsedW - effectiveW) + Math.max(0, rotatedUsedH - effectiveH);
  return rotatedOverflow < normalOverflow ? { fit: rotated, isRotated: true } : { fit: normal, isRotated: false };
}

function usedLength(count: number, partLength: number, gap: number) {
  return count > 0 ? count * partLength + (count - 1) * gap : 0;
}

export function calculateYield(config: PanelConfig, placementMode: PlacementMode = 'auto'): YieldResult {
  const { panelW, panelH, partW, partH, gap } = config;
  const margins = getMargins(config);
  const area = effectiveArea(panelW, panelH, margins);
  const effectiveW = area.w;
  const effectiveH = area.h;
  const keepOuts = activeKeepOuts(config.keepOuts, area);
  if (placementMode === 'free') return freeResult(config, area, keepOuts);
  if (placementMode === 'mix') return mixResult(config, area, keepOuts);

  const { fit: gridFit, isRotated } = placementMode === 'manual'
    ? chooseManualFit(config, effectiveW, effectiveH)
    : chooseAutoFit(config, effectiveW, effectiveH, area, keepOuts);
  const grid = gridPlacements(area, gridFit.cols, gridFit.rows, gridFit.partW, gridFit.partH, gap, keepOuts);
  // 금지구역에 걸린 칸은 수량에서 뺌
  const fit = { ...gridFit, count: grid.placements.length };

  const usedW = usedLength(fit.cols, fit.partW, gap);
  const usedH = usedLength(fit.rows, fit.partH, gap);
  const remainingW = Math.max(0, effectiveW - usedW);
  const remainingH = Math.max(0, effectiveH - usedH);
  const overflowW = Math.max(0, usedW - effectiveW);
  const overflowH = Math.max(0, usedH - effectiveH);
  const { efficiency, processEfficiency } = yields(fit.count * partW * partH, panelW, panelH, effectiveW, effectiveH);

  // D-05: 높은 수율을 '주의'로 판정하지 않음. 주의(warning)는 검증 경고가 있을 때 App에서 지정한다.
  const status = fit.count === 0 || effectiveW <= 0 || effectiveH <= 0 || overflowW > 0 || overflowH > 0
    ? 'impossible'
    : 'ok';
  return {
    fit,
    usedW,
    usedH,
    remainingW,
    remainingH,
    overflowW,
    overflowH,
    effectiveW,
    effectiveH,
    efficiency,
    processEfficiency,
    isRotated,
    status,
    placements: grid.placements,
    excludedCount: grid.excluded,
    layoutLabel: `${fit.cols} x ${fit.rows}`
  };
}

function yields(partArea: number, panelW: number, panelH: number, effectiveW: number, effectiveH: number) {
  return {
    efficiency: panelW > 0 && panelH > 0 ? (partArea / (panelW * panelH)) * 100 : 0,
    processEfficiency: effectiveW > 0 && effectiveH > 0 ? (partArea / (effectiveW * effectiveH)) * 100 : 0
  };
}

/** 놓인 제품들이 차지한 범위(유효영역 왼쪽 위 기준) */
function extent(placements: Placement[], area: Area) {
  const right = placements.reduce((m, p) => Math.max(m, p.x + p.w), area.x);
  const bottom = placements.reduce((m, p) => Math.max(m, p.y + p.h), area.y);
  return { usedW: right - area.x, usedH: bottom - area.y };
}

/** F-27: 자유 배치(한 장씩 놓은 제품) */
function freeResult(config: PanelConfig, area: Area, keepOuts: KeepOut[]): YieldResult {
  const placements = checkFreeParts(config.freeParts ?? [], config.partW, config.partH, config.gap, area, keepOuts);
  const invalidCount = placements.filter((p) => p.invalid).length;
  const count = placements.length;
  const { usedW, usedH } = extent(placements, area);
  const { efficiency, processEfficiency } = yields(count * config.partW * config.partH, config.panelW, config.panelH, area.w, area.h);
  return {
    fit: { cols: 0, rows: 0, count, partW: config.partW, partH: config.partH },
    usedW,
    usedH,
    remainingW: Math.max(0, area.w - usedW),
    remainingH: Math.max(0, area.h - usedH),
    overflowW: 0,
    overflowH: 0,
    effectiveW: area.w,
    effectiveH: area.h,
    efficiency,
    processEfficiency,
    isRotated: false,
    status: count === 0 || invalidCount > 0 || area.w <= 0 || area.h <= 0 ? 'impossible' : 'ok',
    placements,
    excludedCount: 0,
    layoutLabel: `자유 ${count}장`,
    invalidCount
  };
}

/** F-20: 혼합 배치(여러 제품을 한 원판에) */
function mixResult(config: PanelConfig, area: Area, keepOuts: KeepOut[]): YieldResult {
  const items = (config.mixItems ?? []).filter((item) => item.partW > 0 && item.partH > 0);
  const { placements, counts } = area.w > 0 && area.h > 0
    ? packMix(items, area, config.gap, keepOuts, config.rotateMode !== '90', config.rotateMode !== '0')
    : { placements: [], counts: items.map(() => 0) };
  const count = placements.length;
  const partArea = placements.reduce((sum, p) => sum + p.w * p.h, 0);
  const { usedW, usedH } = extent(placements, area);
  const { efficiency, processEfficiency } = yields(partArea, config.panelW, config.panelH, area.w, area.h);
  const mix = items.map((item, i) => ({ name: item.name, partW: item.partW, partH: item.partH, target: item.qty, count: counts[i] }));
  const short = mix.some((line) => line.target > 0 && line.count < line.target);
  return {
    fit: { cols: 0, rows: 0, count, partW: items[0]?.partW ?? config.partW, partH: items[0]?.partH ?? config.partH },
    usedW,
    usedH,
    remainingW: Math.max(0, area.w - usedW),
    remainingH: Math.max(0, area.h - usedH),
    overflowW: 0,
    overflowH: 0,
    effectiveW: area.w,
    effectiveH: area.h,
    efficiency,
    processEfficiency,
    isRotated: false,
    // 목표 수량을 못 채우면 '주의 필요'
    status: count === 0 ? 'impossible' : short ? 'warning' : 'ok',
    placements,
    excludedCount: 0,
    layoutLabel: `혼합 ${mix.filter((line) => line.count > 0).length}종`,
    mix
  };
}

export function calculateOptimizationGuide(config: PanelConfig, searchRange = 100): OptimizationGuide {
  const base = calculateYield(config);
  const baseCount = base.fit.count;
  // D-09: inch 모드에서는 0.01 inch(0.254 mm) 단위로 찾아 inch 사용자에게 맞는 값을 제안
  const step = config.unit === 'inch' ? 0.254 : 1;
  const steps = Math.ceil(searchRange / step);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const find = (field: 'partW' | 'partH', direction: -1 | 1) => {
    for (let i = 1; i <= steps; i += 1) {
      const nextValue = round(config[field] + i * step * direction);
      if (nextValue < 10) continue;
      const result = calculateYield({ ...config, [field]: nextValue });
      if (direction === -1 && result.fit.count > baseCount) {
        return { value: nextValue, delta: round(-i * step), count: result.fit.count, rotates: result.isRotated !== base.isRotated };
      }
      if (direction === 1 && result.fit.count < baseCount) {
        // B-01(속성 테스트로 발견): 0.001 단위 반올림이 현재 값보다 작아지면 수량이 오히려 늘어
        // "수량 유지" 안내가 틀렸음. 내림 후 현재 값 이상으로 고정하고, 수량도 실제 계산값을 씀
        const floor = (value: number) => Math.floor(value * 1000) / 1000;
        const safeValue = i === 1 ? config[field] : Math.max(config[field], floor(config[field] + (i - 1) * step));
        const safe = calculateYield({ ...config, [field]: safeValue });
        return { value: safeValue, delta: round(safeValue - config[field]), count: safe.fit.count, rotates: safe.isRotated !== base.isRotated };
      }
    }
    return null;
  };

  return {
    widthAdd: find('partW', -1),
    widthLimit: find('partW', 1),
    heightAdd: find('partH', -1),
    heightLimit: find('partH', 1)
  };
}

export function presetToPanel(preset: PanelConfig['panelPreset']) {
  if (preset === '1000x1000') return { panelW: 1000, panelH: 1000 };
  if (preset === '1200x1000') return { panelW: 1200, panelH: 1000 };
  return null;
}

export function rotateLabel(mode: RotateMode, isRotated: boolean) {
  if (mode === 'auto') return isRotated ? '자동: 90도 선택' : '자동: 정방향 선택';
  return mode === '90' ? '90도 고정' : '정방향 고정';
}
