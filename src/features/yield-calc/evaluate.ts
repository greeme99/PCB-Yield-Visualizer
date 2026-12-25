import { hasBlockingIssue, validateConfig, type ValidationIssue } from '../validation/validate';
import { calculateYield } from './calculate';
import type { PanelConfig, PlacementMode, YieldResult } from './types';

/**
 * 화면에 보이는 판정과 같은 결과: 계산 + 입력 검증.
 * D-01: 입력 오류가 있으면 계산 결과를 쓰지 않고 '배치 불가'로 처리
 * D-05: '주의 필요'는 수율이 아니라 검증 경고가 있을 때만 표시
 */
export function applyValidation(result: YieldResult, issues: ValidationIssue[]): YieldResult {
  if (hasBlockingIssue(issues)) {
    const fit = { ...result.fit, cols: 0, rows: 0, count: 0 };
    return { ...result, fit, placements: [], layoutLabel: '—', usedW: 0, usedH: 0, remainingW: 0, remainingH: 0, overflowW: 0, overflowH: 0, efficiency: 0, processEfficiency: 0, status: 'impossible' };
  }
  if (result.status === 'ok' && issues.some((issue) => issue.severity === 'warning')) {
    return { ...result, status: 'warning' };
  }
  return result;
}

export function evaluate(config: PanelConfig, placementMode: PlacementMode = 'auto'): YieldResult {
  return applyValidation(calculateYield(config, placementMode), validateConfig(config));
}
