import { Pin, Plus, Trash2, Upload, X } from 'lucide-react';
import { useId, useState } from 'react';
import { evaluate } from '../../features/yield-calc/evaluate';
import { formatInputValue, formatLength, fromDisplayLength, inputStep } from '../../features/yield-calc/units';
import { getMargins } from '../../features/yield-calc/calculate';
import type { PanelConfig, PlacementMode, YieldResult } from '../../features/yield-calc/types';
import type { SavedProduct } from '../../features/persistence/storage';

interface Props {
  config: PanelConfig;
  placementMode: PlacementMode;
  compareA: { config: PanelConfig; placementMode: PlacementMode } | null;
  products: SavedProduct[];
  onPinA: () => void;
  onClearA: () => void;
  onApply: (config: PanelConfig, placementMode?: PlacementMode) => void;
  onAddProduct: (product: Omit<SavedProduct, 'id'>) => void;
  onRemoveProduct: (id: string) => void;
}

const pct = (r: YieldResult) => (r.status === 'impossible' ? '—' : `${r.efficiency.toFixed(1)}%`);
const pctProcess = (r: YieldResult) => (r.status === 'impossible' ? '—' : `${r.processEfficiency.toFixed(1)}%`);
const signed = (n: number, digits = 0) => (n > 0 ? `+${n.toFixed(digits)}` : n.toFixed(digits));

function modeText(c: PanelConfig, mode: PlacementMode) {
  if (mode === 'manual') return `수동 ${c.manualCols} x ${c.manualRows}`;
  if (mode === 'free') return `자유 배치 ${c.freeParts.length}장`;
  if (mode === 'mix') return `혼합 ${c.mixItems.length}종`;
  return '자동';
}

function panelText(c: PanelConfig) {
  return `${formatLength(c.panelW, c.unit, { compact: true })} x ${formatLength(c.panelH, c.unit, { compact: true })}`;
}

function marginText(c: PanelConfig) {
  const m = getMargins(c);
  if (c.marginMode !== 'custom') return formatLength(c.borderLoss, c.unit, { compact: true });
  const f = (v: number) => formatLength(v, c.unit, { compact: true });
  return `위 ${f(m.top)} · 아래 ${f(m.bottom)} · 좌 ${f(m.left)} · 우 ${f(m.right)}`;
}

function remainText(c: PanelConfig, r: YieldResult) {
  if (r.overflowW > 0 || r.overflowH > 0) return `초과 ${formatLength(r.overflowW, c.unit)} / ${formatLength(r.overflowH, c.unit)}`;
  if (r.status === 'impossible') return '—';
  return `${formatLength(r.remainingW, c.unit)} / ${formatLength(r.remainingH, c.unit)}`;
}

/** F-29 조건 비교(A ↔ 현재) + F-19·F-20 제품별 단독 계산 비교 */
export function ComparePanel(props: Props) {
  const { config, placementMode, compareA } = props;
  const current = evaluate(config, placementMode);
  return (
    <div className="grid gap-3">
      <section className="panel" aria-labelledby="compare-ab-title">
        <h2 className="section-title" id="compare-ab-title">조건 비교 (A ↔ 현재)</h2>
        {!compareA ? (
          <>
            <p className="muted compare-help">지금 조건을 A로 고정한 뒤 값을 바꾸면, 두 조건의 수량·수율 차이를 나란히 봅니다.</p>
            <button className="button primary" onClick={props.onPinA}>
              <Pin size={15} />
              현재 조건을 A로 고정
            </button>
          </>
        ) : (
          <CompareTable a={compareA} current={{ config, placementMode }} currentResult={current} onPinA={props.onPinA} onClearA={props.onClearA} onApply={props.onApply} />
        )}
      </section>
      <ProductCompare {...props} />
    </div>
  );
}

function CompareTable({
  a,
  current,
  currentResult,
  onPinA,
  onClearA,
  onApply
}: {
  a: { config: PanelConfig; placementMode: PlacementMode };
  current: { config: PanelConfig; placementMode: PlacementMode };
  currentResult: YieldResult;
  onPinA: () => void;
  onClearA: () => void;
  onApply: Props['onApply'];
}) {
  const ra = evaluate(a.config, a.placementMode);
  const rb = currentResult;
  const ca = a.config;
  const cb = current.config;
  const both = ra.status !== 'impossible' && rb.status !== 'impossible';
  const rows: [string, string, string, string][] = [
    ['원판', panelText(ca), panelText(cb), ''],
    ['제품', `${formatLength(ca.partW, ca.unit, { compact: true })} x ${formatLength(ca.partH, ca.unit, { compact: true })}`, `${formatLength(cb.partW, cb.unit, { compact: true })} x ${formatLength(cb.partH, cb.unit, { compact: true })}`, ''],
    ['외곽 여백', marginText(ca), marginText(cb), ''],
    ['GAP', formatLength(ca.gap, ca.unit, { compact: true }), formatLength(cb.gap, cb.unit, { compact: true }), ''],
    ['배열 방식', modeText(ca, a.placementMode), modeText(cb, current.placementMode), ''],
    ['회전', ra.isRotated ? '90도' : '정방향', rb.isRotated ? '90도' : '정방향', ''],
    ['총 수량', `${ra.fit.count} PCS`, `${rb.fit.count} PCS`, signed(rb.fit.count - ra.fit.count)],
    ['단순 수율', pct(ra), pct(rb), both ? `${signed(rb.efficiency - ra.efficiency, 1)}%p` : '—'],
    ['실공정 수율', pctProcess(ra), pctProcess(rb), both ? `${signed(rb.processEfficiency - ra.processEfficiency, 1)}%p` : '—'],
    ['배열', ra.layoutLabel, rb.layoutLabel, ''],
    ['남은 가로/세로', remainText(ca, ra), remainText(cb, rb), '']
  ];
  return (
    <>
      <div className="table-wrap">
        <table className="compare-table">
          <caption className="sr-only">조건 A와 현재 조건 비교</caption>
          <thead>
            <tr>
              <th scope="col">항목</th>
              <th scope="col">A</th>
              <th scope="col">현재</th>
              <th scope="col">차이</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, va, vb, diff]) => (
              <tr key={label} className={va !== vb ? 'changed' : undefined}>
                <th scope="row">{label}</th>
                <td>{va}</td>
                <td>{vb}</td>
                <td className={diff.startsWith('+') ? 'diff-up' : diff.startsWith('-') ? 'diff-down' : undefined}>{diff}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="toolbar mt-2 wrap">
        <button className="button" onClick={onPinA}><Pin size={14} />A 다시 고정</button>
        <button className="button" onClick={() => onApply(a.config, a.placementMode)}><Upload size={14} />A 조건 적용</button>
        <button className="button" onClick={onClearA}><X size={14} />비교 해제</button>
      </div>
    </>
  );
}

