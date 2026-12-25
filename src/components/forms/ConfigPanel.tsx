import { RotateCcw, Save } from 'lucide-react';
import { CountField, FieldMessages, LengthField, type FieldKey } from './fields';
import type { PanelConfig, PlacementMode } from '../../features/yield-calc/types';
import type { ReactNode } from 'react';
import { KeepOutEditor } from './LayoutEditors';
import type { ValidationIssue } from '../../features/validation/validate';

interface ConfigPanelProps {
  config: PanelConfig;
  issues: ValidationIssue[];
  placementMode: PlacementMode;
  onChange: (patch: Partial<PanelConfig>) => void;
  onPlacementModeChange: (mode: PlacementMode) => void;
  onReset: () => void;
  onSavePreset: (name: string) => void;
  /** 배열 방식별 추가 입력(자유 배치 조작, 혼합 제품 목록) */
  modePanel?: ReactNode;
}

export function ConfigPanel({
  config,
  issues,
  placementMode,
  onChange,
  onPlacementModeChange,
  onReset,
  onSavePreset,
  modePanel
}: ConfigPanelProps) {
  const unitLabel = config.unit === 'inch' ? 'inch' : 'mm';
  const of = (field: FieldKey) => issues.filter((issue) => issue.field === field);
  // 입력칸이 화면에 없는 항목(공통 레이아웃 문제 등)은 그룹 아래에 모아서 표시
  const shown: FieldKey[] = ['partW', 'partH', 'borderLoss', 'gap'];
  if (config.marginMode === 'custom') shown.push('marginTop', 'marginBottom', 'marginLeft', 'marginRight');
  if (config.panelPreset === 'custom') shown.push('panelW', 'panelH');
  if (placementMode === 'manual') shown.push('manualCols', 'manualRows');
  const general = issues.filter((issue) => !shown.includes(issue.field));
  return (
    <section className="panel">
      <h2 className="section-title">규격 설정</h2>

      <fieldset className="form-group">
        <legend className="group-title">원판</legend>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="cfg-panel-preset">원판 규격</label>
            <select id="cfg-panel-preset" className="select" value={config.panelPreset} onChange={(event) => onChange({ panelPreset: event.target.value as PanelConfig['panelPreset'] })}>
              <option value="1000x1000">1000 x 1000 (레귤러)</option>
              <option value="1200x1000">1200 x 1000 (점보)</option>
              <option value="custom">직접 입력</option>
            </select>
          </div>
          <div className="field full">
            <label htmlFor="cfg-unit">단위</label>
            <select id="cfg-unit" className="select" value={config.unit} onChange={(event) => onChange({ unit: event.target.value as PanelConfig['unit'] })}>
              <option value="mm">mm</option>
              <option value="inch">inch</option>
            </select>
          </div>
          {config.panelPreset === 'custom' && (
            <>
              <LengthField label={`원판 W (${unitLabel})`} minMm={100} unit={config.unit} valueMm={config.panelW} issues={of('panelW')} onChange={(panelW) => onChange({ panelW })} />
              <LengthField label={`원판 H (${unitLabel})`} minMm={100} unit={config.unit} valueMm={config.panelH} issues={of('panelH')} onChange={(panelH) => onChange({ panelH })} />
            </>
          )}
        </div>
      </fieldset>

      <fieldset className="form-group">
        <legend className="group-title">제품</legend>
        <div className="form-grid">
          <LengthField label={`제품 W (${unitLabel})`} minMm={10} unit={config.unit} valueMm={config.partW} issues={of('partW')} onChange={(partW) => onChange({ partW })} />
          <LengthField label={`제품 H (${unitLabel})`} minMm={10} unit={config.unit} valueMm={config.partH} issues={of('partH')} onChange={(partH) => onChange({ partH })} />
          <div className="field full">
            <label htmlFor="cfg-rotate">회전 옵션</label>
            <select id="cfg-rotate" className="select" value={config.rotateMode} onChange={(event) => onChange({ rotateMode: event.target.value as PanelConfig['rotateMode'] })}>
              <option value="auto">최적 수량 (자동)</option>
              <option value="0">정방향 고정</option>
              <option value="90">90도 회전 고정</option>
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="form-group">
        <legend className="group-title">공정 조건 · 배열</legend>
        <div className="form-grid">
          {config.marginMode === 'custom'
            ? <div className="field"><span className="field-label">외곽 로스</span><div className="muted option-note">고급 공정 옵션의 변별 여백 사용 중</div></div>
            : <LengthField label={`외곽 로스 (${unitLabel})`} unit={config.unit} valueMm={config.borderLoss} issues={of('borderLoss')} onChange={(borderLoss) => onChange({ borderLoss })} />}
          <LengthField label={`제품 GAP (${unitLabel})`} unit={config.unit} valueMm={config.gap} issues={of('gap')} onChange={(gap) => onChange({ gap })} />
          <div className="field full">
            <label id="cfg-placement-label">배열 방식</label>
            <div className="segmented stable-segmented four-modes" role="group" aria-labelledby="cfg-placement-label">
              {([['auto', '자동 최적'], ['manual', '수동 고정'], ['free', '자유 배치'], ['mix', '혼합 배치']] as const).map(([mode, label]) => (
                <button key={mode} id={`cfg-mode-${mode}`} className={`button ${placementMode === mode ? 'active' : ''}`} aria-pressed={placementMode === mode} onClick={() => onPlacementModeChange(mode)}>{label}</button>
              ))}
            </div>
          </div>
          {placementMode === 'manual' && (
            <>
              <CountField label="수동 가로 수량" value={config.manualCols} issues={of('manualCols')} onChange={(manualCols) => onChange({ manualCols })} />
              <CountField label="수동 세로 수량" value={config.manualRows} issues={of('manualRows')} onChange={(manualRows) => onChange({ manualRows })} />
            </>
          )}
        </div>
        {modePanel}
        {general.length > 0 && (
          <div className="mt-2 grid gap-2">
            <FieldMessages issues={general} />
          </div>
        )}
      </fieldset>

      {/* F-21: 공정 제약 — 변마다 다른 여백(클램프 레일·툴링홀·가이드홀 자리) */}
      <details className="mt-3 advanced-options" open={config.marginMode === 'custom' || (config.keepOuts?.length ?? 0) > 0}>
        <summary className="mini-label">고급 공정 옵션</summary>
        <div className="form-grid mt-2">
          <div className="field full check-field">
            <input
              id="cfg-margin-custom"
              type="checkbox"
              checked={config.marginMode === 'custom'}
              onChange={(event) => onChange(event.target.checked
                ? { marginMode: 'custom', marginTop: config.borderLoss, marginBottom: config.borderLoss, marginLeft: config.borderLoss, marginRight: config.borderLoss }
                : { marginMode: 'uniform' })}
            />
            <label htmlFor="cfg-margin-custom">상·하·좌·우 여백 따로 입력</label>
          </div>
          {config.marginMode === 'custom' && (
            <>
              <LengthField label={`위 여백 (${unitLabel})`} unit={config.unit} valueMm={config.marginTop} issues={of('marginTop')} onChange={(marginTop) => onChange({ marginTop })} />
              <LengthField label={`아래 여백 (${unitLabel})`} unit={config.unit} valueMm={config.marginBottom} issues={of('marginBottom')} onChange={(marginBottom) => onChange({ marginBottom })} />
              <LengthField label={`왼쪽 여백 (${unitLabel})`} unit={config.unit} valueMm={config.marginLeft} issues={of('marginLeft')} onChange={(marginLeft) => onChange({ marginLeft })} />
              <LengthField label={`오른쪽 여백 (${unitLabel})`} unit={config.unit} valueMm={config.marginRight} issues={of('marginRight')} onChange={(marginRight) => onChange({ marginRight })} />
            </>
          )}
        </div>
        <p className="muted mt-2 option-note">
          툴링홀·가이드홀이 클램프 레일(여백) 안에 있으면 해당 변의 여백을 넓혀 반영하세요. 원판 안쪽에 있으면 아래 금지구역으로 넣습니다. V-cut은 제품 GAP을 0에 가깝게 두면 됩니다.
        </p>
        <KeepOutEditor config={config} onChange={onChange} />
      </details>

      <div className="toolbar mt-3">
        <button className="button" onClick={() => onSavePreset(window.prompt('프리셋 이름을 입력하세요') ?? '')}>
          <Save size={15} />
          프리셋 저장
        </button>
        <button className="button" onClick={onReset}>
          <RotateCcw size={15} />
          초기화
        </button>
      </div>
    </section>
  );
}
