# PCB Yield Visualizer 적용 프로필

e2e-playbook 범용 절차를 PCB Yield Visualizer(PCB 원판 위 제품 배열 수량·수율 계산 앱)에 쓸 때의 기준이다.
범용 절차(`phases.md`, `checklist.md`)는 그대로 두고, 이 파일이 화면·데이터·현장 기준을 덧붙인다.

## 1. 앱 구조 (2026-12-25 기준)
- 프론트 전용: React 18 + TypeScript + Vite(base `/PCB-Yield-Visualizer/`) + Zustand. 서버·API 없음. 입력값·테마·이력·프리셋은 브라우저 localStorage에 저장.
- 계산 엔진: `src/features/yield-calc/calculate.ts`의 `calculateYield(config, placementMode)`와 `calculateOptimizationGuide(config)`. 입력 검증은 `src/features/validation/validate.ts`(`validateConfig`, `hasBlockingIssue`).
- 표준 명령: `npm ci` → `npm test`(Vitest) → `npm run build`(tsc + vite + 단일 HTML). E2E는 `npm run test:e2e`(Playwright, Chromium).
- CI: `.github/workflows/e2e.yml`(ubuntu-24.04 고정, 단위 → E2E·화면·접근성), `pages.yml`(GitHub Pages 배포), `smoke-live.yml`(배포 직후 실제 사이트에서 `@smoke`).
- 배포 주소: https://greeme99.github.io/PCB-Yield-Visualizer/
- 클라우드 작업 환경에서는 Playwright 브라우저 내려받기가 막혀 있다. E2E·화면 회귀는 GitHub Actions에서만 돌린다.

### 화면 (라우트 없음, 한 페이지 + 주소 해시)
| 보기 | 진입점 | 구성 |
|---|---|---|
| 분석(기본) | 상단 주 메뉴 "분석", 주소 해시 없음 | 헤더 칩 · 상태 스트립 · 입력 패널(왼쪽) · 캔버스+툴바(가운데) · 분석 결과+판정 패널 탭(오른쪽) |
| 플레이북 | 주 메뉴 "플레이북", `#playbook` | `src/guides/playbooks.ts` 레지스트리 → `src/components/guides/PlaybookPage.tsx` |
| 사용설명서 | 주 메뉴 "사용설명서", `#manual` | `src/guides/manual.ts` 레지스트리 → `src/components/guides/ManualPage.tsx` |

분석 화면 안의 이동 대상(메뉴 경로 링크의 `focus`): `cfg-panel-preset`(원판 규격), `cfg-unit`(단위), `cfg-rotate`(회전 옵션), `cfg-mode-auto|manual|free|mix`(배열 방식), `cfg-keepout-add`(금지구역 추가), `cfg-export-xlsx`(엑셀 저장),
`tab-guide` / `tab-history` / `tab-compare` / `tab-glossary`(판정 패널 탭). 새 대상을 쓰면 `tests/playbooks.test.ts`의 허용 목록에도 넣는다.
대화상자: 도움말(헤더 `?`). 내보내기: 헤더 "PNG 저장", 왼쪽 "내보내기 · 공유"(CSV 저장, 리포트 인쇄, 링크 복사, 설정 파일 저장·열기).
공유 링크는 `?panel=..&w=..&h=..&gap=..&loss=..`(또는 `m=위,아래,왼쪽,오른쪽`)`&rot=..&unit=..[&mode=manual&cols=..&rows=..]` 형식이고, 열면 적용 후 주소에서 지운다.

### 데모 데이터
- 기본 조건 = 데모 기본값: 레귤러 1000×1000, 제품 245×245, 외곽 로스 5, GAP 2, 회전 자동, mm → 16 PCS, 원판 활용률 96.0%.
- 플레이북 "데모 열기"는 기본 조건에 사례의 `demo.config`를 덮어쓰고 `demo.placementMode`(없으면 자동)로 분석 화면을 연다.

