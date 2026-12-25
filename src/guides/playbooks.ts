// 플레이북: 사례 하나 = 현장 질문 하나.
// 결과 수치(figures)는 데모 설정을 계산 엔진(calculateYield)으로 계산한 값이며,
// tests/playbooks.test.ts가 같은 설정으로 다시 계산해 본문과 같은지 검사한다.
// 구조는 e2e-playbook 스킬의 레지스트리 패턴(.agents/skills/e2e-playbook/references/registry-pattern.md)을 따른다.
import type { PanelConfig, PlacementMode } from '../features/yield-calc/types';

/** 화면 경로 한 칸. focus는 분석 화면에서 포커스할 요소 id(없으면 분석 화면만 연다) */
export interface GuidePathItem {
  label: string;
  focus?: string;
}

/** 데모 열기: 기본 설정에 이 값을 덮어써 분석 화면을 연다 */
export interface PlaybookDemo {
  label: string;
  config: Partial<PanelConfig>;
  placementMode?: PlacementMode;
}

export interface PlaybookScenario {
  id: string;
  question: string;
  demo: PlaybookDemo;
  path: GuidePathItem[];
  setup: string;
  steps: string[];
  figures: Record<string, string>;
  result: string;
  meaning: string;
  decision: string;
  tips: string[];
}

export interface PlaybookChapter {
  id: string;
  title: string;
  intro: string;
  scenarios: PlaybookScenario[];
}

export interface Playbook {
  id: string;
  code: string;
  title: string;
  summary: string;
  audience: string;
  chapters: PlaybookChapter[];
}

const JUMBO: Partial<PanelConfig> = { panelPreset: '1200x1000', panelW: 1200, panelH: 1000 };

