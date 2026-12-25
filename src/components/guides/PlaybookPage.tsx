import { PlayCircle } from 'lucide-react';
import { useState } from 'react';
import { PLAYBOOKS, type PlaybookScenario } from '../../guides/playbooks';
import { GuidePath } from './GuidePath';

interface Props {
  onOpenDemo: (scenario: PlaybookScenario) => void;
  onGo: (focus?: string) => void;
}

/** 플레이북: 현장 질문별 사례 카드(질문 → 화면 → 데이터 → 결과 → 판단) */
export function PlaybookPage({ onOpenDemo, onGo }: Props) {
  const [bookId, setBookId] = useState(PLAYBOOKS[0].id);
  const book = PLAYBOOKS.find((item) => item.id === bookId) ?? PLAYBOOKS[0];
  return (
    <main className="doc-page" aria-labelledby="playbook-title">
      <div className="doc-head panel">
        <div className="mini-label">{book.code}</div>
        <h2 id="playbook-title" className="doc-title">{book.title}</h2>
        <p className="muted">{book.summary}</p>
        <p className="muted">대상: {book.audience}</p>
        {PLAYBOOKS.length > 1 && (
          <div className="segmented" role="group" aria-label="플레이북 권">
            {PLAYBOOKS.map((item) => (
              <button key={item.id} className={`button ${item.id === book.id ? 'active' : ''}`} aria-pressed={item.id === book.id} onClick={() => setBookId(item.id)}>
                {item.code}
              </button>
            ))}
          </div>
        )}
      </div>

      <nav className="doc-toc panel" aria-label="사례 바로가기">
        {book.chapters.map((chapter) => (
          <div key={chapter.id}>
            <div className="mini-label">{chapter.title}</div>
            <ul>
              {chapter.scenarios.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ block: 'start' }); }}>{s.id} {s.question}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {book.chapters.map((chapter) => (
        <section key={chapter.id} className="doc-chapter" aria-labelledby={chapter.id}>
          <h3 id={chapter.id} className="section-title">{chapter.title}</h3>
          <p className="doc-intro">{chapter.intro}</p>
          {chapter.scenarios.map((s) => (
            <article key={s.id} id={s.id} className="panel doc-card" aria-labelledby={`${s.id}-q`}>
              <div className="doc-card-head">
                <h4 id={`${s.id}-q`} className="doc-question"><span className="doc-id">{s.id}</span> {s.question}</h4>
                <button className="button primary" onClick={() => onOpenDemo(s)}>
                  <PlayCircle size={15} />
                  데모 열기
                </button>
              </div>
              <dl className="doc-fields">
                <dt>화면</dt><dd><GuidePath path={s.path} onGo={onGo} /></dd>
                <dt>데모 데이터</dt><dd>{s.demo.label}</dd>
                <dt>준비</dt><dd>{s.setup}</dd>
                <dt>진행</dt><dd><ol>{s.steps.map((step) => <li key={step}>{step}</li>)}</ol></dd>
                <dt>결과</dt><dd>{s.result}</dd>
                <dt>의미</dt><dd>{s.meaning}</dd>
                <dt>의사결정</dt><dd>{s.decision}</dd>
                <dt>현장 착안점</dt><dd><ul>{s.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul></dd>
              </dl>
            </article>
          ))}
        </section>
      ))}
      <p className="doc-note">결과 수치는 데모 설정을 이 앱의 계산 엔진으로 계산한 값이며, 자동 테스트가 매번 다시 계산해 본문과 같은지 확인합니다.</p>
    </main>
  );
}