## 2. 패널 배열 시나리오 축
시나리오는 "조건 입력 → 계산 → 판정 → 비교·결정 → 기록(이력·프리셋·PNG)" 한 바퀴를 단위로 만든다.

| 축 | 볼 것 | 근거 |
|---|---|---|
| 원판 | 레귤러·점보·직접 입력, 최소치 미만 | `panelPreset`, 검증 규칙 |
| 제품 크기 | 한 줄이 들어가는 경계(계단), 최소치 미만, 원판보다 큼 | 가이드, B-01·B-02 |
| 회전 | 자동·정방향·90도, 자동 = 두 방향 중 큰 수량 | P-03, N-03~05 |
| 공정 여유 | 외곽 로스(클램프 레일), 상·하·좌·우 변별 여백, GAP(라우팅 폭), 0·소수·음수 | E-01·E-02, B-03·B-05, F-01~F-03 |
| 비교 | 조건 A ↔ 현재, 제품별 단독 계산 | F-04~F-06 |
| 내보내기·공유 | CSV, 인쇄 리포트, 링크, 설정 파일 | F-07~F-11 |
| 배열 방식 | 자동 최적 / 수동 고정 / 자유 배치 / 혼합 배치, 수동 초과 시 배치 불가와 초과량 | E-05, P-07, H-03~H-10 |
| 금지구역 | 원판 안쪽 사각형, GAP 간격, 여백 안 구역 무시 | H-01·H-02, PB1-10 |
| 판정 | 정상 계산 / 주의 필요(경고만) / 배치 불가(오류·0개·초과) | StatusStrip, ResultSummary |
| 단위 | mm ↔ inch 전환 시 계산 불변, 입력칸 소수 자리 | N-08, B-06, P-10 |
| 기록 | 이력 8건·중복 제외, 프리셋 10개·배열 방식 포함, 새로고침 유지 | N-09~11, B-07·08, X-01~03 |

## 3. 추가 체크리스트 (범용 `checklist.md`에 더해)
- [ ] 수율은 0~100%를 넘지 않는다. 배치 불가면 수율·잔여는 "—".
- [ ] 입력칸을 비워도 0으로 계산하지 않는다.
- [ ] 같은 조건이면 mm·inch 어느 쪽으로 봐도 수량이 같다.
- [ ] 가이드 제안 크기를 적용하면 카드에 적힌 수량이 실제로 나온다.
- [ ] 화면을 바꿨으면 화면 회귀 기준 이미지를 CI(ubuntu-24.04)에서 다시 만든다. 로컬 캡처는 기준으로 쓰지 않는다.
- [ ] 새 화면·대화상자는 테마 3종에서 axe 위반 0건이다.
- [ ] 배포 후 스모크(`@smoke`)가 실제 사이트에서 통과한다.

## 4. 플레이북 (Playbook-01: PCB 패널 배열·원판 선택 현장 적용)
결과 수치는 `tests/playbooks.test.ts`가 엔진으로 다시 계산해 본문과 비교한다. 데모 값은 연습용 조건이다.

| ID | 현장 질문 | 데모 | 핵심 결과 |
|---|---|---|---|
| PB1-01 | 245 mm 제품, 레귤러 vs 점보? | 기본 | 둘 다 16 PCS, 활용률 96.0% vs 80.0% |
| PB1-02 | 200×250을 90도 돌리면? | 점보·정방향 고정 | 15 PCS → 자동 16 PCS |
| PB1-03 | 고객 지정 5×4 가능? | 수동 5×4 | 배치 불가(가로 243 mm 초과), 196 mm면 20 PCS |
| PB1-04 | 몇 mm 줄이면 한 줄 더? | 기본 | 196 mm → 20 PCS, W·H 모두 → 25 PCS |
| PB1-05 | 외곽 로스를 얼마까지? | 로스 7 | 7 mm 16 PCS(여유 0), 8 mm 9 PCS |
| PB1-06 | GAP 2→3 mm 영향? | GAP 3 | 16 PCS 유지, 여유 4→1 mm |
| PB1-07 | 196 mm 뒤 점보 전환? | 점보·196×245 | 24 PCS vs 레귤러 20 PCS, 활용률 같음 |
| PB1-08 | inch 도면 검토 | inch | 9.646 in, 16 PCS, 가이드 7.726 in |
| PB1-09 | 메인 12장 + 서브 같이? | 혼합 배치 | 12 + 22 = 34 PCS, 93.2% |
| PB1-10 | 중앙 테스트 쿠폰 | 금지구역 30×30 | 12 PCS(4칸 제외), 레일 쪽 14, 없으면 16 |
| PB1-11 | 방향 섞으면? | 자유 배치 200×250 | 격자 12 → 15 PCS |
| PB1-12 | 견적 근거 엑셀 | 혼합 배치 | 시트 결과·배치, 34행 |

