import { formatLength } from '../../features/yield-calc/units';
import type { PanelConfig, PlacementMode } from '../../features/yield-calc/types';
import type { SavedPreset, SavedRun } from '../../features/persistence/storage';

interface Props {
  history: SavedRun[];
  presets: SavedPreset[];
  onApply: (config: PanelConfig, placementMode?: PlacementMode) => void;
}

export function HistoryPresetPanel({ history, presets, onApply }: Props) {
  return (
    <section className="panel">
      <h2 className="section-title">최근 이력 / 프리셋</h2>
      <div className="history-list">
        {presets.length === 0 && history.length === 0 && (
          <div className="placeholder muted">조건 변경 시 최근 계산 이력이 쌓이고, 저장한 프리셋은 여기에서 즉시 재적용할 수 있습니다.</div>
        )}
        {presets.map((preset) => (
          <button className="history-row" key={preset.id} onClick={() => onApply(preset.config, preset.placementMode)}>
            <strong>{preset.name}</strong>
            <div className="muted">
              {formatLength(preset.config.panelW, preset.config.unit)} x {formatLength(preset.config.panelH, preset.config.unit)}
              {' · '}
              {formatLength(preset.config.partW, preset.config.unit)} x {formatLength(preset.config.partH, preset.config.unit)}
            </div>
            <div className="muted history-detail">{conditionSummary(preset.config, preset.placementMode)}</div>
          </button>
        ))}
        {history.map((item) => (
          <button className="history-row" key={item.id} onClick={() => onApply(item.config, item.placementMode)}>
            <strong>{item.count} PCS · {item.impossible ? '배치 불가' : `${item.efficiency.toFixed(1)}%`}</strong>
            <div className="muted">
              {new Date(item.createdAt).toLocaleTimeString()}
              {' · '}
              {formatLength(item.config.partW, item.config.unit)} x {formatLength(item.config.partH, item.config.unit)}
            </div>
            <div className="muted history-detail">{conditionSummary(item.config, item.placementMode)}</div>
          </button>
        ))}
      </div>
    </section>
  );
}

const rotateText: Record<PanelConfig['rotateMode'], string> = { auto: '회전 자동', '0': '정방향', '90': '90도' };

/** D-06: 이력·프리셋 항목을 구분할 수 있도록 원판·로스·GAP·회전·배열 방식을 함께 표시 */
function conditionSummary(config: PanelConfig, placementMode?: PlacementMode) {
  const parts = [
    `원판 ${formatLength(config.panelW, config.unit)} x ${formatLength(config.panelH, config.unit)}`,
    `로스 ${formatLength(config.borderLoss, config.unit)}`,
    `GAP ${formatLength(config.gap, config.unit)}`,
    rotateText[config.rotateMode]
  ];
  if (placementMode === 'manual') parts.push(`수동 ${config.manualCols}x${config.manualRows}`);
  if (placementMode === 'free') parts.push(`자유 배치 ${config.freeParts?.length ?? 0}장`);
  if (placementMode === 'mix') parts.push(`혼합 ${(config.mixItems ?? []).map((item) => item.name).join('·')}`);
  if (config.keepOuts?.length) parts.push(`금지구역 ${config.keepOuts.length}곳`);
  return parts.join(' · ');
}
