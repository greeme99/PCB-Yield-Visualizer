import { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasView } from './components/canvas/CanvasView';
import { ConfigPanel } from './components/forms/ConfigPanel';
import { OptimizationGuidePanel } from './components/guides/OptimizationGuidePanel';
import { Header } from './components/layout/Header';
import { HelpDialog } from './components/layout/HelpDialog';
import { SidePanelTabs, type SideTab } from './components/layout/SidePanelTabs';
import { StatusStrip } from './components/layout/StatusStrip';
import { Glossary } from './components/results/Glossary';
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
  const [sideTab, setSideTab] = useState<SideTab>('guide');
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
      <Header
        config={config}
        isRotated={result.isRotated}
        theme={theme}
        onThemeChange={setTheme}
        onHelp={() => setHelpOpen(true)}
        onExport={() => downloadCanvasPng(canvasRef.current)}
      />
      <StatusStrip config={config} result={result} />
      {/* 3단 레이아웃: 입력(왼쪽) · 캔버스(가운데) · 판정 패널(오른쪽) */}
      <main className="layout-grid">
        <aside className="sidebar" aria-label="입력">
          <ConfigPanel
            config={config}
            issues={issues}
            placementMode={placementMode}
            onChange={setConfig}
            onPlacementModeChange={setPlacementMode}
            onReset={resetConfig}
            onSavePreset={(name) => {
              savePreset(name);
              if (name.trim()) setSideTab('history');
            }}
          />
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
        <aside className="sidebar side-panel" aria-label="판정 패널">
          <ResultSummary config={config} result={result} />
          <SidePanelTabs active={sideTab} onChange={setSideTab}>
            {sideTab === 'guide' && (
              <OptimizationGuidePanel guide={guide} config={config} blocked={blocked} rotated={result.isRotated} currentCount={result.fit.count} onApply={setConfig} />
            )}
            {sideTab === 'history' && <HistoryPresetPanel history={history} presets={presets} onApply={applyConfig} />}
            {sideTab === 'glossary' && <Glossary />}
          </SidePanelTabs>
        </aside>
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