새 플레이북을 더하면 ID 접두어(예: PB2-)를 바꾸고, `tests/playbooks.test.ts`의 `expected`에 검증식을 함께 넣는다.
표준 조항(IPC 등)을 인용하려면 원문을 확인한 뒤 조항 번호와 요지만 쓴다. 확인하지 못한 수치는 "연습용 값"으로 표시한다.

## 5. 기존 자동 검사 (재사용)
| 파일 | 내용 |
|---|---|
| `tests/calculate.test.ts`, `validate.test.ts`, `defects.test.ts` | 엔진·검증 규칙, 결함 D-01~12 회귀 |
| `tests/properties.test.ts` | fast-check 속성 규칙 P-01~P-10 (`import * as fc`, `return fc.assert`) |
| `tests/exploration.test.ts` | 탐색 결함 X-01~X-03 |
| `tests/playbooks.test.ts` | 플레이북 수치·ID 유일성·경로 대상 |
| `tests/features.test.ts` | 변별 여백(속성 포함), 링크·설정 파일 왕복, CSV |
| `tests/layout.test.ts` | 금지구역, 자유 배치·두 블록 채우기, 혼합 배치(속성 포함), 엑셀 ZIP·CRC |
| `e2e/scenarios.spec.ts` | N(14)·L(5)·E(8)·B(8) |
| `e2e/guides.spec.ts` | 플레이북·사용설명서 메뉴, 데모 열기, 접근성(G-01~G-07) |
| `e2e/features.spec.ts` | 기능 보완 F-01~F-13, 기존 기능 빈칸 C-01~C-09 |
| `e2e/layouts.spec.ts` | 금지구역·자유 배치·혼합 배치·엑셀 H-01~H-13 |
| `e2e/visual.spec.ts`, `e2e/a11y.spec.ts` | 화면 회귀(테마 3 × PC·모바일), 접근성 |

## 6. 이 저장소에서 겪은 함정
- 화면 회귀 기준 이미지는 CI에서만 만들 수 있다. 처음 만들 때는 e2e.yml에 임시로 "기준 이미지 생성 후 PR 브랜치에 커밋" 단계(`contents: write`)를 넣고, 기준이 들어오면 그 단계를 지운다.
- fast-check는 기본 import가 undefined다. `import * as fc from 'fast-check'`를 쓰고, 테스트에서 `return fc.assert(...)`로 기다린다.
- 헤더·레이아웃을 바꾸면 V-01 기준 이미지 6장이 모두 바뀐다. PC 화면은 차이가 1% 허용치 안이라 통과해도 기준이 낡으니 `--update-snapshots=all`로 함께 갱신한다.
- 설정 항목을 늘리면 예전 이력·프리셋·설정 파일에 그 항목이 없다. `applyConfig`·`fromSetupJson`이 기본값으로 채우는지 테스트(C-07)로 확인한다.
- 저장소 보호 규칙·브랜치 삭제·workflow_dispatch는 작업 환경에서 막혀 있다. 사용자에게 화면 단계로 안내한다.
- 병합: 이 저장소는 사용자가 "CI 통과 뒤 자동 병합·배포까지 진행"을 지시했다(2026-12-25). 범용 절차의 "병합 승인" 단계는 이 지시로 대신한다.
