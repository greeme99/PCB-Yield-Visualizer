import type { KeyboardEvent, ReactNode } from 'react';

export type SideTab = 'guide' | 'history' | 'compare' | 'glossary';

const tabs: { id: SideTab; label: string }[] = [
  { id: 'guide', label: '최적화 가이드' },
  { id: 'history', label: '이력·프리셋' },
  { id: 'compare', label: '비교' },
  { id: 'glossary', label: '용어·계산식' }
];

/** 오른쪽 판정 패널 아래의 탭(가이드 / 이력·프리셋 / 용어) */
export function SidePanelTabs({ active, onChange, children }: { active: SideTab; onChange: (tab: SideTab) => void; children: ReactNode }) {
  return (
    <div className="side-tabs">
      <div className="tab-list" role="tablist" aria-label="판정 패널" onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        // 탭 목록 키보드 이동(WAI-ARIA 탭 패턴): ←/→, Home/End
        const index = tabs.findIndex((tab) => tab.id === active);
        let next = -1;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next < 0) return;
        event.preventDefault();
        onChange(tabs[next].id);
        window.requestAnimationFrame(() => document.getElementById(`tab-${tabs[next].id}`)?.focus());
      }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`tabpanel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            className={`tab ${active === tab.id ? 'active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel" id={`tabpanel-${active}`} aria-labelledby={`tab-${active}`}>
        {children}
      </div>
    </div>
  );
}
