export type PanelPreset = '1000x1000' | '1200x1000' | 'custom';
export type RotateMode = 'auto' | '0' | '90';
export type ThemeMode = 'light' | 'dark' | 'blueGray';
/** auto 자동 최적 · manual 수동 고정(가로×세로) · free 자유 배치(한 장씩) · mix 혼합 배치(여러 제품) */
export type PlacementMode = 'auto' | 'manual' | 'free' | 'mix';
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
  /** 원판 안쪽 금지구역(원판 왼쪽 위 기준 mm). 제품은 이 구역과 GAP만큼 떨어져야 함 */
  keepOuts: KeepOut[];
  /** 자유 배치로 놓은 제품(원판 왼쪽 위 기준 mm) */
  freeParts: FreePart[];
  /** 혼합 배치 제품 목록. 목록 순서가 우선순위 */
  mixItems: MixItem[];
}

export interface KeepOut {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FreePart {
  x: number;
  y: number;
  /** true면 90도 회전(가로·세로 바꿈) */
  rotated: boolean;
}

export interface MixItem {
  name: string;
  partW: number;
  partH: number;
  /** 목표 수량. 0이면 남는 자리에 최대한 */
  qty: number;
}

/** 원판 위에 놓인 제품 한 장(원판 왼쪽 위 기준 mm) */
export interface Placement {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 혼합 배치에서 몇 번째 제품인지 */
  item?: number;
  /** 자유 배치에서 겹치거나 영역 밖인 제품 */
  invalid?: boolean;
}

export interface MixLine {
  name: string;
  partW: number;
  partH: number;
  target: number;
  count: number;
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
  /** 실제로 놓인 제품 위치(금지구역에 걸린 칸은 빠짐) */
  placements: Placement[];
  /** 금지구역 때문에 빠진 칸 수(자동·수동 배열) */
  excludedCount: number;
  /** 배열 표시: "4 x 4", "자유 15장", "혼합 2종" */
  layoutLabel: string;
  /** 혼합 배치 제품별 결과 */
  mix?: MixLine[];
  /** 자유 배치에서 겹치거나 영역 밖인 제품 수 */
  invalidCount?: number;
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
