import { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasView } from './components/canvas/CanvasView';
import { Legend } from './components/common/Legend';
import { ConfigPanel } from './components/forms/ConfigPanel';
import { OptimizationGuidePanel } from './components/guides/OptimizationGuidePanel';
import { Header } from './components/layout/Header';
import { HelpDialog } from './components/layout/HelpDialog';
import { HistoryPresetPanel } from './components/results/HistoryPresetPanel';
import { ResultSummary } from './components/results/ResultSummary';
import { calculateOptimizationGuide, calculateYield } from './features/yield-calc/calculate';
import { hasBlockingIssue, validateConfig, type ValidationIssue } from './features/validation/validate';
import type { YieldResult } from './features/yield-calc/types';
import { downloadCanvasPng } from './services/export/png';
import { useAppStore } from './stores/appStore';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const {
    config,
    theme,
    placementMode,
    zoom,
    mousePoint,
    history,
    presets,
    setConfig,
    setTheme,
    setPlacementMode,
    setZoom,
    setMousePoint,
    resetConfig,
    addHistory,
    savePreset,
    applyConfig
  } = useAppStore();

  const [helpOpen, setHelpOpen] = useState(false);
  const issues = useMemo(() => validateConfig(config), [config]);
  const blocked = hasBlockingIssue(issues);
  // D-01: 입력 오류가 있으면 계산 결과를 쓰지 않고 '배치 불가'로 처리
  // D-05: '주의 필요'는 수율이 아니라 검증 경고가 있을 때만 표시
  const result = useMemo(() => applyValidation(calculateYield(config, placementMode), issues), [config, placementMode, issues]);
  const guide = useMemo(() => calculateOptimizationGuide(config), [config]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    // D-06: 오류 상태는 이력에 남기지 않음(같은 조건 중복은 store에서 걸러냄)
    if (blocked) return undefined;
    const handle = window.setTimeout(() => addHistory(), 700);
    return () => window.clearTimeout(handle);
  }, [config, placementMode, blocked, addHistory]);

  return (
    <div className="app-shell">
      <Header theme={theme} onThemeChange={setTheme} onHelp={() => setHelpOpen(true)} onExport={() => downloadCanvasPng(canvasRef.current)} />
      <main className="layout-grid">
        <aside className="sidebar">
          <ConfigPanel
            config={config}
            issues={issues}
            zoom={zoom}
            placementMode={placementMode}
            onChange={setConfig}
            onPlacementModeChange={setPlacementMode}
            onZoomChange={setZoom}
            onReset={resetConfig}
            onSavePreset={savePreset}
          />
          <ResultSummary config={config} result={result} />
          <OptimizationGuidePanel guide={guide} config={config} blocked={blocked} rotated={result.isRotated} onApply={setConfig} />
          <Legend />
          <HistoryPresetPanel history={history} presets={presets} onApply={applyConfig} />
        </aside>
        <CanvasView
          config={config}
          result={result}
          zoom={zoom}
          placementMode={placementMode}
          theme={theme}
          mousePoint={mousePoint}
          onZoomChange={setZoom}
          onPlacementModeChange={setPlacementMode}
          onMousePointChange={setMousePoint}
          onCanvasReady={(canvas) => { canvasRef.current = canvas; }}
        />
      </main>
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

function applyValidation(result: YieldResult, issues: ValidationIssue[]): YieldResult {
  if (hasBlockingIssue(issues)) {
    const fit = { ...result.fit, cols: 0, rows: 0, count: 0 };
    return { ...result, fit, usedW: 0, usedH: 0, remainingW: 0, remainingH: 0, overflowW: 0, overflowH: 0, efficiency: 0, processEfficiency: 0, status: 'impossible' };
  }
  if (result.status === 'ok' && issues.some((issue) => issue.severity === 'warning')) {
    return { ...result, status: 'warning' };
  }
  return result;
}
