import type { PanelConfig, PlacementMode, ThemeMode, YieldResult } from '../../features/yield-calc/types';
import { getMargins } from '../../features/yield-calc/calculate';
import { formatLength } from '../../features/yield-calc/units';

export interface RenderOptions {
  /** 캔버스 영역 크기(맞춤 배율 계산용) */
  view?: ViewSize;
  canvas: HTMLCanvasElement;
  config: PanelConfig;
  result: YieldResult;
  zoom: number;
  placementMode: PlacementMode;
  /** 마우스가 캔버스 위에 있을 때만 값이 있음 */
  mousePoint: { x: number; y: number } | null;
  /** 자유 배치: 마우스 위치에 놓일 제품(원판 mm). ok=false면 놓을 수 없음 */
  ghost?: { x: number; y: number; w: number; h: number; ok: boolean } | null;
  theme: ThemeMode;
}

function drawDimension(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  distance: number,
  label: string,
  color = '#64748b',
  vertical = false,
  labelBackground = 'rgba(255,255,255,0.92)'
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dx = x2 - x1;
  const dy = y2 - y1;
  const angle = Math.atan2(dy, dx);
  const perp = angle - Math.PI / 2;
  const lx1 = x1 + Math.cos(perp) * distance;
  const ly1 = y1 + Math.sin(perp) * distance;
  const lx2 = x2 + Math.cos(perp) * distance;
  const ly2 = y2 + Math.sin(perp) * distance;

  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(lx1, ly1);
  ctx.moveTo(x2, y2);
  ctx.lineTo(lx2, ly2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(lx1, ly1);
  ctx.lineTo(lx2, ly2);
  ctx.stroke();

  const mx = (lx1 + lx2) / 2;
  const my = (ly1 + ly2) / 2;
  const width = ctx.measureText(label).width + 14;
  ctx.save();
  ctx.translate(mx, my);
  if (vertical) ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = labelBackground;
  ctx.fillRect(-width / 2, -11, width, 22);
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.strokeRect(-width / 2, -11, width, 22);
  ctx.fillStyle = color;
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawArrowDimension(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  color: string,
  vertical = false
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 5;
  const drawHead = (x: number, y: number, a: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - head * Math.cos(a - Math.PI / 6), y - head * Math.sin(a - Math.PI / 6));
    ctx.lineTo(x - head * Math.cos(a + Math.PI / 6), y - head * Math.sin(a + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  };
  drawHead(x1, y1, angle + Math.PI);
  drawHead(x2, y2, angle);

  ctx.save();
  ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
  if (vertical) ctx.rotate(-Math.PI / 2);
  const width = ctx.measureText(label).width + 18;
  ctx.fillStyle = '#000';
  ctx.fillRect(-width / 2, -13, width, 26);
  ctx.fillStyle = color;
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.restore();
}

// 원판 둘레 여유(치수선·라벨 자리). 한쪽 100px면 가장 바깥 치수 라벨(84 + 11px)까지 들어감
const PADDING = 200;

/** 혼합 배치 제품별 색(채우기, 테두리) — 결과 표의 색 견본과 같은 순서 */
const MIX_COLORS: [string, string][] = [
  ['rgba(37, 99, 235, 0.78)', 'rgba(30, 64, 175, 0.95)'],
  ['rgba(217, 119, 6, 0.8)', 'rgba(146, 64, 14, 0.95)'],
  ['rgba(5, 150, 105, 0.8)', 'rgba(6, 95, 70, 0.95)'],
  ['rgba(147, 51, 234, 0.75)', 'rgba(88, 28, 135, 0.95)'],
  ['rgba(219, 39, 119, 0.75)', 'rgba(131, 24, 67, 0.95)'],
  ['rgba(8, 145, 178, 0.8)', 'rgba(21, 94, 117, 0.95)']
];

/** 캔버스를 그릴 화면 영역 크기. 없으면 예전 기준(880 x 760)을 씀 */
export interface ViewSize {
  width: number;
  height: number;
}

const DEFAULT_VIEW: ViewSize = { width: 880, height: 760 };

function layoutScale(config: PanelConfig, zoom: number, view: ViewSize = DEFAULT_VIEW) {
  // 100% 배율 = 원판 전체가 캔버스 영역 안에 들어오는 크기
  const w = Math.max(view.width, 360);
  const h = Math.max(view.height, 360);
  return Math.max(0.12, Math.min((w - PADDING) / config.panelW, (h - PADDING) / config.panelH)) * zoom;
}

/** D-11: 캔버스 픽셀 좌표를 원판 좌상단 기준 mm 좌표로 변환 */
export function canvasToPanelMm(config: PanelConfig, zoom: number, point: { x: number; y: number }, view?: ViewSize) {
  const scale = layoutScale(config, zoom, view);
  return { x: (point.x - PADDING / 2) / scale, y: (point.y - PADDING / 2) / scale };
}

export function renderLayout({ canvas, config, result, zoom, placementMode, mousePoint, theme, view, ghost }: RenderOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const padding = PADDING;
  const scale = layoutScale(config, zoom, view);
  const cssW = config.panelW * scale + padding;
  const cssH = config.panelH * scale + padding;
  canvas.width = Math.ceil(cssW * dpr);
  canvas.height = Math.ceil(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const px = padding / 2;
  const py = padding / 2;
  const panelW = config.panelW * scale;
  const panelH = config.panelH * scale;
  const isDark = theme === 'dark';
  const hasOverflow = result.overflowW > 0 || result.overflowH > 0;
  const labelBackground = isDark ? '#000' : 'rgba(255,255,255,0.92)';
  // 다크 테마에서도 라이트와 같은 치수선 배치를 쓰고 색만 밝게 바꿔 라벨 겹침을 없앰
  const partColor = isDark ? '#93c5fd' : '#004cff';
  const gapColor = isDark ? '#d8b4fe' : '#a855f7';
  const remainColor = isDark ? '#fbbf24' : '#b45309';
  ctx.fillStyle = isDark ? '#000' : '#f8fafc';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.fillStyle = isDark ? '#000' : '#e8eef8';
  ctx.fillRect(px, py, panelW, panelH);
  ctx.strokeStyle = isDark ? '#cbd5e1' : '#334155';
  ctx.lineWidth = 2;
  if (isDark) ctx.setLineDash([3, 5]);
  ctx.strokeRect(px, py, panelW, panelH);
  ctx.setLineDash([]);

  // F-21: 변마다 다른 여백도 그대로 그림
  const margins = getMargins(config);
  const mTop = margins.top * scale;
  const mBottom = margins.bottom * scale;
  const mLeft = margins.left * scale;
  const mRight = margins.right * scale;
  ctx.fillStyle = isDark ? 'rgba(248, 113, 113, 0.45)' : 'rgba(239, 68, 68, 0.32)';
  const innerH = Math.max(0, panelH - mTop - mBottom);
  if (mTop > 0) ctx.fillRect(px, py, panelW, mTop);
  if (mBottom > 0) ctx.fillRect(px, py + panelH - mBottom, panelW, mBottom);
  if (mLeft > 0) ctx.fillRect(px, py + mTop, mLeft, innerH);
  if (mRight > 0) ctx.fillRect(px + panelW - mRight, py + mTop, mRight, innerH);

  const ux = px + mLeft;
  const uy = py + mTop;
  if (isDark) {
    drawArrowDimension(ctx, px, py - 48, px + panelW, py - 48, formatLength(config.panelW, config.unit, { compact: true }), '#e5e7eb');
    drawArrowDimension(ctx, px - 78, py, px - 78, py + panelH, formatLength(config.panelH, config.unit, { compact: true }), '#e5e7eb', true);
  } else {
    drawDimension(ctx, px, py, px + panelW, py, 72, formatLength(config.panelW, config.unit), '#334155');
    drawDimension(ctx, px, py, px, py + panelH, -84, formatLength(config.panelH, config.unit), '#334155', true);
  }

  ctx.fillStyle = hasOverflow
    ? 'rgba(220, 38, 38, 0.72)'
    : isDark ? 'rgba(18, 113, 88, 0.95)' : 'rgba(37, 99, 235, 0.78)';
  ctx.strokeStyle = hasOverflow
    ? '#b91c1c'
    : isDark ? 'rgba(45, 179, 145, 0.95)' : 'rgba(30, 64, 175, 0.9)';
  // 놓인 제품(금지구역에 걸린 칸은 이미 빠져 있음). 혼합 배치는 제품마다 색, 자유 배치의 잘못 놓인 제품은 빨강
  const baseFill = ctx.fillStyle;
  const baseStroke = ctx.strokeStyle;
  for (const p of result.placements) {
    if (p.invalid) {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
      ctx.strokeStyle = '#b91c1c';
    } else if (p.item !== undefined) {
      const [fill, stroke] = MIX_COLORS[p.item % MIX_COLORS.length];
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
    } else {
      ctx.fillStyle = baseFill;
      ctx.strokeStyle = baseStroke;
    }
    ctx.fillRect(px + p.x * scale, py + p.y * scale, p.w * scale, p.h * scale);
    ctx.strokeRect(px + p.x * scale, py + p.y * scale, p.w * scale, p.h * scale);
  }

  // 금지구역: 빗금 사각형
  for (const k of config.keepOuts ?? []) {
    const kx = px + k.x * scale;
    const ky = py + k.y * scale;
    const kw = k.w * scale;
    const kh = k.h * scale;
    ctx.save();
    ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(71, 85, 105, 0.25)';
    ctx.fillRect(kx, ky, kw, kh);
    ctx.beginPath();
    ctx.rect(kx, ky, kw, kh);
    ctx.clip();
    ctx.strokeStyle = isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 1;
    for (let d = -kh; d < kw; d += 7) {
      ctx.moveTo(kx + d, ky + kh);
      ctx.lineTo(kx + d + kh, ky);
    }
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = isDark ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(kx, ky, kw, kh);
    ctx.restore();
  }

  // 자유 배치 미리보기
  if (ghost) {
    ctx.save();
    ctx.fillStyle = ghost.ok ? 'rgba(22, 163, 74, 0.25)' : 'rgba(220, 38, 38, 0.2)';
    ctx.strokeStyle = ghost.ok ? '#15803d' : '#b91c1c';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.fillRect(px + ghost.x * scale, py + ghost.y * scale, ghost.w * scale, ghost.h * scale);
    ctx.strokeRect(px + ghost.x * scale, py + ghost.y * scale, ghost.w * scale, ghost.h * scale);
    ctx.restore();
  }
  const gridMode = placementMode === 'auto' || placementMode === 'manual';

  // 캔버스 콜아웃: 수동 배열이 유효영역을 넘친 양을 바로 옆에 표시
  if (hasOverflow) {
    ctx.save();
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    const callouts: [string, number, number][] = [];
    // 오른쪽 여유(100px)보다 길 수 있어 원판 안쪽 오른쪽 위에 표시
    if (result.overflowW > 0) {
      const text = `가로 초과 ${formatLength(result.overflowW, config.unit, { compact: true })}`;
      callouts.push([text, px + panelW - ctx.measureText(text).width - 22, py + 22]);
    }
    if (result.overflowH > 0) callouts.push([`세로 초과 ${formatLength(result.overflowH, config.unit, { compact: true })}`, px + 8, py + panelH + 22]);
    callouts.forEach(([text, x, y]) => {
      const w = ctx.measureText(text).width + 14;
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(x, y - 15, w, 22);
      ctx.fillStyle = '#fff';
      ctx.fillText(text, x + 7, y);
    });
    ctx.restore();
  }

  if (placementMode === 'manual' && mousePoint) {
    const mX = (mousePoint.x - ux) / scale;
    const mY = (mousePoint.y - uy) / scale;
    const ok = mX >= 0 && mY >= 0 && mX + result.fit.partW <= result.effectiveW && mY + result.fit.partH <= result.effectiveH;
    ctx.fillStyle = ok ? 'rgba(22, 163, 74, 0.2)' : 'rgba(220, 38, 38, 0.2)';
    ctx.strokeStyle = ok ? '#15803d' : '#b91c1c';
    ctx.setLineDash([6, 4]);
    ctx.fillRect(mousePoint.x, mousePoint.y, result.fit.partW * scale, result.fit.partH * scale);
    ctx.strokeRect(mousePoint.x, mousePoint.y, result.fit.partW * scale, result.fit.partH * scale);
    ctx.setLineDash([]);
  }

  if (gridMode && result.fit.count > 0) {
    // 좁은 화면(모바일)에서 제품이 작게 그려지면 치수 라벨끼리 겹치므로, 라벨이 들어갈 크기일 때만 표시
    const roomy = result.fit.partW * scale >= 70 && result.fit.partH * scale >= 70;
    if (roomy) {
      drawDimension(ctx, ux, uy + result.fit.partH * scale, ux + result.fit.partW * scale, uy + result.fit.partH * scale, 34, formatLength(result.fit.partW, config.unit, { compact: true }), partColor, false, labelBackground);
      drawDimension(ctx, ux + result.fit.partW * scale, uy, ux + result.fit.partW * scale, uy + result.fit.partH * scale, 40, formatLength(result.fit.partH, config.unit, { compact: true }), partColor, true, labelBackground);
    }
    if (roomy && config.gap > 0 && result.fit.cols > 1) {
      const gapLabel = formatLength(config.gap, config.unit, { compact: true });
      drawDimension(ctx, ux + result.fit.partW * scale, py, ux + (result.fit.partW + config.gap) * scale, py, 44, gapLabel, gapColor, false, labelBackground);
    }
    if (result.remainingW > 0.1) {
      drawDimension(ctx, ux + result.usedW * scale, py + panelH, px + panelW - mRight, py + panelH, -48, formatLength(result.remainingW, config.unit), remainColor, false, labelBackground);
    }
    if (result.remainingH > 0.1) {
      drawDimension(ctx, px + panelW, uy + result.usedH * scale, px + panelW, py + panelH - mBottom, 48, formatLength(result.remainingH, config.unit), remainColor, true, labelBackground);
    }
  }
}
