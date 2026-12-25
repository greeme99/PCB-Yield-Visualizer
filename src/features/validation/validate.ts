import { getMargins } from '../yield-calc/calculate';
import type { PanelConfig } from '../yield-calc/types';

export interface ValidationIssue {
  field: keyof PanelConfig | 'layout';
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export function validateConfig(config: PanelConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const positive = [
    ['panelW', '원판 W는 100mm 이상이어야 합니다.'],
    ['panelH', '원판 H는 100mm 이상이어야 합니다.'],
    ['partW', '제품 W는 10mm 이상이어야 합니다.'],
    ['partH', '제품 H는 10mm 이상이어야 합니다.']
  ] as const;

  positive.forEach(([field, message]) => {
    const min = field.startsWith('panel') ? 100 : 10;
    if (!Number.isFinite(config[field]) || config[field] < min) issues.push({ field, severity: 'error', message });
  });

  if (!Number.isFinite(config.borderLoss) || config.borderLoss < 0) {
    issues.push({ field: 'borderLoss', severity: 'error', message: '외곽 로스는 0 이상이어야 합니다.' });
  }
  if (!Number.isFinite(config.gap) || config.gap < 0) {
    issues.push({ field: 'gap', severity: 'error', message: '제품 간격은 0 이상이어야 합니다.' });
  }
  if (!Number.isFinite(config.manualCols) || config.manualCols < 0) {
    issues.push({ field: 'manualCols', severity: 'error', message: '수동 가로 수량은 0 이상이어야 합니다.' });
  }
  if (!Number.isFinite(config.manualRows) || config.manualRows < 0) {
    issues.push({ field: 'manualRows', severity: 'error', message: '수동 세로 수량은 0 이상이어야 합니다.' });
  }
  if (config.marginMode === 'custom') {
    const sides = [
      ['marginTop', '위'],
      ['marginBottom', '아래'],
      ['marginLeft', '왼쪽'],
      ['marginRight', '오른쪽']
    ] as const;
    sides.forEach(([field, label]) => {
      if (!Number.isFinite(config[field]) || config[field] < 0) {
        issues.push({ field, severity: 'error', message: `${label} 여백은 0 이상이어야 합니다.` });
      }
    });
  }
  (config.keepOuts ?? []).forEach((k, i) => {
    if (![k.x, k.y, k.w, k.h].every(Number.isFinite) || k.w < 1 || k.h < 1) {
      issues.push({ field: 'keepOuts', severity: 'error', message: `금지구역 ${i + 1}의 가로·세로는 1mm 이상이어야 합니다.` });
    } else if (k.x < 0 || k.y < 0 || k.x + k.w > config.panelW || k.y + k.h > config.panelH) {
      issues.push({ field: 'keepOuts', severity: 'error', message: `금지구역 ${i + 1}이 원판 밖으로 나갑니다.` });
    }
  });
  const m = getMargins(config);
  if (config.panelW - m.left - m.right <= 0 || config.panelH - m.top - m.bottom <= 0) {
    const what = config.marginMode === 'custom' ? '여백' : '외곽 로스';
    issues.push({ field: 'layout', severity: 'error', message: `${what}가 너무 커서 유효 작업영역이 없습니다.` });
  }
  if (config.partW > config.panelW || config.partH > config.panelH) {
    issues.push({ field: 'layout', severity: 'warning', message: '제품 크기가 원판보다 큽니다. 회전 또는 치수 조정을 확인하세요.' });
  }
  return issues;
}

export function hasBlockingIssue(issues: ValidationIssue[]) {
  return issues.some((issue) => issue.severity === 'error');
}
