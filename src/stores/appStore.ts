import { create } from 'zustand';
import { calculateYield, DEFAULT_CONFIG, presetToPanel } from '../features/yield-calc/calculate';
import type { PanelConfig, PlacementMode, ThemeMode } from '../features/yield-calc/types';
import {
  clearConfig,
  loadConfig,
  loadHistory,
  loadPresets,
  loadTheme,
  saveConfig,
  saveHistory,
  savePresets,
  saveTheme,
  type SavedPreset,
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
  setConfig: (patch: Partial<PanelConfig>) => void;
  setTheme: (theme: ThemeMode) => void;
  setPlacementMode: (mode: PlacementMode) => void;
  setZoom: (zoom: number) => void;
  setMousePoint: (point: { x: number; y: number }) => void;
  resetConfig: () => void;
  addHistory: () => void;
  savePreset: (name: string) => void;
  applyConfig: (config: PanelConfig, placementMode?: PlacementMode) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  config: typeof localStorage === 'undefined' ? DEFAULT_CONFIG : loadConfig(),
  theme: typeof localStorage === 'undefined' ? 'light' : loadTheme(),
  placementMode: 'auto',
  zoom: 1,
  mousePoint: { x: 0, y: 0 },
  history: typeof localStorage === 'undefined' ? [] : loadHistory(),
  presets: typeof localStorage === 'undefined' ? [] : loadPresets(),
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
  applyConfig: (config, placementMode) => {
    saveConfig(config);
    set(placementMode ? { config, placementMode } : { config });
  }
}));
