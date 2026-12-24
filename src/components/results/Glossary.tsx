/** 용어·계산식 탭: 결과 카드의 지표가 무엇을 뜻하는지 정리 */
export function Glossary() {
  const rows: [string, string][] = [
    ['유효영역', '원판 W·H에서 외곽 로스를 양쪽 모두 뺀 작업 영역'],
    ['배열 수', '(유효영역 + GAP) ÷ (제품 + GAP)의 정수 부분'],
    ['단순 수율', '제품 면적 합 ÷ 원판 전체 면적 × 100'],
    ['실공정 수율', '제품 면적 합 ÷ 유효영역 면적 × 100'],
    ['정상 계산', '배치가 되고 입력 경고가 없음'],
    ['주의 필요', '배치는 되지만 입력 경고가 있음(예: 제품이 원판보다 큼)'],
    ['배치 불가', '입력 오류가 있거나, 한 장도 안 들어가거나, 수동 배열이 넘침']
  ];
  return (
    <section className="panel">
      <h2 className="section-title">용어 · 계산식</h2>
      <dl className="glossary">
        {rows.map(([term, desc]) => (
          <div className="glossary-row" key={term}>
            <dt>{term}</dt>
            <dd>{desc}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
