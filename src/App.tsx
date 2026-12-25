import { useEffect, useMemo, useRef, useState } from 'react';
import { CanvasView } from './components/canvas/CanvasView';
import { ConfigPanel } from './components/forms/ConfigPanel';
import { OptimizationGuidePanel } from './components/guides/OptimizationGuidePanel';
import { Header } from './components/layout/Header';
import { HelpDialog } from './components/layout/HelpDialog';
import { SidePanelTabs, type SideTab } from './components/layout/SidePanelTabs';
import { StatusStrip } from './components/layout/StatusStrip';
import { Glossary } from './components/results/Glossary';
import { ManualPage } from './components/guides/ManualPage';
import { PlaybookPage } from './components/guides/PlaybookPage';
import { DEFAULT_CONFIG } from './features/yield-calc/calculate';
import type { PlaybookScenario } from './guides/playbooks';
import { HistoryPresetPanel } from './components/results/HistoryPresetPanel';
import { ComparePanel } from './components/results/ComparePanel';
import { ExportSharePanel } from './components/forms/ExportSharePanel';
import { fromShareQuery } from './services/export/share';
import { ResultSummary } from './components/results/ResultSummary';
import { calculateOptimizationGuide, calculateYield } from './features/yield-calc/calculate';
import { hasBlockingIssue, validateConfig } from './features/validation/validate';
import { applyValidation } from './features/yield-calc/evaluate';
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
    compareA,
    products,
    pinCompareA,
    clearCompareA,
    addProduct,
    removeProduct,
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
  // F-31: 공유 링크(?w=..&h=..)로 열면 그 조건을 적용하고, 주소에서 조건을 지워 새로고침 때 다시 덮어쓰지 않게 함
  useEffect(() => {
    const shared = fromShareQuery(window.location.search);
    if (!shared) return;
    applyConfig(shared.config, shared.placementMode);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
  }, [applyConfig]);
  const [sideTab, setSideTab] = useState<SideTab>('guide');
  // 상단 메뉴: 분석 / 플레이북 / 사용설명서 (주소 #playbook, #manual 과 동기화)
  const [view, setView] = useState<AppView>(() => viewFromHash());
  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const changeView = (next: AppView) => {
    setView(next);
    const hash = next === 'analysis' ? '' : `#${next}`;
    if (window.location.hash !== hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
    window.scrollTo(0, 0);
  };
  /** 가이드의 메뉴 경로 링크: 분석 화면으로 가서 해당 요소에 포커스(탭이면 선택) */
  const goTo = (focus?: string) => {
    changeView('analysis');
    if (!focus) return;
    window.setTimeout(() => {
      const el = document.getElementById(focus);
      if (!el) return;
      if (el.getAttribute('role') === 'tab') el.click();
      el.scrollIntoView({ block: 'center' });
      el.focus();
    }, 50);
  };
  const openDemo = (scenario: PlaybookScenario) => {
    applyConfig({ ...DEFAULT_CONFIG, ...scenario.demo.config }, scenario.demo.placementMode ?? 'auto');
    goTo(scenario.path[scenario.path.length - 1]?.focus ?? scenario.path[0]?.focus);
  };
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
        view={view}
        onViewChange={changeView}
        onHelp={() => setHelpOpen(true)}
        onExport={() => downloadCanvasPng(canvasRef.current)}
      />
      {view === 'playbook' && <PlaybookPage onOpenDemo={openDemo} onGo={goTo} />}
      {view === 'manual' && <ManualPage onGo={goTo} />}
      {view === 'analysis' && <>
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
          <ExportSharePanel
            config={config}
            placementMode={placementMode}
            result={result}
            guide={guide}
            onLoad={(setup) => applyConfig(setup.config, setup.placementMode)}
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
            {sideTab === 'compare' && (
              <ComparePanel
                config={config}
                placementMode={placementMode}
                compareA={compareA}
                products={products}
                onPinA={pinCompareA}
                onClearA={clearCompareA}
                onApply={applyConfig}
                onAddProduct={addProduct}
                onRemoveProduct={removeProduct}
              />
            )}
            {sideTab === 'glossary' && <Glossary />}
          </SidePanelTabs>
        </aside>
      </main>
      </>}
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

export type AppView = 'analysis' | 'playbook' | 'manual';

function viewFromHash(): AppView {
  const hash = typeof window === 'undefined' ? '' : window.location.hash.replace('#', '');
  return hash === 'playbook' || hash === 'manual' ? hash : 'analysis';
}
