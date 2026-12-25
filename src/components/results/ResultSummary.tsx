import { rotateLabel } from '../../features/yield-calc/calculate';
import { formatLength } from '../../features/yield-calc/units';
import type { PanelConfig, YieldResult } from '../../features/yield-calc/types';

interface ResultSummaryProps {
  config: PanelConfig;
  result: YieldResult;
}

export function ResultSummary({ config, result }: ResultSummaryProps) {
  const hasOverflow = result.overflowW > 0 || result.overflowH > 0;
  // D-03·D-10: 배치 불가일 때 수율·배열·잔여는 의미가 없으므로 "—"로 표시(수동 초과 시 배열·초과량만 보여 줌)
  const impossible = result.status === 'impossible';
  const dash = '—';
  const countColor = impossible ? 'var(--danger)' : 'var(--success)';
  return (
    <section className="panel">
      <h2 className="section-title">분석 결과</h2>
      <div className="result-grid">
        <div className="result-card">
          <div className="result-label">총 수량</div>
          <div className="result-value" style={{ color: countColor }}>{result.fit.count} PCS</div>
        </div>
        <div className="result-card">
          <div className="result-label">단순 수율</div>
          <div className="result-value">{impossible ? dash : `${result.efficiency.toFixed(1)}%`}</div>
          <div className="result-hint muted">원판 전체 면적 대비</div>
        </div>
        <div className="result-card">
          <div className="result-label">실공정 수율</div>
          <div className="result-value">{impossible ? dash : `${result.processEfficiency.toFixed(1)}%`}</div>
          <div className="result-hint muted">외곽 로스 뺀 유효 면적 대비</div>
        </div>
        <div className="result-card">
          <div className="result-label">배열</div>
          <div className="result-value">{impossible && !hasOverflow ? dash : result.layoutLabel}</div>
        </div>
        <div className="result-card full">
          <div className="result-label">{hasOverflow ? '초과 가로/세로' : '남은 가로/세로'}</div>
          <div className="result-value">
            {hasOverflow
              ? `${formatLength(result.overflowW, config.unit)} / ${formatLength(result.overflowH, config.unit)}`
              : impossible
                ? dash
                : `${formatLength(result.remainingW, config.unit)} / ${formatLength(result.remainingH, config.unit)}`}
          </div>
        </div>
      </div>
      <div className="placeholder mt-3 muted">
        {rotateLabel(config.rotateMode, result.isRotated)} · 유효영역 {formatLength(result.effectiveW, config.unit)} x {formatLength(result.effectiveH, config.unit)}
        {hasOverflow ? ' · 수동 배열이 유효영역을 초과합니다' : ''}
        {result.excludedCount > 0 ? ` · 금지구역 때문에 ${result.excludedCount}칸 제외` : ''}
        {result.invalidCount ? ` · 자유 배치 ${result.invalidCount}장이 겹치거나 영역·금지구역에 걸림` : ''}
      </div>
      {result.mix && result.mix.length > 0 && (
        <div className="table-wrap mt-2">
          <table className="compare-table mix-result">
            <caption className="sr-only">혼합 배치 제품별 수량</caption>
            <thead>
              <tr>
                <th scope="col">제품</th>
                <th scope="col">목표</th>
                <th scope="col">배치</th>
              </tr>
            </thead>
            <tbody>
              {result.mix.map((line, i) => (
                <tr key={`${line.name}-${i}`} className={line.target > 0 && line.count < line.target ? 'short' : undefined}>
                  <th scope="row"><span className={`mix-swatch mix-${i % 6}`} aria-hidden="true" />{line.name}</th>
                  <td>{line.target > 0 ? `${line.target} PCS` : '최대'}</td>
                  <td>{line.count} PCS{line.target > 0 && line.count < line.target ? ` (${line.target - line.count} 부족)` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
