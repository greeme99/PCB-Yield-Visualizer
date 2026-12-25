import { create } from 'zustand';
import { calculateYield, DEFAULT_CONFIG, getMargins, presetToPanel } from '../features/yield-calc/calculate';
import { activeKeepOuts, effectiveArea, freePartRect, snapFreePart, twoBlockFill } from '../features/yield-calc/layout';
import type { PanelConfig, PlacementMode, ThemeMode } from '../features/yield-calc/types';
import {
  clearConfig,
  loadConfig,
  loadHistory,
  loadPresets,
  loadProducts,
  loadTheme,
  saveConfig,
  saveHistory,
  savePresets,
  saveProducts,
  saveTheme,
  type SavedPreset,
  type SavedProduct,
  type SavedRun
} from '../features/persistence/storage';

interface AppState {
  config: PanelConfig;
  theme: ThemeMode;
  placementMode: PlacementMode;
  zoom: number;
  mousePoint: { x: number; y: number };
  history: SavedRun[];
  presets: SavedPreset[];
  /** F-29: 비교 기준으로 고정한 조건 A */
  compareA: { config: PanelConfig; placementMode: PlacementMode } | null;
  /** F-19: 비교용 제품 목록(최대 8개) */
  products: SavedProduct[];
  /** 자유 배치에서 새로 놓을 제품 방향 */
  freeRotated: boolean;
  setConfig: (patch: Partial<PanelConfig>) => void;
  setTheme: (theme: ThemeMode) => void;
  setPlacementMode: (mode: PlacementMode) => void;
  setZoom: (zoom: number) => void;
  setMousePoint: (point: { x: number; y: number }) => void;
  resetConfig: () => void;
  addHistory: () => void;
  savePreset: (name: string) => void;
  applyConfig: (config: PanelConfig, placementMode?: PlacementMode) => void;
  pinCompareA: () => void;
  clearCompareA: () => void;
  addProduct: (product: Omit<SavedProduct, 'id'>) => void;
  removeProduct: (id: string) => void;
  setFreeRotated: (rotated: boolean) => void;
  /** 자유 배치: 누른 자리(원판 mm)에 놓거나, 제품 위면 지움 */
  freeClick: (point: { x: number; y: number }) => 'added' | 'removed' | 'blocked';
  /** 자유 배치: 자동 격자 배치를 출발점으로 가져옴 */
  freeFromGrid: () => void;
  /** 자유 배치: 정방향·90도 두 블록으로 최대한 채움 */
  freeFillMax: () => void;
  freeClear: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  config: typeof localStorage === 'undefined' ? DEFAULT_CONFIG : loadConfig(),
  theme: typeof localStorage === 'undefined' ? 'light' : loadTheme(),
  placementMode: 'auto',
  zoom: 1,
  mousePoint: { x: 0, y: 0 },
  history: typeof localStorage === 'undefined' ? [] : loadHistory(),
  presets: typeof localStorage === 'undefined' ? [] : loadPresets(),
  compareA: null,
  products: typeof localStorage === 'undefined' ? [] : loadProducts(),
  freeRotated: false,
  setConfig: (patch) => set((state) => {
    const nextConfig = { ...state.config, ...patch };
    const panel = patch.panelPreset ? presetToPanel(patch.panelPreset) : null;
    const withPreset = panel ? { ...nextConfig, ...panel } : nextConfig;
    saveConfig(withPreset);
    return { config: withPreset };
  }),
  setTheme: (theme) => {
    saveTheme(theme);
    set({ theme });
  },
  setPlacementMode: (placementMode) => set({ placementMode }),
  setZoom: (zoom) => set({ zoom: Math.max(0.5, Math.min(3, zoom)) }),
  setMousePoint: (mousePoint) => set({ mousePoint }),
  resetConfig: () => {
    clearConfig();
    saveConfig(DEFAULT_CONFIG);
    // X-02: 초기화는 배열 방식도 기본(자동)으로 되돌림
    set({ config: DEFAULT_CONFIG, zoom: 1, placementMode: 'auto' });
  },
  addHistory: () => {
    const { config, history, placementMode } = get();
    // D-06: 직전 이력과 조건이 같으면(새로고침·재적용 등) 다시 쌓지 않음
    const latest = history[0];
    if (latest && JSON.stringify(latest.config) === JSON.stringify(config) && (latest.placementMode ?? 'auto') === placementMode) return;
    const result = calculateYield(config, placementMode);
    const next = [{
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      config,
      count: result.fit.count,
      // X-01: 배치 불가(수동 배열 초과 등)는 수율을 남기지 않음
      efficiency: result.status === 'impossible' ? 0 : result.efficiency,
      impossible: result.status === 'impossible',
      placementMode
    }, ...history].slice(0, 8);
    saveHistory(next);
    set({ history: next });
  },
  savePreset: (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    // X-03: 배열 방식도 함께 저장
    const next = [{ id: crypto.randomUUID(), name: trimmed, config: get().config, placementMode: get().placementMode }, ...get().presets].slice(0, 10);
    savePresets(next);
    set({ presets: next });
  },
  applyConfig: (incoming, placementMode) => {
    // 예전 이력·프리셋·공유 파일에는 새 항목(여백 등)이 없을 수 있어 기본값으로 채움
    const config = { ...DEFAULT_CONFIG, ...incoming };
    saveConfig(config);
    set(placementMode ? { config, placementMode } : { config });
  },
  pinCompareA: () => set({ compareA: { config: get().config, placementMode: get().placementMode } }),
  clearCompareA: () => set({ compareA: null }),
  addProduct: (product) => {
    const name = product.name.trim();
    if (!name || !(product.partW >= 10) || !(product.partH >= 10)) return;
    const next = [...get().products, { ...product, name, id: crypto.randomUUID() }].slice(0, 8);
    saveProducts(next);
    set({ products: next });
  },
  setFreeRotated: (freeRotated) => set({ freeRotated }),
  freeClick: (point) => {
    const { config, freeRotated, setConfig } = get();
    const parts = config.freeParts ?? [];
    const hit = parts.findIndex((p) => {
      const r = freePartRect(p, config.partW, config.partH);
      return point.x >= r.x && point.x <= r.x + r.w && point.y >= r.y && point.y <= r.y + r.h;
    });
    if (hit >= 0) {
      setConfig({ freeParts: parts.filter((_, i) => i !== hit) });
      return 'removed';
    }
    const area = effectiveArea(config.panelW, config.panelH, getMargins(config));
    const others = parts.map((p) => freePartRect(p, config.partW, config.partH));
    const spot = snapFreePart(point, freeRotated, config.partW, config.partH, config.gap, area, activeKeepOuts(config.keepOuts, area), others);
    if (!spot) return 'blocked';
    setConfig({ freeParts: [...parts, spot] });
    return 'added';
  },
  freeFromGrid: () => {
    const { config, setConfig } = get();
    const grid = calculateYield(config, 'auto');
    setConfig({ freeParts: grid.placements.map((p) => ({ x: p.x, y: p.y, rotated: grid.isRotated })) });
  },
  freeFillMax: () => {
    const { config, setConfig } = get();
    const area = effectiveArea(config.panelW, config.panelH, getMargins(config));
    const allowRotate = config.rotateMode === 'auto';
    const keepOuts = activeKeepOuts(config.keepOuts, area);
    let parts = twoBlockFill(area, config.partW, config.partH, config.gap, keepOuts, allowRotate);
    if (config.rotateMode === '90') parts = twoBlockFill(area, config.partH, config.partW, config.gap, keepOuts, false).map((p) => ({ ...p, rotated: true }));
    setConfig({ freeParts: parts });
  },
  freeClear: () => get().setConfig({ freeParts: [] }),
  removeProduct: (id) => {
    const next = get().products.filter((item) => item.id !== id);
    saveProducts(next);
    set({ products: next });
  }
}));
