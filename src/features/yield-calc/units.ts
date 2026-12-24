import type { UnitMode } from './types';

const MM_PER_INCH = 25.4;

export function toDisplayLength(valueMm: number, unit: UnitMode) {
  return unit === 'inch' ? valueMm / MM_PER_INCH : valueMm;
}

export function fromDisplayLength(value: number, unit: UnitMode) {
  return unit === 'inch' ? value * MM_PER_INCH : value;
}

export function formatLength(valueMm: number, unit: UnitMode, options: { compact?: boolean } = {}) {
  const value = toDisplayLength(valueMm, unit);
  if (unit === 'inch') {
    const formatted = value.toLocaleString(undefined, {
      minimumFractionDigits: options.compact ? 0 : 2,
      maximumFractionDigits: options.compact ? 2 : 3
    });
    return `${formatted} in`;
  }
  // D-04: 소수 입력(예: GAP 1.5 mm)이 정수로 반올림되어 보이지 않도록 소수 1자리까지 표시
  return `${(Math.round(value * 10) / 10).toLocaleString()} mm`;
}

/** 입력칸 표시값: mm는 소수 2자리, inch는 3자리까지(불필요한 0 제거) */
export function formatInputValue(valueMm: number, unit: UnitMode) {
  const value = toDisplayLength(valueMm, unit);
  if (!Number.isFinite(value)) return '';
  return String(Number(value.toFixed(unit === 'inch' ? 3 : 2)));
}

export function inputStep(unit: UnitMode) {
  return unit === 'inch' ? 0.01 : 1;
}

export function displayPrecision(unit: UnitMode) {
  return unit === 'inch' ? 3 : 0;
}
