import { ChevronRight } from 'lucide-react';
import type { GuidePathItem } from '../../guides/playbooks';

/** 메뉴 경로: 각 단계가 링크이고 누르면 분석 화면의 해당 위치로 이동 */
export function GuidePath({ path, onGo }: { path: GuidePathItem[]; onGo: (focus?: string) => void }) {
  return (
    <nav className="guide-path" aria-label="화면 경로">
      {path.map((item, index) => (
        <span className="guide-path-item" key={`${item.label}-${index}`}>
          {index > 0 && <ChevronRight size={13} aria-hidden="true" />}
          <button className="link-button" onClick={() => onGo(item.focus)}>{item.label}</button>
        </span>
      ))}
    </nav>
  );
}
