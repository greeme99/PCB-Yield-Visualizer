import { ArrowDown, ArrowUp, Eraser, Grid3x3, LayoutGrid, Plus, Save, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { formatInputValue, fromDisplayLength, inputStep } from '../../features/yield-calc/units';
import type { KeepOut, MixItem, PanelConfig, YieldResult } from '../../features/yield-calc/types';
import type { SavedProduct } from '../../features/persistence/storage';
import { CountField, LengthField } from './fields';

const MAX_KEEPOUTS = 8;
const MAX_MIX = 6;

/** 원판 안쪽 금지구역 목록(테스트 쿠폰·피듀셜·마킹·구멍 자리) */
export function KeepOutEditor({ config, onChange }: { config: PanelConfig; onChange: (patch: Partial<PanelConfig>) => void }) {
  const list = config.keepOuts ?? [];
  const unit = config.unit === 'inch' ? 'inch' : 'mm';
  const update = (index: number, patch: Partial<KeepOut>) => onChange({ keepOuts: list.map((k, i) => (i === index ? { ...k, ...patch } : k)) });
  const add = () => {
    if (list.length >= MAX_KEEPOUTS) return;
    // 새 구역은 원판 한가운데 30 x 30 mm
    onChange({ keepOuts: [...list, { x: Math.round(config.panelW / 2 - 15), y: Math.round(config.panelH / 2 - 15), w: 30, h: 30 }] });
  };
  return (
    <div className="keepout-editor mt-2">
      <div className="editor-head">
        <span className="field-label">원판 안쪽 금지구역 ({list.length}/{MAX_KEEPOUTS})</span>
        <button id="cfg-keepout-add" className="button small-button" onClick={add} disabled={list.length >= MAX_KEEPOUTS}>
          <Plus size={13} />
          금지구역 추가
        </button>
      </div>
      {list.length === 0 && <p className="muted option-note">테스트 쿠폰·피듀셜·마킹 자리처럼 원판 안에서 제품을 놓을 수 없는 곳을 사각형으로 넣습니다. 좌표는 원판 왼쪽 위 기준입니다.</p>}
      {list.map((k, i) => (
        <fieldset className="keepout-row" key={i}>
          <legend className="mini-label">구역 {i + 1}</legend>
          <div className="form-grid four">
            <LengthField label={`구역${i + 1} X (${unit})`} unit={config.unit} valueMm={k.x} onChange={(x) => update(i, { x })} />
            <LengthField label={`구역${i + 1} Y (${unit})`} unit={config.unit} valueMm={k.y} onChange={(y) => update(i, { y })} />
            <LengthField label={`구역${i + 1} 가로 (${unit})`} unit={config.unit} valueMm={k.w} onChange={(w) => update(i, { w })} />
            <LengthField label={`구역${i + 1} 세로 (${unit})`} unit={config.unit} valueMm={k.h} onChange={(h) => update(i, { h })} />
          </div>
          <button className="icon-button small" aria-label={`구역 ${i + 1} 삭제`} title="삭제" onClick={() => onChange({ keepOuts: list.filter((_, j) => j !== i) })}>
            <Trash2 size={14} />
          </button>
        </fieldset>
      ))}
    </div>
  );
}

/** F-20 혼합 배치: 한 원판에 놓을 제품 목록(위에 있을수록 먼저 놓음) */
export function MixItemsEditor({
  config,
  products,
  onChange
}: {
  config: PanelConfig;
  products: SavedProduct[];
  onChange: (patch: Partial<PanelConfig>) => void;
}) {
  const id = useId();
  const unit = config.unit;
  const items = config.mixItems ?? [];
  const [name, setName] = useState('');
  const [w, setW] = useState('');
  const [h, setH] = useState('');
  const [qty, setQty] = useState('0');
  const [error, setError] = useState('');
  const set = (next: MixItem[]) => onChange({ mixItems: next.slice(0, MAX_MIX) });
  const update = (index: number, patch: Partial<MixItem>) => set(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[index], next[j]] = [next[j], next[index]];
    set(next);
  };
  const add = () => {
    const partW = fromDisplayLength(Number(w), unit);
    const partH = fromDisplayLength(Number(h), unit);
    const target = Number(qty || '0');
    if (!name.trim()) return setError('제품명을 입력하세요.');
    if (!(partW >= 10) || !(partH >= 10)) return setError('가로·세로는 10mm 이상이어야 합니다.');
    if (!Number.isInteger(target) || target < 0) return setError('목표 수량은 0 이상의 정수입니다(0 = 남는 자리 최대).');
    if (items.length >= MAX_MIX) return setError(`혼합 제품은 ${MAX_MIX}종까지입니다.`);
    set([...items, { name: name.trim().slice(0, 20), partW, partH, qty: target }]);
    setName('');
    setW('');
    setH('');
    setQty('0');
    setError('');
  };
  return (
    <div className="mix-editor mt-2">
      <p className="muted option-note">위에 있는 제품부터 목표 수량만큼 먼저 놓고, 목표 0(최대) 제품으로 남는 자리를 채웁니다. 회전 옵션과 GAP·여백·금지구역을 그대로 따릅니다.</p>
      {items.map((item, i) => (
        <fieldset className="mix-row" key={i}>
          <legend className="mini-label"><span className={`mix-swatch mix-${i % 6}`} aria-hidden="true" />{i + 1}. {item.name} · {formatInputValue(item.partW, unit)} x {formatInputValue(item.partH, unit)} {unit}</legend>
          <CountField label={`${item.name} 목표 수량`} value={item.qty} onChange={(next) => update(i, { qty: next })} />
          <div className="row-actions">
            <button className="icon-button small" aria-label={`${item.name} 위로`} title="위로" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
            <button className="icon-button small" aria-label={`${item.name} 아래로`} title="아래로" disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
            <button className="icon-button small" aria-label={`${item.name} 빼기`} title="빼기" onClick={() => set(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
          </div>
        </fieldset>
      ))}
      <div className="product-form four mt-2">
        <div className="product-field">
          <label htmlFor={`${id}-n`}>혼합 제품명</label>
          <input id={`${id}-n`} className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="product-field">
          <label htmlFor={`${id}-w`}>혼합 W ({unit})</label>
          <input id={`${id}-w`} className="input" type="number" step={inputStep(unit)} value={w} onChange={(e) => setW(e.target.value)} />
        </div>
        <div className="product-field">
          <label htmlFor={`${id}-h`}>혼합 H ({unit})</label>
          <input id={`${id}-h`} className="input" type="number" step={inputStep(unit)} value={h} onChange={(e) => setH(e.target.value)} />
        </div>
        <div className="product-field">
          <label htmlFor={`${id}-q`}>목표 수량</label>
          <input id={`${id}-q`} className="input" type="number" min={0} step={1} value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
      </div>
      {error && <div className="message message-error mt-2" role="alert">{error}</div>}
      <div className="toolbar mt-2 wrap">
        <button className="button primary" onClick={add} disabled={items.length >= MAX_MIX}><Plus size={14} />혼합 제품 추가</button>
        <button className="button" disabled={items.length >= MAX_MIX} onClick={() => set([...items, { name: `현재 제품`, partW: config.partW, partH: config.partH, qty: 0 }])}>
          <Plus size={14} />현재 제품 넣기
        </button>
        {products.length > 0 && (
          <button className="button" onClick={() => set([...items, ...products.map((p) => ({ name: p.name, partW: p.partW, partH: p.partH, qty: 0 }))])}>
            <Plus size={14} />비교 목록 가져오기
          </button>
        )}
      </div>
    </div>
  );
}

/** F-27 자유 배치: 캔버스를 눌러 한 장씩 놓고, 배치안으로 저장 */
export function FreePlacementControls({
  config,
  result,
  rotated,
  onRotated,
  onFromGrid,
  onFillMax,
  onClear,
  onSaveLayout
}: {
  config: PanelConfig;
  result: YieldResult;
  rotated: boolean;
  onRotated: (rotated: boolean) => void;
  onFromGrid: () => void;
  onFillMax: () => void;
  onClear: () => void;
  onSaveLayout: () => void;
}) {
  const count = config.freeParts?.length ?? 0;
  return (
    <div className="free-controls mt-2">
      <p className="muted option-note">캔버스의 빈 곳을 누르면 제품 한 장을 놓고(가장자리·이웃 제품에 GAP만큼 붙음), 놓인 제품을 누르면 지웁니다.</p>
      <div className="field">
        <label htmlFor="cfg-free-rotate">놓을 방향</label>
        <select id="cfg-free-rotate" className="select" value={rotated ? '90' : '0'} onChange={(e) => onRotated(e.target.value === '90')}>
          <option value="0">정방향 ({formatInputValue(config.partW, config.unit)} x {formatInputValue(config.partH, config.unit)})</option>
          <option value="90">90도 ({formatInputValue(config.partH, config.unit)} x {formatInputValue(config.partW, config.unit)})</option>
        </select>
      </div>
      <div className="export-grid mt-2">
        <button className="button" onClick={onFromGrid}><Grid3x3 size={14} />격자 배치 가져오기</button>
        <button className="button" onClick={onFillMax}><LayoutGrid size={14} />최대 채우기</button>
        <button className="button" onClick={onClear} disabled={count === 0}><Eraser size={14} />모두 지우기</button>
        <button className="button primary" onClick={onSaveLayout} disabled={count === 0}><Save size={14} />배치안 저장</button>
      </div>
      <p className={`option-note mt-2 ${result.invalidCount ? 'preview-ng' : ''}`} role="status">
        놓은 제품 {count}장{result.invalidCount ? ` · ${result.invalidCount}장이 겹치거나 영역·금지구역에 걸려 있어요(빨강)` : ''}
      </p>
    </div>
  );
}