function ProductCompare({ config, products, onApply, onAddProduct, onRemoveProduct }: Props) {
  const id = useId();
  const unit = config.unit;
  const [name, setName] = useState('');
  const [w, setW] = useState('');
  const [h, setH] = useState('');
  const [error, setError] = useState('');
  const add = () => {
    const partW = fromDisplayLength(Number(w), unit);
    const partH = fromDisplayLength(Number(h), unit);
    if (!name.trim()) return setError('제품명을 입력하세요.');
    if (!(partW >= 10) || !(partH >= 10)) return setError('가로·세로는 10mm 이상이어야 합니다.');
    if (products.length >= 8) return setError('제품은 8개까지 등록됩니다.');
    onAddProduct({ name, partW, partH });
    setName('');
    setW('');
    setH('');
    setError('');
  };
  const addCurrent = () => {
    if (products.length >= 8) return setError('제품은 8개까지 등록됩니다.');
    onAddProduct({ name: `제품 ${products.length + 1}`, partW: config.partW, partH: config.partH });
    setError('');
  };
  const rows = products.map((p) => ({ p, r: evaluate({ ...config, partW: p.partW, partH: p.partH }, 'auto') }));
  const best = rows.reduce((max, row) => Math.max(max, row.r.fit.count), 0);
  return (
    <section className="panel" aria-labelledby="compare-products-title">
      <h2 className="section-title" id="compare-products-title">제품별 비교</h2>
      <p className="muted compare-help">등록한 제품을 지금 원판·여백·GAP·회전 조건(자동 배열)으로 각각 계산합니다.</p>
      <div className="product-form">
        <div className="product-field">
          <label htmlFor={`${id}-name`}>제품명</label>
          <input id={`${id}-name`} className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="product-field">
          <label htmlFor={`${id}-w`}>비교 W ({unit})</label>
          <input id={`${id}-w`} className="input" type="number" step={inputStep(unit)} value={w} onChange={(e) => setW(e.target.value)} />
        </div>
        <div className="product-field">
          <label htmlFor={`${id}-h`}>비교 H ({unit})</label>
          <input id={`${id}-h`} className="input" type="number" step={inputStep(unit)} value={h} onChange={(e) => setH(e.target.value)} />
        </div>
      </div>
      {error && <div className="message message-error mt-2" role="alert">{error}</div>}
      <div className="toolbar mt-2 wrap">
        <button className="button primary" onClick={add}><Plus size={14} />제품 추가</button>
        <button className="button" onClick={addCurrent}><Plus size={14} />현재 제품 추가</button>
      </div>
      {rows.length === 0 ? (
        <div className="placeholder muted mt-2">등록한 제품이 없습니다.</div>
      ) : (
        <div className="table-wrap mt-2">
          <table className="compare-table product-table">
            <caption className="sr-only">제품별 단독 배치 비교</caption>
            <thead>
              <tr>
                <th scope="col">제품</th>
                <th scope="col">수량</th>
                <th scope="col">수율</th>
                <th scope="col"><span className="sr-only">작업</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ p, r }) => (
                <tr key={p.id} className={r.fit.count === best && best > 0 ? 'best' : undefined}>
                  <th scope="row">
                    {p.name}
                    <span className="product-size">{formatInputValue(p.partW, unit)} x {formatInputValue(p.partH, unit)} {unit}{r.isRotated ? ' · 90도' : ''}</span>
                  </th>
                  <td>{r.status === 'impossible' ? '배치 불가' : `${r.fit.count} PCS`}</td>
                  <td>{pct(r)}</td>
                  <td className="row-actions">
                    <button className="icon-button small" aria-label={`${p.name} 적용`} title="이 제품 크기로 분석" onClick={() => onApply({ ...config, partW: p.partW, partH: p.partH })}><Upload size={14} /></button>
                    <button className="icon-button small" aria-label={`${p.name} 삭제`} title="삭제" onClick={() => onRemoveProduct(p.id)}><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
