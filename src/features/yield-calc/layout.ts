// 금지구역·자유 배치·혼합 배치 계산(모든 좌표는 원판 왼쪽 위 기준 mm)
import type { FreePart, KeepOut, Margins, MixItem, Placement } from './types';

export interface Area {
  /** 유효영역 왼쪽 위 */
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const EPS = 1e-6;

export function effectiveArea(panelW: number, panelH: number, m: Margins): Area {
  return { x: m.left, y: m.top, w: Math.max(0, panelW - m.left - m.right), h: Math.max(0, panelH - m.top - m.bottom) };
}

/** 두 사각형 사이가 clearance보다 가까운지(겹침 포함). 정확히 clearance만큼 떨어지면 통과 */
export function tooClose(a: Rect, b: Rect, clearance: number) {
  return a.x < b.x + b.w + clearance - EPS && b.x < a.x + a.w + clearance - EPS && a.y < b.y + b.h + clearance - EPS && b.y < a.y + a.h + clearance - EPS;
}

/** 유효영역과 겹치는 금지구역만(여백 안에 있는 구역은 이미 여백으로 빠짐) */
export function activeKeepOuts(keepOuts: KeepOut[] | undefined, area: Area): KeepOut[] {
  return (keepOuts ?? []).filter((k) => k.x < area.x + area.w - EPS && k.x + k.w > area.x + EPS && k.y < area.y + area.h - EPS && k.y + k.h > area.y + EPS);
}

export function hitsKeepOut(rect: Rect, keepOuts: KeepOut[], gap: number) {
  return keepOuts.some((k) => tooClose(rect, k, gap));
}

export function insideArea(rect: Rect, area: Area) {
  return rect.x >= area.x - EPS && rect.y >= area.y - EPS && rect.x + rect.w <= area.x + area.w + EPS && rect.y + rect.h <= area.y + area.h + EPS;
}

/** 가로×세로 격자 칸 위치. 금지구역에 걸린 칸은 excluded로 셈 */
export function gridPlacements(area: Area, cols: number, rows: number, partW: number, partH: number, gap: number, keepOuts: KeepOut[]) {
  const placements: Placement[] = [];
  let excluded = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cell = { x: area.x + col * (partW + gap), y: area.y + row * (partH + gap), w: partW, h: partH };
      if (keepOuts.length && hitsKeepOut(cell, keepOuts, gap)) excluded += 1;
      else placements.push(cell);
    }
  }
  return { placements, excluded };
}

// ---------- 자유 배치 ----------

export function freePartRect(part: FreePart, partW: number, partH: number): Placement {
  return { x: part.x, y: part.y, w: part.rotated ? partH : partW, h: part.rotated ? partW : partH };
}

/** 자유 배치 검사: 영역 밖, 금지구역, 다른 제품과 GAP 미만이면 invalid */
export function checkFreeParts(parts: FreePart[], partW: number, partH: number, gap: number, area: Area, keepOuts: KeepOut[]): Placement[] {
  const rects = parts.map((p) => freePartRect(p, partW, partH));
  return rects.map((r, i) => ({
    ...r,
    invalid: !insideArea(r, area) || hitsKeepOut(r, keepOuts, gap) || rects.some((o, j) => j !== i && tooClose(r, o, gap))
  }));
}

/**
 * 마우스 위치에 놓을 자리를 맞춘다: 1 mm 단위로 내리고, 가까운(10 mm 이내) 유효영역 가장자리나
 * 이웃 제품의 GAP 위치에 붙인다. 놓을 수 없으면 null
 */
export function snapFreePart(
  point: { x: number; y: number },
  rotated: boolean,
  partW: number,
  partH: number,
  gap: number,
  area: Area,
  keepOuts: KeepOut[],
  others: Placement[]
): FreePart | null {
  const w = rotated ? partH : partW;
  const h = rotated ? partW : partH;
  const snap = (value: number, candidates: number[]) => {
    let best = Math.floor(value);
    let dist = 10;
    for (const c of candidates) {
      if (Math.abs(c - value) < dist) {
        dist = Math.abs(c - value);
        best = c;
      }
    }
    return best;
  };
  const xs = [area.x, area.x + area.w - w, ...others.flatMap((o) => [o.x + o.w + gap, o.x - gap - w, o.x])];
  const ys = [area.y, area.y + area.h - h, ...others.flatMap((o) => [o.y + o.h + gap, o.y - gap - h, o.y])];
  const rect = { x: snap(point.x, xs), y: snap(point.y, ys), w, h };
  if (!insideArea(rect, area) || hitsKeepOut(rect, keepOuts, gap) || others.some((o) => tooClose(rect, o, gap))) return null;
  return { x: rect.x, y: rect.y, rotated };
}

/**
 * 한 제품을 두 블록으로 나눠 채우기: 한쪽은 정방향, 다른 쪽은 90도(가로 또는 세로로 나눔).
 * 격자 한 방향보다 많이 들어가는 경우를 찾는다(예: 200×250을 1000×1000에 12 → 15장)
 */
