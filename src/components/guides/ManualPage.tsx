import { MANUAL_TOPICS } from '../../guides/manual';
import { GuidePath } from './GuidePath';

/** 사용설명서: 화면(영역)별 사용법·용어·알아 둘 지식 */
export function ManualPage({ onGo }: { onGo: (focus?: string) => void }) {
  return (
    <main className="doc-page" aria-labelledby="manual-title">
      <div className="doc-head panel">
        <h2 id="manual-title" className="doc-title">사용설명서</h2>
        <p className="muted">화면별 사용법과 용어입니다. 업무 상황별 사례는 플레이북에 있습니다.</p>
      </div>
      {MANUAL_TOPICS.map((topic) => (
        <article key={topic.id} id={topic.id} className="panel doc-card" aria-labelledby={`${topic.id}-t`}>
          <h3 id={`${topic.id}-t`} className="doc-question"><span className="doc-id">{topic.id}</span> {topic.title}</h3>
          <dl className="doc-fields">
            <dt>목적</dt><dd>{topic.purpose}</dd>
            <dt>메뉴 경로</dt><dd><GuidePath path={topic.path} onGo={onGo} /></dd>
            <dt>사용법</dt><dd><ol>{topic.steps.map((step) => <li key={step}>{step}</li>)}</ol></dd>
            <dt>용어</dt><dd><ul>{topic.terms.map((t) => <li key={t.term}><strong>{t.term}</strong>: {t.meaning}</li>)}</ul></dd>
            <dt>알아 둘 지식</dt><dd><ul>{topic.knowledge.map((k) => <li key={k}>{k}</li>)}</ul></dd>
          </dl>
        </article>
      ))}
    </main>
  );
}
