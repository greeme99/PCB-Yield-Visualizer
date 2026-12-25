import { Layers, Maximize2, Minus, Move, Plus, RotateCcw } from 'lucide-react';
import { Legend } from '../common/Legend';
import { useEffect, useRef, useState } from 'react';
import { canvasToPanelMm, renderLayout, type ViewSize } from './canvasRenderer';
import { formatLength } from '../../features/yield-calc/units';
import { getMargins } from '../../features/yield-calc/calculate';
import { activeKeepOuts, effectiveArea, freePartRect, snapFreePart } from '../../features/yield-calc/layout';
import type { PanelConfig, PlacementMode, ThemeMode, YieldResult } from '../../features/yield-calc/types';

interface Props {
  config: PanelConfig;
  result: YieldResult;
  zoom: number;
  placementMode: PlacementMode;
  theme: ThemeMode;
  mousePoint: { x: number; y: number };
  onZoomChange: (zoom: number) => void;
  onPlacementModeChange: (mode: PlacementMode) => void;
  onMousePointChange: (point: { x: number; y: number }) => void;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
  /** 자유 배치: 놓을 방향(90도면 true) */
  freeRotated?: boolean;
  /** 자유 배치: 캔버스를 누른 위치(원판 mm) */
  onFreeClick?: (point: { x: number; y: number }) => void;
}

