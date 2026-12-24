import type { ReactNode } from 'react';

export type SideTab = 'guide' | 'history' | 'glossary';

const tabs: { id: SideTab; label: string }[] = [
  { id: 'guide', label: '최적화 가이드' },
  { id: 'history', label: '이력·프리셋' },
  { id: 'glossary', label: '용어·계산식' }
];

/** 오른쪽 판정 패널 아래의 탭(가이드 / 이력·프리셋 / 용어) */
export function SidePanelTabs({ active, onChange, children }: { active: SideTab; onChange: (tab: SideTab) => void; children: ReactNode }) {
  return (
    <div className="side-tabs">
      <div className="tab-list" role="tablist" aria-label="판정 패널">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`tabpanel-${tab.id}`}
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
