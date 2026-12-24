import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { formatLength } from '../../features/yield-calc/units';
import type { PanelConfig, YieldResult } from '../../features/yield-calc/types';

const statusCopy = {
  ok: { label: '정상 계산', icon: CheckCircle2 },
  warning: { label: '주의 필요', icon: AlertTriangle },
  impossible: { label: '배치 불가', icon: XCircle }
};

/** 헤더 아래 한 줄: 판정 배지 + 핵심 지표 4개(수량·활용률·배열·잔여) */
export function StatusStrip({ config, result }: { config: PanelConfig; result: YieldResult }) {
  const StatusIcon = statusCopy[result.status].icon;
  const impossible = result.status === 'impossible';
  const hasOverflow = result.overflowW > 0 || result.overflowH > 0;
  const dash = '—';
  const kpis: [string, string][] = [
    ['총 수량', `${result.fit.count} PCS`],
    ['원판 활용률', impossible ? dash : `${result.efficiency.toFixed(1)}%`],
    ['배열', impossible && !hasOverflow ? dash : `${result.fit.cols} x ${result.fit.rows}`],
    [
      hasOverflow ? '초과 가로/세로' : '잔여 가로/세로',
      hasOverflow
        ? `${formatLength(result.overflowW, config.unit)} / ${formatLength(result.overflowH, config.unit)}`
        : impossible
          ? dash
          : `${formatLength(result.remainingW, config.unit)} / ${formatLength(result.remainingH, config.unit)}`
    ]
  ];
  return (
    <div className={`status-strip strip-${result.status}`} aria-live="polite">
      <div className={`status-badge status-${result.status}`}>
        <StatusIcon size={15} />
        {statusCopy[result.status].label}
      </div>
      {kpis.map(([label, value]) => (
        <div className="kpi" key={label}>
          <span className="kpi-label">{label}</span>
          <span className="kpi-value">{value}</span>
        </div>
      ))}
    </div>
  );
}
