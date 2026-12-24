import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** D-07: 헤더 도움말 버튼이 여는 사용 안내 */
export function HelpDialog({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dialog-header">
          <h2 className="section-title" id="help-title">사용 안내</h2>
          <button className="icon-button" ref={closeRef} aria-label="닫기" title="닫기" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <ol className="help-list">
          <li>원판 W·H, 외곽 로스, 제품 GAP, PCB W·H를 입력하면 배열 수량과 수율이 바로 계산됩니다.</li>
          <li>회전 옵션 자동은 정방향과 90도 중 더 많이 들어가는 쪽을 고릅니다.</li>
          <li>캔버스의 수동 버튼으로 가로·세로 열 수를 직접 정할 수 있습니다. 원판을 넘치면 배치 불가로 표시됩니다.</li>
          <li>단순 수율은 원판 전체 면적, 실공정 수율은 외곽 로스를 뺀 유효 면적 기준입니다.</li>
          <li>최적화 가이드는 PCB 크기를 얼마나 줄이면 수량이 늘고, 얼마까지 늘려도 되는지 알려 줍니다.</li>
          <li>계산된 조건은 최근 이력에 자동 저장되고, 프리셋 저장으로 자주 쓰는 조건을 보관할 수 있습니다.</li>
          <li>입력 오류가 있으면 결과 대신 배치 불가로 표시됩니다. 경고만 있으면 주의 필요로 표시됩니다.</li>
        </ol>
      </div>
    </div>
  );
}