export const PLAYBOOKS: Playbook[] = [
  {
    id: 'playbook-01',
    code: 'Playbook-01',
    title: 'PCB 패널 배열·원판 선택 현장 적용',
    summary:
      '원판 선택, 회전, 고객 지정 배열, 설계 변경, 공정 여유까지 PCB 패널 배열 검토에서 자주 만나는 여덟 상황을 데모 설정으로 끝까지 따라 합니다.',
    audience: 'PCB 설계·CAM 엔지니어, 생산기술·원가 담당자, 견적 담당 영업',
    chapters: [
      {
        id: 'pb1-ch1',
        title: '1장. 원판과 배열 결정',
        intro: '같은 제품이라도 원판 규격, 회전, 고객이 정한 배열에 따라 한 장에 나오는 수량과 버려지는 면적이 달라집니다.',
        scenarios: [
          {
            id: 'PB1-01',
            question: '245×245 mm 제품이다. 레귤러 원판과 점보 원판 중 무엇을 쓸까?',
            demo: { label: '레귤러 1000×1000 · 245×245', config: {} },
            path: [
              { label: '분석', focus: 'cfg-panel-preset' },
              { label: '규격 설정 › 원판 규격', focus: 'cfg-panel-preset' }
            ],
            setup: '데모를 열면 레귤러 원판(1000×1000), 제품 245×245 mm, 외곽 로스 5 mm, GAP 2 mm로 계산됩니다.',
            steps: [
              '상태 스트립의 총 수량과 원판 활용률을 적어 둡니다.',
              '원판 규격을 1200 x 1000 (점보)로 바꿉니다.',
              '총 수량, 원판 활용률, 남은 가로 공간을 레귤러와 비교합니다.'
            ],
            figures: { regularCount: '16 PCS', regularUtil: '96.0%', jumboCount: '16 PCS', jumboUtil: '80.0%', jumboRemainW: '204 mm', panelsFor1000: '63장' },
            result: '레귤러는 16 PCS · 원판 활용률 96.0%, 점보도 16 PCS지만 활용률은 80.0%로 떨어지고 가로로 204 mm가 남습니다. 1,000개를 만들려면 어느 쪽이든 원판 63장이 필요합니다.',
            meaning: '점보 원판이 더 크지만 245 mm 제품은 가로로 한 줄을 더 넣지 못해, 늘어난 면적이 그대로 버려집니다.',
            decision: '수량이 같으면 원판 단가가 낮고 버리는 면적이 적은 레귤러를 씁니다.',
            tips: [
              '원판을 바꾸기 전에 남는 가로·세로 공간이 제품 한 줄(제품 + GAP)보다 큰지 먼저 봅니다.',
              '견적은 원판 장수 = 주문 수량 ÷ 원판당 수량(올림)으로 셉니다.'
            ]
          },
          {
            id: 'PB1-02',
            question: '200×250 mm 제품을 점보 원판에 넣는다. 90도 돌리면 더 들어가나?',
            demo: { label: '점보 1200×1000 · 200×250 · 정방향 고정', config: { ...JUMBO, partW: 200, partH: 250, rotateMode: '0' } },
            path: [
              { label: '분석', focus: 'cfg-rotate' },
              { label: '규격 설정 › 회전 옵션', focus: 'cfg-rotate' }
            ],
            setup: '데모를 열면 점보 원판에 200×250 mm 제품이 정방향 고정으로 계산됩니다.',
            steps: [
              '정방향 고정의 총 수량과 배열을 적어 둡니다.',
              '회전 옵션을 최적 수량 (자동)으로 바꿉니다.',
              '헤더 칩과 결과 아래 문구에서 어느 방향이 선택됐는지 확인합니다.'
            ],
            figures: { normalCount: '15 PCS', normalArray: '5 x 3', normalUtil: '62.5%', rotatedCount: '16 PCS', rotatedArray: '4 x 4', rotatedUtil: '66.7%' },
            result: '정방향은 15 PCS(5 x 3) · 활용률 62.5%, 자동으로 바꾸면 90도 회전이 선택돼 16 PCS(4 x 4) · 66.7%가 됩니다.',
            meaning: '가로·세로 길이가 다른 제품은 원판 방향에 맞춰 돌리는 것만으로 한 장당 수량이 달라집니다.',
            decision: '회전에 제약(동박 방향, 라우팅 방향, 실장 설비 방향)이 없으면 자동 회전 결과를 씁니다.',
            tips: [
              '회전 고정이 필요한 제품은 도면 주석에 이유를 남겨 두면 다음 검토가 빨라집니다.',
              '회전 후에도 활용률이 70% 아래면 원판 규격 자체를 다시 검토합니다.'
            ]
          },
          {
            id: 'PB1-03',
            question: '고객이 5×4 배열(20개)을 지정했다. 지금 크기로 가능한가?',
            demo: { label: '레귤러 · 245×245 · 수동 5×4', config: { manualCols: 5, manualRows: 4 }, placementMode: 'manual' },
            path: [
              { label: '분석', focus: 'cfg-panel-preset' },
              { label: '규격 설정 › 배열 방식 › 수동 고정' }
            ],
            setup: '데모를 열면 배열 방식이 수동 고정, 가로 5 · 세로 4로 계산됩니다.',
            steps: [
              '상태 스트립이 배치 불가로 바뀌고, 초과 가로/세로가 몇 mm인지 봅니다.',
              '캔버스의 빨간 콜아웃으로 넘친 방향을 확인합니다.',
              '제품 W를 196으로 바꿔 5×4가 정상 계산되는지 봅니다.'
            ],
            figures: { overflowW: '243 mm', fixedW: '196 mm', fixedCount: '20 PCS', fixedUtil: '96.0%' },
            result: '245 mm 그대로는 배치 불가이고 가로로 243 mm가 넘칩니다. 제품 W를 196 mm로 줄이면 5×4 · 20 PCS · 원판 활용률 96.0%로 정상 배치됩니다.',
            meaning: '고객 지정 배열은 수량보다 치수 조건이 먼저입니다. 넘치는 양이 곧 설계에서 줄여야 할 양의 근거가 됩니다.',
            decision: '제품 폭을 196 mm 이하로 줄일 수 있으면 지정 배열을 받아들이고, 아니면 4×4(16개) 배열을 역제안합니다.',
            tips: [
              '배치 불가 상태는 이력에 수율 대신 "배치 불가"로 남아, 나중에 검토 근거로 쓸 수 있습니다.',
              '수동 배열도 회전 옵션의 영향을 받으니 회전 고정 여부를 함께 확인합니다.'
            ]
          }
        ]
      },
      {
        id: 'pb1-ch2',
        title: '2장. 설계 변경과 공정 여유',
        intro: '제품 크기, 클램프 레일(외곽 로스), 라우팅 폭(GAP)이 바뀔 때 수량이 언제 변하는지 미리 확인합니다.',
        scenarios: [
          {
            id: 'PB1-04',
            question: '제품을 몇 mm 줄여야 한 줄이 더 들어가나?',
            demo: { label: '레귤러 · 245×245', config: {} },
            path: [
              { label: '분석', focus: 'tab-guide' },
              { label: '판정 패널 › 최적화 가이드', focus: 'tab-guide' }
            ],
            setup: '데모를 열면 기본 조건(245×245, 16 PCS)으로 계산됩니다.',
            steps: [
              '오른쪽 판정 패널의 최적화 가이드 탭을 엽니다.',
              '"가로 1줄 추가 가능 (제품 W)" 카드의 제안 크기와 늘어나는 수량을 봅니다.',
              '버튼을 눌러 제안 크기를 적용하고, 세로도 같은 방법으로 적용해 봅니다.'
            ],
            figures: { addW: '196 mm', addWCount: '20 PCS', bothCount: '25 PCS', limitW: '246 mm' },
            result: '제품 W를 196 mm(−49 mm)로 줄이면 20 PCS(+4), W·H를 모두 196 mm로 줄이면 25 PCS가 됩니다. 반대로 W는 246 mm까지 늘려도 16 PCS가 유지됩니다.',
            meaning: '수량은 연속적으로 늘지 않고 한 줄이 들어가는 경계에서 계단처럼 바뀝니다. 가이드는 그 경계값을 바로 알려 줍니다.',
            decision: '설계팀에 "196 mm 이하면 원판당 20개"처럼 경계값과 효과를 함께 전달합니다.',
            tips: [
              '"수량 한계" 카드는 지금 수량을 지키면서 키울 수 있는 최대 크기입니다. 부품 추가로 기판을 키울 때 씁니다.',
              'inch 단위에서는 0.01 inch 간격으로 찾습니다.'
            ]
          },
          {
            id: 'PB1-05',
            question: '새 설비의 클램프 레일이 넓다. 외곽 로스를 몇 mm까지 늘려도 되나?',
            demo: { label: '레귤러 · 245×245 · 외곽 로스 7 mm', config: { borderLoss: 7 } },
            path: [
              { label: '분석', focus: 'cfg-panel-preset' },
              { label: '규격 설정 › 공정 조건 › 외곽 로스' }
            ],
            setup: '데모를 열면 외곽 로스 7 mm로 계산됩니다.',
            steps: [
              '7 mm에서 총 수량과 남은 가로/세로를 봅니다.',
              '외곽 로스를 8로 바꿔 수량이 어떻게 바뀌는지 봅니다.'
            ],
            figures: { at7Count: '16 PCS', at7Remain: '0 mm / 0 mm', at8Count: '9 PCS', at8Array: '3 x 3', at8Util: '54.0%' },
            result: '외곽 로스 7 mm까지는 16 PCS가 유지되지만 남은 공간이 0 mm / 0 mm로 여유가 없습니다. 8 mm가 되면 3 x 3 · 9 PCS로 떨어지고 원판 활용률은 54.0%가 됩니다.',
            meaning: '외곽 로스 1 mm 차이로 수량이 16개에서 9개로 줄 수 있습니다. 여유 공간이 0에 가까우면 작은 변경에도 무너집니다.',
            decision: '레일 폭은 7 mm를 상한으로 잡고, 더 넓어야 하면 원판 규격이나 제품 크기를 함께 바꿉니다.',
            tips: [
              '남은 가로/세로가 GAP보다 작으면 공정 조건 변경에 취약한 배열입니다.',
              '외곽 로스는 양쪽에 모두 적용되므로 유효영역은 2배로 줄어듭니다.'
            ]
          },
          {
            id: 'PB1-06',
            question: '라우팅 비트를 바꿔 제품 간격(GAP)이 2→3 mm가 된다. 영향이 있나?',
            demo: { label: '레귤러 · 245×245 · GAP 3 mm', config: { gap: 3 } },
            path: [
              { label: '분석', focus: 'cfg-panel-preset' },
              { label: '규격 설정 › 공정 조건 › 제품 GAP' }
            ],
            setup: '데모를 열면 GAP 3 mm로 계산됩니다.',
            steps: [
              '총 수량이 기본(GAP 2 mm)과 같은지 봅니다.',
              '남은 가로/세로가 얼마나 줄었는지 봅니다.'
            ],
            figures: { count: '16 PCS', remain: '1 mm / 1 mm', baseRemain: '4 mm / 4 mm' },
            result: 'GAP 3 mm에서도 16 PCS는 그대로지만, 남은 공간이 4 mm / 4 mm에서 1 mm / 1 mm로 줄어듭니다.',
            meaning: '수량은 지켰지만 여유가 거의 없어 레일이나 제품 치수가 조금만 바뀌어도 한 줄이 빠집니다.',
            decision: 'GAP 3 mm는 적용하되, 같은 시기에 외곽 로스나 제품 치수가 늘어나는 변경은 함께 검토합니다.',
            tips: [
              'V-cut처럼 간격이 거의 없는 분리 방식이면 GAP을 0에 가깝게 두고 다시 계산합니다.',
              '소수 입력(예: 2.5 mm)도 그대로 계산됩니다.'
            ]
          }
        ]
      },
      {
        id: 'pb1-ch3',
        title: '3장. 원판 전환과 해외 고객',
        intro: '설계가 바뀐 뒤 원판을 다시 고르고, inch 도면으로 오는 고객 요청을 같은 기준으로 검토합니다.',
        scenarios: [
          {
            id: 'PB1-07',
            question: '제품 폭을 196 mm로 줄였다. 이제 점보 원판으로 바꿀 만한가?',
            demo: { label: '점보 1200×1000 · 196×245', config: { ...JUMBO, partW: 196 } },
            path: [
              { label: '분석', focus: 'cfg-panel-preset' },
              { label: '규격 설정 › 원판 규격', focus: 'cfg-panel-preset' }
            ],
            setup: '데모를 열면 점보 원판에 196×245 mm 제품으로 계산됩니다.',
            steps: [
              '점보의 총 수량과 원판 활용률을 봅니다.',
              '원판 규격을 레귤러로 바꿔 같은 값을 비교합니다.'
            ],
            figures: { jumboCount: '24 PCS', jumboArray: '6 x 4', jumboUtil: '96.0%', regularCount: '20 PCS', regularUtil: '96.0%' },
            result: '점보는 24 PCS(6 x 4), 레귤러는 20 PCS이고 원판 활용률은 둘 다 96.0%입니다.',
            meaning: '활용률이 같으면 면적당 효율은 같습니다. 원판당 수량이 늘어 공정 횟수(로딩·검사·라우팅)가 줄어드는 점이 점보의 장점입니다.',
            decision: '면적당 원판 단가가 같거나 낮고, 설비가 점보를 받을 수 있으면 점보로 전환합니다.',
            tips: [
              '활용률이 같을 때는 원판당 공정 시간과 원판 단가로 결정합니다.',
              '이력·프리셋 탭에 두 조건을 저장해 두면 비교 근거로 다시 열 수 있습니다.'
            ]
          },
          {
            id: 'PB1-08',
            question: '해외 고객이 inch 도면을 보냈다. inch로 바로 검토할 수 있나?',
            demo: { label: '레귤러 · 245×245 · inch 표시', config: { unit: 'inch' } },
            path: [
              { label: '분석', focus: 'cfg-unit' },
              { label: '규격 설정 › 단위', focus: 'cfg-unit' }
            ],
            setup: '데모를 열면 같은 조건을 inch로 표시합니다.',
            steps: [
              '입력칸이 inch 값(제품 W 9.646)으로 바뀐 것을 봅니다.',
              '총 수량과 남은 가로/세로(inch)를 봅니다.',
              '최적화 가이드 탭에서 inch 단위 제안 값을 봅니다.'
            ],
            figures: { partW: '9.646', count: '16 PCS', remain: '0.157 in / 0.157 in', addW: '7.726 in' },
            result: '제품 W는 9.646 in로 표시되고 16 PCS, 남은 공간은 0.157 in / 0.157 in입니다. 가이드는 제품 W 7.726 in에서 한 줄이 더 들어간다고 알려 줍니다.',
            meaning: '계산은 mm로 하고 표시만 inch로 바꾸므로, 단위를 바꿔도 결과가 달라지지 않습니다.',
            decision: '고객 회신은 inch 값으로 하되, 내부 기록은 mm 이력과 함께 남깁니다.',
            tips: [
              'inch 입력칸은 소수 셋째 자리까지 받습니다(예: 9.7).',
              '단위를 바꿔도 이력·프리셋의 값은 같은 조건으로 다시 열립니다.'
            ]
          }
        ]
      }
    ]
  }
];

export const allScenarios = (): PlaybookScenario[] => PLAYBOOKS.flatMap((p) => p.chapters.flatMap((c) => c.scenarios));