export function CanvasView(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  // D-11: 마우스가 캔버스 밖이면 수동 미리보기 박스를 (0,0)에 그리지 않음
  const [hovering, setHovering] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  // 가운데 캔버스 영역 크기를 따라가 100% 배율에서 원판 전체가 한 화면에 보이도록 함
  const [view, setView] = useState<ViewSize | undefined>(undefined);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const update = () => {
      const next = { width: Math.round(el.clientWidth - 44), height: Math.round(el.clientHeight - 44) };
      setView((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const panelPoint = canvasToPanelMm(props.config, props.zoom, props.mousePoint, view);
  const panStart = useRef({ x: 0, y: 0, left: 0, top: 0 });
  const downAt = useRef({ x: 0, y: 0 });
  // F-26: 수동 모드 미리보기 — 마우스 위치에 제품 한 장을 놓을 수 있는지와 경계까지 남는 여유
  const margins = getMargins(props.config);
  const preview = (() => {
    if (props.placementMode !== 'manual' || !hovering) return null;
    const x = panelPoint.x - margins.left;
    const y = panelPoint.y - margins.top;
    const right = props.result.effectiveW - (x + props.result.fit.partW);
    const bottom = props.result.effectiveH - (y + props.result.fit.partH);
    return { ok: x >= 0 && y >= 0 && right >= 0 && bottom >= 0, right, bottom };
  })();
  // F-27: 자유 배치 미리보기 — 가장자리·이웃 제품에 맞춰 붙인 자리
  const ghost = (() => {
    if (props.placementMode !== 'free' || !hovering) return null;
    const area = effectiveArea(props.config.panelW, props.config.panelH, margins);
    const others = props.result.placements;
    const onPart = others.some((o) => panelPoint.x >= o.x && panelPoint.x <= o.x + o.w && panelPoint.y >= o.y && panelPoint.y <= o.y + o.h);
    if (onPart) return null;
    const spot = snapFreePart(panelPoint, !!props.freeRotated, props.config.partW, props.config.partH, props.config.gap, area, activeKeepOuts(props.config.keepOuts, area), others);
    const rect = freePartRect(spot ?? { x: Math.floor(panelPoint.x), y: Math.floor(panelPoint.y), rotated: !!props.freeRotated }, props.config.partW, props.config.partH);
    return { ...rect, ok: !!spot };
  })();

  useEffect(() => {
    if (!canvasRef.current) return;
    renderLayout({ canvas: canvasRef.current, ...props, view, mousePoint: hovering ? props.mousePoint : null, ghost });
    props.onCanvasReady(canvasRef.current);
  }, [props.config, props.result, props.zoom, props.placementMode, props.mousePoint, props.theme, hovering, view, props.freeRotated]);

  const fitView = () => {
    props.onZoomChange(1);
    requestAnimationFrame(() => {
      if (!viewportRef.current) return;
      viewportRef.current.scrollLeft = (viewportRef.current.scrollWidth - viewportRef.current.clientWidth) / 2;
      viewportRef.current.scrollTop = 0;
    });
  };

  return (
    <section className="canvas-shell">
      <div
        className="canvas-viewport"
        ref={viewportRef}
        tabIndex={0}
        role="region"
        aria-label="패널 배치 캔버스"
        onKeyDown={(event) => {
          // 키보드로도 확대·축소(+, -)와 100% 복귀(0)
          if (event.key === '+' || event.key === '=') props.onZoomChange(props.zoom + 0.1);
          if (event.key === '-') props.onZoomChange(props.zoom - 0.1);
          if (event.key === '0') props.onZoomChange(1);
        }}
        onWheel={(event) => {
          event.preventDefault();
          props.onZoomChange(props.zoom + (event.deltaY < 0 ? 0.1 : -0.1));
        }}
        onMouseDown={(event) => {
          if (!viewportRef.current || event.button !== 0) return;
          setIsPanning(true);
          downAt.current = { x: event.clientX, y: event.clientY };
          panStart.current = { x: event.clientX, y: event.clientY, left: viewportRef.current.scrollLeft, top: viewportRef.current.scrollTop };
        }}
        onMouseMove={(event) => {
          const canvas = canvasRef.current;
          const viewport = viewportRef.current;
          if (!canvas || !viewport) return;
          if (isPanning) {
            viewport.scrollLeft = panStart.current.left - (event.clientX - panStart.current.x);
            viewport.scrollTop = panStart.current.top - (event.clientY - panStart.current.y);
          }
          const rect = canvas.getBoundingClientRect();
          props.onMousePointChange({ x: event.clientX - rect.left, y: event.clientY - rect.top });
        }}
        onMouseEnter={() => setHovering(true)}
        onMouseUp={(event) => {
          setIsPanning(false);
          // 자유 배치: 끌지 않고 누르면 그 자리에 놓거나(빈 곳) 지움(제품 위)
          const moved = Math.abs(event.clientX - downAt.current.x) + Math.abs(event.clientY - downAt.current.y);
          if (props.placementMode === 'free' && moved < 5 && props.onFreeClick && canvasRef.current) {
            // 마우스 이동 이벤트를 기다리지 않고 누른 위치에서 바로 계산
            const rect = canvasRef.current.getBoundingClientRect();
            props.onFreeClick(canvasToPanelMm(props.config, props.zoom, { x: event.clientX - rect.left, y: event.clientY - rect.top }, view));
          }
        }}
        onMouseLeave={() => {
          setIsPanning(false);
          setHovering(false);
        }}
      >
        <div className="canvas-inner">
          <canvas ref={canvasRef} />
        </div>
      </div>
      {/* 캔버스 하단 플로팅 툴바: 보기·배율·배열 방식·범례 */}
      <div className="canvas-toolbar floating-toolbar" onMouseDown={(event) => event.stopPropagation()}>
        <div className="toolbar">
          <button className="icon-button" title="전체 보기" aria-label="전체 보기" onClick={fitView}><Maximize2 size={16} /></button>
          <button className="icon-button" title="100% 보기" aria-label="100% 보기" onClick={() => props.onZoomChange(1)}><RotateCcw size={16} /></button>
          <button className="icon-button" title="축소" aria-label="축소" onClick={() => props.onZoomChange(props.zoom - 0.1)}><Minus size={16} /></button>
          <label className="zoom-control">
            <span className="mini-label">배율 {Math.round(props.zoom * 100)}%</span>
            <input
              className="zoom-slider"
              type="range"
              min={50}
              max={300}
              step={10}
              value={Math.round(props.zoom * 100)}
              onChange={(event) => props.onZoomChange(Number(event.target.value) / 100)}
            />
          </label>
          <button className="icon-button" title="확대" aria-label="확대" onClick={() => props.onZoomChange(props.zoom + 0.1)}><Plus size={16} /></button>
        </div>
        <label className="mode-select">
          <Move size={14} aria-hidden="true" />
          <span className="sr-only">캔버스 배열 방식</span>
          <select className="select compact" value={props.placementMode} onChange={(event) => props.onPlacementModeChange(event.target.value as PlacementMode)}>
            <option value="auto">자동</option>
            <option value="manual">수동</option>
            <option value="free">자유</option>
            <option value="mix">혼합</option>
          </select>
        </label>
        <div className="legend-toggle">
          <button className={`button ${legendOpen ? 'active' : ''}`} aria-expanded={legendOpen} onClick={() => setLegendOpen((open) => !open)}>
            <Layers size={14} />
            범례
          </button>
          {legendOpen && (
            <div className="legend-popover">
              <Legend />
            </div>
          )}
        </div>
      </div>
      <div className="statusbar">
        <span>Zoom {Math.round(props.zoom * 100)}%</span>
        <span>좌표 {hovering ? `${formatLength(panelPoint.x, props.config.unit, { compact: true })}, ${formatLength(panelPoint.y, props.config.unit, { compact: true })}` : '—'}</span>
        <span>{props.result.status === 'impossible' && props.result.fit.count === 0 ? '배치 불가' : props.result.layoutLabel} · {formatLength(props.result.usedW, props.config.unit)} x {formatLength(props.result.usedH, props.config.unit)}</span>
        {props.placementMode === 'free' && hovering && (
          <span className={ghost?.ok ? 'preview-ok' : ghost ? 'preview-ng' : undefined}>
            {ghost ? (ghost.ok ? '누르면 여기에 놓기' : '여기에는 놓을 수 없음') : '누르면 이 제품 지우기'}
          </span>
        )}
        {preview && (
          <span className={preview.ok ? 'preview-ok' : 'preview-ng'}>
            {preview.ok
              ? `배치 가능 · 여유 오른쪽 ${formatLength(preview.right, props.config.unit, { compact: true })}, 아래 ${formatLength(preview.bottom, props.config.unit, { compact: true })}`
              : '배치 불가 · 유효영역 밖'}
          </span>
        )}
        <span>{props.result.isRotated ? '90도 적용' : '정방향 적용'}</span>
      </div>
    </section>
  );
}
