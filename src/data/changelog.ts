/**
 * 업데이트 기록 — 게임 내 "업데이트 기록" 창에 그대로 표시된다.
 *
 * 작성 규칙
 * 1. 새 버전은 배열 **맨 앞**에 추가한다 (최신이 위).
 * 2. 맨 앞 항목의 version 은 package.json 의 version 과 같아야 한다 (`npm version` 으로 함께 올릴 것).
 * 3. kind 는 직전 버전과 비교해 실제로 오른 자리와 일치해야 한다 (registry 가 검사).
 * 4. 문구는 플레이어가 읽는 말로 쓴다. 내부 코드 이름보다 "무엇이 달라졌는지"를.
 */
import type { ReleaseKind } from '../engine/version';

export type ChangeCategory = '신규' | '변경' | '밸런스' | '수정' | '기술';

export interface ChangelogEntry {
  version: string;          // N.N.N
  date: string;             // YYYY-MM-DD
  kind: ReleaseKind;
  title: string;
  changes: Array<{ category: ChangeCategory; text: string }>;
}

export const changelog: ChangelogEntry[] = [
  {
    version: '0.1.0',
    date: '2026-12-08',
    kind: 'minor',
    title: '첫 교전',
    changes: [
      { category: '신규', text: '전장 화면: 등고선 전술 지도, 벡터 유닛, 포탑 회전, 투사체 궤적, 파티클, 피격 플래시, 화면 흔들림' },
      { category: '신규', text: '터치 지휘: 탭으로 선택·이동·집중 공격, 끌어서 범위 선택, 두 손가락으로 화면 이동과 확대, 전군 선택 버튼' },
      { category: '신규', text: '상단 패널 스킬: 누른 채 범위를 보며 조준하고 손을 떼면 발동 (주력 사령관의 레벨 1 스킬)' },
      { category: '신규', text: '전술 일시정지와 1배속·2배속. 일시정지 중에도 명령과 조준 가능, 앱을 벗어나면 자동 일시정지' },
      { category: '신규', text: '위협 방위 다이얼: 다음 적 공세의 방향과 남은 시간, 그다음 공세까지 예고' },
      { category: '신규', text: '사령관 2명·미션 2종·적 7종 데이터, 세이브 저장과 이전 형식 자동 변환, 게임 내 업데이트 기록' },
      { category: '변경', text: '보스 열차는 선로 끝에 닿으면 남은 체력으로 다시 진입하며 통과 2회까지 허용' },
      { category: '밸런스', text: '미션 시작 에테르 25 → 50 (시작하자마자 첫 스킬을 쓸 수 있도록)' },
      { category: '기술', text: '홈 화면에 추가하면 전체 화면 앱으로 실행' },
    ],
  },
];
