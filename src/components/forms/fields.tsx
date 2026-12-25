import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { formatInputValue, fromDisplayLength, inputStep, toDisplayLength } from '../../features/yield-calc/units';
import type { PanelConfig } from '../../features/yield-calc/types';
import type { ValidationIssue } from '../../features/validation/validate';

/**
 * D-02·D-04: 입력 중인 문자열을 그대로 유지한다.
 * - 빈 칸이나 숫자가 아닌 값은 저장하지 않는다(0으로 계산되지 않음).
 * - 매 키 입력마다 소수 자릿수로 다시 그리지 않아 1.5, 9.7 같은 소수를 자연스럽게 입력할 수 있다.
 * - 포커스가 빠지면 저장된 값으로 표시를 정리한다.
 */
export function useDraftNumber(display: string, commit: (value: number) => void) {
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

export type FieldKey = ValidationIssue['field'];

/** 해당 입력칸 바로 아래에 오류(빨강)·경고(주황) 문구를 표시 */
export function FieldMessages({ issues }: { issues: ValidationIssue[] }) {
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

export function stateClass(issues: ValidationIssue[]) {
  if (issues.some((issue) => issue.severity === 'error')) return ' input-error';
  if (issues.some((issue) => issue.severity === 'warning')) return ' input-warning';
  return '';
}

export function LengthField({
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

export function CountField({ label, value, issues = [], onChange }: { label: string; value: number; issues?: ValidationIssue[]; onChange: (value: number) => void }) {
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

