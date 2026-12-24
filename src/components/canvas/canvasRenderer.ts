import type { PanelConfig, PlacementMode, ThemeMode, YieldResult } from '../../features/yield-calc/types';
import { formatLength } from '../../features/yield-calc/units';

export interface RenderOptions {
  canvas: HTMLCanvasElement;
  config: PanelConfig;
  result: YieldResult;
  zoom: number;
  placementMode: PlacementMode;
  /** 마우스가 캔버스 위에 있을 때만 값이 있음 */
  mousePoint: { x: number; y: number } | null;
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

function drawDottedGuide(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  color: string,
  verticalLabel = false
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
  if (verticalLabel) ctx.rotate(-Math.PI / 2);
  ctx.fillText(label, 0, -12);
  ctx.restore();
  ctx.restore();
}

const PADDING = 240;

function layoutScale(config: PanelConfig, zoom: number) {
  const viewportBase = 880;
  return Math.max(0.12, Math.min((viewportBase - PADDING) / config.panelW, (760 - PADDING) / config.panelH)) * zoom;
}

/** D-11: 캔버스 픽셀 좌표를 원판 좌상단 기준 mm 좌표로 변환 */
export function canvasToPanelMm(config: PanelConfig, zoom: number, point: { x: number; y: number }) {
  const scale = layoutScale(config, zoom);
  return { x: (point.x - PADDING / 2) / scale, y: (point.y - PADDING / 2) / scale };
}

export function renderLayout({ canvas, config, result, zoom, placementMode, mousePoint, theme }: RenderOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const padding = PADDING;
  const scale = layoutScale(config, zoom);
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
  ctx.fillStyle = isDark ? '#000' : '#f8fafc';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.fillStyle = isDark ? '#000' : '#e8eef8';
  ctx.fillRect(px, py, panelW, panelH);
  ctx.strokeStyle = isDark ? '#cbd5e1' : '#334155';
  ctx.lineWidth = 2;
  if (isDark) ctx.setLineDash([3, 5]);
  ctx.strokeRect(px, py, panelW, panelH);
  ctx.setLineDash([]);

  const loss = config.borderLoss * scale;
  if (config.borderLoss > 0 && !isDark) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
    ctx.fillRect(px, py, panelW, loss);
    ctx.fillRect(px, py + panelH - loss, panelW, loss);
    ctx.fillRect(px, py + loss, loss, Math.max(0, panelH - 2 * loss));
    ctx.fillRect(px + panelW - loss, py + loss, loss, Math.max(0, panelH - 2 * loss));
  }

  const ux = px + loss;
  const uy = py + loss;
  if (isDark) {
    drawArrowDimension(ctx, px, py - 48, px + panelW, py - 48, formatLength(config.panelW, config.unit, { compact: true }), '#e5e7eb');
    drawArrowDimension(ctx, px - 78, py, px - 78, py + panelH, formatLength(config.panelH, config.unit, { compact: true }), '#e5e7eb', true);
    if (config.borderLoss > 0) {
      const lossLabel = formatLength(config.borderLoss, config.unit, { compact: true });
      // D-11: 같은 값의 로스 라벨이 모서리에서 겹치지 않도록 좌측·하단 두 곳에만 표시
      drawDottedGuide(ctx, px, py + panelH / 2, ux, py + panelH / 2, lossLabel, '#ff2f2f');
      drawDottedGuide(ctx, px + panelW / 2, py + panelH - loss, px + panelW / 2, py + panelH, lossLabel, '#ff2f2f', true);
    }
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
  for (let row = 0; row < result.fit.rows; row += 1) {
    for (let col = 0; col < result.fit.cols; col += 1) {
      const x = ux + col * (result.fit.partW + config.gap) * scale;
      const y = uy + row * (result.fit.partH + config.gap) * scale;
      ctx.fillRect(x, y, result.fit.partW * scale, result.fit.partH * scale);
      ctx.strokeRect(x, y, result.fit.partW * scale, result.fit.partH * scale);
    }
  }

  // 캔버스 콜아웃: 수동 배열이 유효영역을 넘친 양을 바로 옆에 표시
  if (hasOverflow) {
    ctx.save();
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    const callouts: [string, number, number][] = [];
    if (result.overflowW > 0) callouts.push([`가로 초과 ${formatLength(result.overflowW, config.unit, { compact: true })}`, px + panelW + 8, py + 18]);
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

  if (result.fit.count > 0) {
    drawDimension(ctx, ux, uy + result.fit.partH * scale, ux + result.fit.partW * scale, uy + result.fit.partH * scale, 34, formatLength(result.fit.partW, config.unit, { compact: true }), '#004cff', false, labelBackground);
    drawDimension(ctx, ux + result.fit.partW * scale, uy, ux + result.fit.partW * scale, uy + result.fit.partH * scale, 40, formatLength(result.fit.partH, config.unit, { compact: true }), '#004cff', true, labelBackground);
    if (config.gap > 0 && result.fit.cols > 1) {
      const gapLabel = formatLength(config.gap, config.unit, { compact: true });
      drawDimension(ctx, ux + result.fit.partW * scale, py, ux + (result.fit.partW + config.gap) * scale, py, 44, gapLabel, '#a855f7', false, labelBackground);
      if (isDark) {
        drawDottedGuide(ctx, ux + result.fit.partW * scale, uy, ux + (result.fit.partW + config.gap) * scale, uy, gapLabel, '#a855f7');
        drawDottedGuide(ctx, ux, uy + result.fit.partH * scale, ux, uy + (result.fit.partH + config.gap) * scale, gapLabel, '#a855f7', true);
      }
    }
    if (result.remainingW > 0.1) {
      if (isDark) {
        drawDottedGuide(ctx, ux + result.usedW * scale, py + panelH, px + panelW - loss, py + panelH, formatLength(result.remainingW, config.unit, { compact: true }), '#f59e0b');
      } else {
        drawDimension(ctx, ux + result.usedW * scale, py + panelH, px + panelW - loss, py + panelH, -48, formatLength(result.remainingW, config.unit), '#b45309');
      }
    }
    if (result.remainingH > 0.1) {
      if (isDark) {
        drawDottedGuide(ctx, px + panelW - loss, uy + result.usedH * scale, px + panelW - loss, py + panelH - loss, formatLength(result.remainingH, config.unit, { compact: true }), '#f59e0b', true);
      } else {
        drawDimension(ctx, px + panelW, uy + result.usedH * scale, px + panelW, py + panelH - loss, 48, formatLength(result.remainingH, config.unit), '#b45309', true);
      }
    }
  }
}
