import { BookOpen, Download, HelpCircle, LayoutGrid, Moon, Palette, Sun, Workflow } from 'lucide-react';
import type { AppView } from '../../App';
import type { PanelConfig, ThemeMode } from '../../features/yield-calc/types';
import { formatLength } from '../../features/yield-calc/units';
import { themeLabels } from '../../features/theme/themes';

interface HeaderProps {
  config: PanelConfig;
  isRotated: boolean;
  theme: ThemeMode;
  view: AppView;
  onViewChange: (view: AppView) => void;
  onThemeChange: (theme: ThemeMode) => void;
  onExport: () => void;
  onHelp: () => void;
}

const themeIcons: Record<ThemeMode, JSX.Element> = {
  light: <Sun size={15} />,
  dark: <Moon size={15} />,
  blueGray: <Palette size={15} />
};

const rotateChip: Record<PanelConfig['rotateMode'], string> = { auto: '회전 자동', '0': '정방향 고정', '90': '90도 고정' };

/** 칩을 누르면 해당 설정칸으로 이동 */
const focusField = (id: string) => {
  const el = document.getElementById(id);
  el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el?.focus();
};

const views: { id: AppView; label: string; icon: JSX.Element }[] = [
  { id: 'analysis', label: '분석', icon: <LayoutGrid size={15} /> },
  { id: 'playbook', label: '플레이북', icon: <Workflow size={15} /> },
  { id: 'manual', label: '사용설명서', icon: <BookOpen size={15} /> }
];

export function Header({ config, isRotated, theme, view, onViewChange, onThemeChange, onExport, onHelp }: HeaderProps) {
  const panelText = config.panelPreset === 'custom'
    ? `원판 ${formatLength(config.panelW, config.unit)} x ${formatLength(config.panelH, config.unit)}`
    : `원판 ${config.panelPreset.replace('x', ' x ')}`;
  return (
    <header className="app-header">
      <div className="header-brand">
        <div>
          <h1 className="app-title">PCB Panel Yield Visualizer</h1>
          <div className="app-subtitle">패널 배열 수량, 수율, 잔여 공간 실시간 분석</div>
        </div>
        <div className="header-chips" aria-label="현재 조건">
          <button className="chip" title="원판 규격 설정으로 이동" onClick={() => focusField('cfg-panel-preset')}>{panelText}</button>
          <button className="chip" title="단위 설정으로 이동" onClick={() => focusField('cfg-unit')}>단위 {config.unit}</button>
          <button className="chip" title="회전 옵션 설정으로 이동" onClick={() => focusField('cfg-rotate')}>
            {rotateChip[config.rotateMode]}{config.rotateMode === 'auto' ? ` · ${isRotated ? '90도' : '정방향'}` : ''}
          </button>
        </div>
      </div>
      <nav className="segmented main-nav" aria-label="주 메뉴">
        {views.map((item) => (
          <button
            key={item.id}
            className={`button ${view === item.id ? 'active' : ''}`}
            aria-current={view === item.id ? 'page' : undefined}
            onClick={() => onViewChange(item.id)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <div className="segmented" role="group" aria-label="화면모드">
          {(['light', 'dark', 'blueGray'] as ThemeMode[]).map((item) => (
            <button
              key={item}
              className={`button ${theme === item ? 'active' : ''}`}
              onClick={() => onThemeChange(item)}
              title={`${themeLabels[item]} theme`}
            >
              {themeIcons[item]}
              <span className="btn-label">{themeLabels[item]}</span>
            </button>
          ))}
        </div>
        <button className="icon-button" title="도움말" aria-label="도움말" aria-haspopup="dialog" onClick={onHelp}>
          <HelpCircle size={17} />
        </button>
        <button className="button primary" onClick={onExport}>
          <Download size={16} />
          PNG 저장
        </button>
      </div>
    </header>
  );
}
