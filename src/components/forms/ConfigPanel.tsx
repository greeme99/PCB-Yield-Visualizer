import { RotateCcw, Save } from 'lucide-react';
import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { formatInputValue, fromDisplayLength, inputStep, toDisplayLength } from '../../features/yield-calc/units';
import type { PanelConfig, PlacementMode } from '../../features/yield-calc/types';
import type { ValidationIssue } from '../../features/validation/validate';

interface ConfigPanelProps {
  config: PanelConfig;
  issues: ValidationIssue[];
  placementMode: PlacementMode;
  onChange: (patch: Partial<PanelConfig>) => void;
  onPlacementModeChange: (mode: PlacementMode) => void;
  onReset: () => void;
  onSavePreset: (name: string) => void;
}

/**
 * D-02·D-04: 입력 중인 문자열을 그대로 유지한다.
 * - 빈 칸이나 숫자가 아닌 값은 저장하지 않는다(0으로 계산되지 않음).
 * - 매 키 입력마다 소수 자릿수로 다시 그리지 않아 1.5, 9.7 같은 소수를 자연스럽게 입력할 수 있다.
 * - 포커스가 빠지면 저장된 값으로 표시를 정리한다.
 */
function useDraftNumber(display: string, commit: (value: number) => void) {
  const [draft, setDraft] = useState(display);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(display);
      return;
    }
    // X-04: 입력칸에 포커스가 있는 동안 바깥에서 값이 바뀌면(설정 파일 열기·이력 적용 등) 새 값을 보여 줌.
    // 내가 입력한 값의 표시 반올림(1.50 → 1.5, inch 셋째 자리)만큼의 차이는 무시해 타이핑을 방해하지 않음
    setDraft((current) => (Math.abs(Number(current) - Number(display)) > 0.01 ? display : current));
  }, [display, focused]);

  return {
    value: focused ? draft : display,
    onFocus: () => {
      setDraft(display);
      setFocused(true);
    },
    onBlur: () => {
      setFocused(false);
      setDraft(display);
    },
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const text = event.target.value;
      setDraft(text);
      if (text.trim() === '') return;
      const value = Number(text);
      if (Number.isFinite(value)) commit(value);
    }
  };
}

type FieldKey = ValidationIssue['field'];

/** 해당 입력칸 바로 아래에 오류(빨강)·경고(주황) 문구를 표시 */
function FieldMessages({ issues }: { issues: ValidationIssue[] }) {
  return (
    <>
      {issues.map((issue) => (
        <div
          className={`message message-${issue.severity}`}
          role={issue.severity === 'error' ? 'alert' : 'status'}
          key={`${issue.field}-${issue.message}`}
        >
          {issue.message}
        </div>
      ))}
    </>
  );
}

function stateClass(issues: ValidationIssue[]) {
  if (issues.some((issue) => issue.severity === 'error')) return ' input-error';
  if (issues.some((issue) => issue.severity === 'warning')) return ' input-warning';
  return '';
}

function LengthField({
  label,
  valueMm,
  minMm = 0,
  unit,
  issues = [],
  onChange
}: {
  label: string;
  valueMm: number;
  minMm?: number;
  unit: PanelConfig['unit'];
  issues?: ValidationIssue[];
  onChange: (valueMm: number) => void;
}) {
  const draft = useDraftNumber(formatInputValue(valueMm, unit), (value) => onChange(fromDisplayLength(value, unit)));
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`input${stateClass(issues)}`}
        type="number"
        min={toDisplayLength(minMm, unit)}
        step={inputStep(unit)}
        aria-invalid={issues.some((issue) => issue.severity === 'error') || undefined}
        {...draft}
      />
      <FieldMessages issues={issues} />
    </div>
  );
}

function CountField({ label, value, issues = [], onChange }: { label: string; value: number; issues?: ValidationIssue[]; onChange: (value: number) => void }) {
  const draft = useDraftNumber(String(value), (next) => onChange(Math.max(0, Math.floor(next))));
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className={`input${stateClass(issues)}`} type="number" min={0} step={1} {...draft} />
      <FieldMessages issues={issues} />
    </div>
  );
}

export function ConfigPanel({
  config,
  issues,
  placementMode,
  onChange,
  onPlacementModeChange,
  onReset,
  onSavePreset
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
            <div className="segmented stable-segmented" role="group" aria-labelledby="cfg-placement-label">
              <button className={`button ${placementMode === 'auto' ? 'active' : ''}`} aria-pressed={placementMode === 'auto'} onClick={() => onPlacementModeChange('auto')}>자동 최적</button>
              <button className={`button ${placementMode === 'manual' ? 'active' : ''}`} aria-pressed={placementMode === 'manual'} onClick={() => onPlacementModeChange('manual')}>수동 고정</button>
            </div>
          </div>
          {placementMode === 'manual' && (
            <>
              <CountField label="수동 가로 수량" value={config.manualCols} issues={of('manualCols')} onChange={(manualCols) => onChange({ manualCols })} />
              <CountField label="수동 세로 수량" value={config.manualRows} issues={of('manualRows')} onChange={(manualRows) => onChange({ manualRows })} />
            </>
          )}
        </div>
        {general.length > 0 && (
          <div className="mt-2 grid gap-2">
            <FieldMessages issues={general} />
          </div>
        )}
      </fieldset>

      {/* F-21: 공정 제약 — 변마다 다른 여백(클램프 레일·툴링홀·가이드홀 자리) */}
      <details className="mt-3 advanced-options" open={config.marginMode === 'custom'}>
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
          툴링홀·가이드홀은 보통 클램프 레일(여백) 안에 둡니다. 구멍 자리만큼 해당 변의 여백을 넓혀 반영하세요. V-cut은 제품 GAP을 0에 가깝게 두면 됩니다.
        </p>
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