export function twoBlockFill(area: Area, partW: number, partH: number, gap: number, keepOuts: KeepOut[], allowRotate: boolean): FreePart[] {
  const fits = (len: number, part: number) => Math.max(0, Math.floor((len + gap + EPS) / (part + gap)));
  let best: FreePart[] = [];
  const consider = (parts: FreePart[]) => {
    if (parts.length > best.length) best = parts;
  };
  const block = (x: number, y: number, w: number, h: number, rotated: boolean): FreePart[] => {
    const pw = rotated ? partH : partW;
    const ph = rotated ? partW : partH;
    const cols = fits(w, pw);
    const rows = fits(h, ph);
    const out: FreePart[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const p = { x: x + c * (pw + gap), y: y + r * (ph + gap), rotated };
        if (!hitsKeepOut({ x: p.x, y: p.y, w: pw, h: ph }, keepOuts, gap)) out.push(p);
      }
    }
    return out;
  };
  const orientations = allowRotate ? [false, true] : [false];
  for (const first of orientations) {
    consider(block(area.x, area.y, area.w, area.h, first));
    if (!allowRotate) continue;
    const second = !first;
    const fw = first ? partH : partW;
    const fh = first ? partW : partH;
    // 세로로 나눔: 왼쪽 k열은 first 방향, 오른쪽 나머지는 second 방향
    for (let k = 1; k <= fits(area.w, fw); k += 1) {
      const used = k * (fw + gap);
      consider([...block(area.x, area.y, used - gap, area.h, first), ...block(area.x + used, area.y, area.w - used, area.h, second)]);
    }
    // 가로로 나눔: 위 k행은 first 방향, 아래 나머지는 second 방향
    for (let k = 1; k <= fits(area.h, fh); k += 1) {
      const used = k * (fh + gap);
      consider([...block(area.x, area.y, area.w, used - gap, first), ...block(area.x, area.y + used, area.w, area.h - used, second)]);
    }
  }
  return best;
}

// ---------- 혼합 배치(MaxRects, 짧은 변 기준 최적) ----------

/**
 * 여러 제품을 한 원판에 섞어 놓는다. GAP은 "제품·금지구역을 GAP만큼 키우고 영역도 GAP만큼 키우는" 방식으로 처리.
 * 목록 순서대로 목표 수량을 먼저 채우고, 목표 0(최대)인 제품으로 남는 자리를 채운다.
 */
export function packMix(items: MixItem[], area: Area, gap: number, keepOuts: KeepOut[], allowNormal: boolean, allowRotate: boolean) {
  let free: Rect[] = [{ x: area.x, y: area.y, w: area.w + gap, h: area.h + gap }];
  const placements: Placement[] = [];

  const splitBy = (used: Rect) => {
    const next: Rect[] = [];
    for (const f of free) {
      if (!(used.x < f.x + f.w - EPS && used.x + used.w > f.x + EPS && used.y < f.y + f.h - EPS && used.y + used.h > f.y + EPS)) {
        next.push(f);
        continue;
      }
      if (used.x > f.x + EPS) next.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h });
      if (used.x + used.w < f.x + f.w - EPS) next.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - used.x - used.w, h: f.h });
      if (used.y > f.y + EPS) next.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y });
      if (used.y + used.h < f.y + f.h - EPS) next.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - used.y - used.h });
    }
    // 다른 빈 사각형 안에 들어가는 사각형은 지움
    free = next.filter((a, i) => !next.some((b, j) => j !== i && a.x >= b.x - EPS && a.y >= b.y - EPS && a.x + a.w <= b.x + b.w + EPS && a.y + a.h <= b.y + b.h + EPS && (j < i || a.w !== b.w || a.h !== b.h || a.x !== b.x || a.y !== b.y)));
  };

  // 금지구역을 이미 놓인 것으로 취급
  for (const k of keepOuts) splitBy({ x: k.x, y: k.y, w: k.w + gap, h: k.h + gap });

  const findSpot = (w: number, h: number) => {
    let best: { x: number; y: number; rotated: boolean; score: number; score2: number } | null = null;
    const tries: [number, number, boolean][] = [];
    if (allowNormal) tries.push([w, h, false]);
    if (allowRotate && w !== h) tries.push([h, w, true]);
    if (!allowNormal && allowRotate && w === h) tries.push([h, w, true]);
    for (const f of free) {
      for (const [tw, th, rotated] of tries) {
        const iw = tw + gap;
        const ih = th + gap;
        if (iw > f.w + EPS || ih > f.h + EPS) continue;
        const score = Math.min(f.w - iw, f.h - ih);
        const score2 = Math.max(f.w - iw, f.h - ih);
        if (!best || score < best.score - EPS || (Math.abs(score - best.score) <= EPS && (score2 < best.score2 - EPS || (Math.abs(score2 - best.score2) <= EPS && (f.y < best.y - EPS || (Math.abs(f.y - best.y) <= EPS && f.x < best.x)))))) {
          best = { x: f.x, y: f.y, rotated, score, score2 };
        }
      }
    }
    return best;
  };

  const place = (index: number) => {
    const item = items[index];
    const spot = findSpot(item.partW, item.partH);
    if (!spot) return false;
    const w = spot.rotated ? item.partH : item.partW;
    const h = spot.rotated ? item.partW : item.partH;
    placements.push({ x: spot.x, y: spot.y, w, h, item: index });
    splitBy({ x: spot.x, y: spot.y, w: w + gap, h: h + gap });
    return true;
  };

  const counts = items.map(() => 0);
  items.forEach((item, i) => {
    for (let n = 0; n < item.qty; n += 1) {
      if (!place(i)) break;
      counts[i] += 1;
    }
  });
  // 목표 0(최대) 제품: 남는 자리가 없을 때까지 차례로 한 장씩
  const fillers = items.map((item, i) => (item.qty === 0 ? i : -1)).filter((i) => i >= 0);
  let progressed = fillers.length > 0;
  let guard = 0;
  // 아주 작은 제품을 '최대'로 두면 수천 장이 되므로 2,000장에서 멈춤(화면 멈춤 방지)
  while (progressed && guard < 5000 && placements.length < 2000) {
    progressed = false;
    for (const i of fillers) {
      if (place(i)) {
        counts[i] += 1;
        progressed = true;
      }
      guard += 1;
    }
  }
  return { placements, counts };
}
