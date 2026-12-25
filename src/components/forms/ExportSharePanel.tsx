import { FileJson, FileSpreadsheet, FolderOpen, Link2, Printer, Sheet } from 'lucide-react';
import { buildWorkbook, downloadBytes } from '../../services/export/xlsx';
import { useRef, useState } from 'react';
import type { OptimizationGuide, PanelConfig, PlacementMode, YieldResult } from '../../features/yield-calc/types';
import { buildShareUrl, downloadText, fromSetupJson, toResultCsv, toSetupJson, type SharedSetup } from '../../services/export/share';

interface Props {
  config: PanelConfig;
  placementMode: PlacementMode;
  result: YieldResult;
  guide: OptimizationGuide;
  onLoad: (setup: SharedSetup) => void;
}

/** F-30 데이터 내보내기 · F-31 공유 */
export function ExportSharePanel({ config, placementMode, result, guide, onLoad }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [link, setLink] = useState('');
  const setup = { config, placementMode };

  const copyLink = async () => {
    const url = buildShareUrl(setup, window.location);
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ kind: 'ok', text: '링크를 복사했어요. 받는 사람이 열면 같은 조건으로 계산됩니다.' });
    } catch {
      // 클립보드 권한이 없으면 아래 칸에서 직접 복사
      setNotice({ kind: 'ok', text: '아래 링크를 복사해 전달하세요.' });
    }
  };

  const openFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const loaded = fromSetupJson(await file.text());
      onLoad(loaded);
      setNotice({ kind: 'ok', text: `설정 파일을 불러왔어요: ${file.name}` });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : '설정 파일을 읽지 못했습니다.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="panel mt-3 export-panel" aria-labelledby="export-title">
      <h2 className="section-title" id="export-title">내보내기 · 공유</h2>
      <div className="export-grid">
        <button className="button" onClick={() => downloadText(toResultCsv(setup, result, guide), 'PCB_Yield_Result.csv', 'text/csv;charset=utf-8')}>
          <FileSpreadsheet size={15} />
          CSV 저장
        </button>
        <button id="cfg-export-xlsx" className="button" onClick={() => downloadBytes(buildWorkbook(setup, result, guide).bytes, 'PCB_Yield_Result.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}>
          <Sheet size={15} />
          엑셀 저장
        </button>
        <button className="button" onClick={() => window.print()}>
          <Printer size={15} />
          리포트 인쇄
        </button>
        <button className="button" onClick={copyLink}>
          <Link2 size={15} />
          링크 복사
        </button>
        <button className="button" onClick={() => downloadText(toSetupJson(setup), 'PCB_Yield_Setup.json', 'application/json')}>
          <FileJson size={15} />
          설정 파일 저장
        </button>
        <button className="button" onClick={() => fileRef.current?.click()}>
          <FolderOpen size={15} />
          설정 파일 열기
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-label="설정 파일 선택"
          onChange={(event) => openFile(event.target.files?.[0])}
        />
      </div>
      {link && (
        <div className="field mt-2">
          <label htmlFor="share-link">공유 링크</label>
          <input id="share-link" className="input" readOnly value={link} onFocus={(event) => event.target.select()} />
        </div>
      )}
      {notice && (
        <div className={`message mt-2 ${notice.kind === 'error' ? 'message-error' : 'message-ok'}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
          {notice.text}
        </div>
      )}
    </section>
  );
}
