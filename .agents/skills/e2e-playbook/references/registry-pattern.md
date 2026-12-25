# 코드 구조: 레지스트리 + 공용 페이지 + 링크 검증

플레이북과 사용설명서는 **데이터(레지스트리)**와 **화면(공용 페이지)**을 나눈다. 새 권·새 주제는 데이터만 추가하면 된다.

## 1. 레지스트리 타입 (TypeScript 예)
```ts
export type ScreenLink = { label: string; to: string };          // to = 실제 라우트
export type DemoDataset = { id: string; label: string; href?: string; note?: string };

export type ManualTopic = {
  id: string; title: string; purpose: string;
  path: ScreenLink[];            // 메뉴 경로, 마지막이 기능 화면
  steps: string[]; terms: { term: string; meaning: string }[]; knowledge: string[];
};

export type PlaybookScenario = {
  id: string;                    // 모든 권에서 유일
  question: string; path: ScreenLink[]; datasets: DemoDataset[];
  setup?: string; steps: string[]; result: string; meaning: string;
  decision: string; tips: string[]; reference?: string;
};

export type Playbook = {
  id: string; code: string;      // 예: playbook-01 / Playbook-01
  title: string; summary: string; audience: string;
  chapters: { id: string; title: string; intro: string; scenarios: PlaybookScenario[] }[];
  sources?: { title: string; url?: string; note?: string }[];
};
```

## 2. 화면
- 상단(또는 사이드) 메뉴: "플레이북"(권별 하위 메뉴), "사용설명서"를 따로 둔다.
- 목록 페이지 + 권/주제 페이지. 동적 라우트를 쓰기 어려운 정적 내보내기 환경(예: Next.js `output: export`)이면 한 페이지에 앵커(`#playbook-01`)로 나눈다.
- 메뉴 경로는 `라벨 › 라벨 › [기능 화면]`처럼 보이고 각 단계가 링크다.
- 데이터셋은 이름·설명·내려받기 링크(정적 파일)를 함께 보인다.

## 3. 테스트 (필수)
1. **링크 검증**: 레지스트리의 모든 `to`가 라우트 목록과 일치(동적 세그먼트는 패턴 일치, 앵커·쿼리는 떼고 비교).
2. **ID 유일성**: 시나리오·주제 ID가 전역에서 겹치지 않음.
3. **데이터셋 존재**: `href`가 가리키는 정적 파일이 저장소에 있음.
4. **결과 재현**(수치가 있는 앱): 데모 데이터를 엔진으로 다시 계산해 문서의 결과와 같은지 검사.
5. **메뉴 노출**: 앱 셸에 두 메뉴가 있는지 렌더 테스트 또는 정적 검사.
6. **접근성**: 새 페이지를 axe 점검 목록에 추가(있다면).

## 4. Next.js(App Router) 라우트 목록 뽑기
```ts
// src/app/**/page.tsx → "/a/[id]/b" 형태로 변환
function routeOf(file: string) {
  return "/" + file.replace(/^src\/app\/?/, "").replace(/\/?page\.tsx$/, "");
}
function matches(route: string, to: string) {
  const re = new RegExp("^" + route.replace(/\[[^\]]+\]/g, "[^/]+") + "$");
  return re.test(to.split(/[?#]/)[0].replace(/\/$/, "") || "/");
}
```
