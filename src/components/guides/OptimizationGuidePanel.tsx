import { ArrowDownToLine, Gauge } from 'lucide-react';
import { formatLength } from '../../features/yield-calc/units';
import type { OptimizationGuide, OptimizationItem, PanelConfig } from '../../features/yield-calc/types';

interface Props {
  guide: OptimizationGuide;
  config: PanelConfig;
  /** 입력 오류가 있으면 가이드를 보여 주지 않음 */
  blocked?: boolean;
  /** 현재 배치가 90도 회전인지. 회전 시 제품 W가 세로 방향 수량을 결정함 */
  rotated?: boolean;
  /** 현재 배치 수량(제안 수량과 비교 표시용) */
  currentCount?: number;
  onApply: (patch: Partial<PanelConfig>) => void;
}

function GuideAction({
  title,
  item,
  field,
  config,
  currentCount,
  onApply
}: {
  title: string;
  currentCount?: number;
  item: OptimizationItem | null;
  field: 'partW' | 'partH';
  config: PanelConfig;
  onApply: Props['onApply'];
}) {
  if (!item) {
    return (
      <div className="guide-card">
        <div className="mini-label">{title}</div>
        <div className="muted mt-2">범위 외</div>
      </div>
    );
  }
  const sign = item.delta > 0 ? '+' : item.delta < 0 ? '-' : '';
  // D-09: 변화량이 0이면 "(0 mm)" 대신 현재 값이 한계임을 표시
  const deltaLabel = item.delta === 0 ? '현재 값' : `${sign}${formatLength(Math.abs(item.delta), config.unit)}`;
  return (
    <div className="guide-card">
      <div className="mini-label">{title}</div>
      <button className="button guide-action" onClick={() => onApply({ [field]: item.value })}>
        <span>{formatLength(item.value, config.unit)} ({deltaLabel})</span>
        <ArrowDownToLine size={15} />
      </button>
      <div className="muted mt-2">
        {currentCount !== undefined && item.count !== currentCount
          ? <>수량 {currentCount} → {item.count} PCS <span className="guide-delta">(+{item.count - currentCount})</span></>
          : <>예상 수량 {item.count} PCS (유지)</>}
        {item.rotates ? ' · 회전 전환' : ''}
      </div>
    </div>
  );
}

export function OptimizationGuidePanel({ guide, config, blocked = false, rotated = false, currentCount, onApply }: Props) {
  // D-09: 90도 회전 배치에서는 제품 W가 원판 세로 방향에 놓이므로 가로/세로 문구를 바꿔 표시
  const wAxis = rotated ? '세로' : '가로';
  const hAxis = rotated ? '가로' : '세로';
  if (blocked) {
    return (
      <section className="panel">
        <h2 className="section-title">
          <Gauge size={16} />
          최적화 사이즈 가이드
        </h2>
        <div className="placeholder muted">입력 오류를 고치면 추천 크기가 표시됩니다.</div>
      </section>
    );
  }
  return (
    <section className="panel">
      <h2 className="section-title">
        <Gauge size={16} />
        최적화 사이즈 가이드
      </h2>
      <div className="guide-grid">
        <div className="guide-card full">
          <div className="mini-label">현재 제품 크기</div>
          <strong>{formatLength(config.partW, config.unit)} x {formatLength(config.partH, config.unit)}</strong>
        </div>
        <GuideAction title={`${wAxis} 1줄 추가 가능 (제품 W)`} item={guide.widthAdd} field="partW" config={config} currentCount={currentCount} onApply={onApply} />
        <GuideAction title={`${wAxis} 수량 한계 (제품 W)`} item={guide.widthLimit} field="partW" config={config} currentCount={currentCount} onApply={onApply} />
        <GuideAction title={`${hAxis} 1줄 추가 가능 (제품 H)`} item={guide.heightAdd} field="partH" config={config} currentCount={currentCount} onApply={onApply} />
        <GuideAction title={`${hAxis} 수량 한계 (제품 H)`} item={guide.heightLimit} field="partH" config={config} currentCount={currentCount} onApply={onApply} />
      </div>
    </section>
  );
}
