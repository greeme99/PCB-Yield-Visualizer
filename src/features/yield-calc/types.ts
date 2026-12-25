export type PanelPreset = '1000x1000' | '1200x1000' | 'custom';
export type RotateMode = 'auto' | '0' | '90';
export type ThemeMode = 'light' | 'dark' | 'blueGray';
export type PlacementMode = 'auto' | 'manual';
export type UnitMode = 'mm' | 'inch';
/** F-21: 외곽 여백을 네 변 같게(uniform) 또는 변마다 따로(custom) */
export type MarginMode = 'uniform' | 'custom';

export interface PanelConfig {
  panelPreset: PanelPreset;
  panelW: number;
  panelH: number;
  partW: number;
  partH: number;
  borderLoss: number;
  gap: number;
  manualCols: number;
  manualRows: number;
  rotateMode: RotateMode;
  unit: UnitMode;
  marginMode: MarginMode;
  /** marginMode가 custom일 때 쓰는 변별 여백(mm) */
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FitResult {
  cols: number;
  rows: number;
  count: number;
  partW: number;
  partH: number;
}

export interface YieldResult {
  fit: FitResult;
  usedW: number;
  usedH: number;
  remainingW: number;
  remainingH: number;
  overflowW: number;
  overflowH: number;
  effectiveW: number;
  effectiveH: number;
  efficiency: number;
  processEfficiency: number;
  isRotated: boolean;
  status: 'ok' | 'warning' | 'impossible';
}

export interface OptimizationItem {
  value: number;
  delta: number;
  count: number;
  /** 이 값으로 바꾸면 자동 회전 방향이 바뀌는지 여부 */
  rotates?: boolean;
}

export interface OptimizationGuide {
  widthAdd: OptimizationItem | null;
  widthLimit: OptimizationItem | null;
  heightAdd: OptimizationItem | null;
  heightLimit: OptimizationItem | null;
}
