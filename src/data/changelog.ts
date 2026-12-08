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
    version: '0.2.1',
    date: '2026-12-08',
    kind: 'patch',
    title: '아이패드 화면 대응',
    changes: [
      { category: '수정', text: '아이패드 사파리에서 화면이 밀리거나 잘리던 문제: 게임 화면을 보이는 창에 고정하고, 가로로 돌릴 때 글자가 커지는 것을 막음' },
      { category: '수정', text: '아이패드 사파리에서 두 손가락·두 번 누르기로 페이지 전체가 확대되던 문제' },
      { category: '수정', text: '큰 지도에서 배경이 비어 보일 수 있던 문제 (사파리 캔버스 크기 한도에 맞춤)' },
      { category: '변경', text: '세로로 들었을 때의 안내를 전투 중에도 표시' },
      { category: '신규', text: '편성 화면에 현재 화면 크기·배율·브라우저 표시 (화면 문제 신고용)' },
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-08',
    kind: 'minor',
    title: '끝없는 전선',
    changes: [
      { category: '신규', text: '연습 모드 「끝없는 전선」: 목표 없이 사방에서 공세가 일정 간격으로 계속 온다. 공세가 갈수록 커지고 간격은 짧아지며, 10번째마다 두 방향 동시 공세' },
      { category: '신규', text: '막은 공세 수만큼 사령관 경험치·개척 데이터 지급 (10회마다 추가 보너스). 도중에 작전을 종료해도 막은 만큼 받는다. 최고 기록 저장' },
      { category: '신규', text: '하단 생산 독: 병종 카드를 눌러 생산(최대 5개 대기), 대기열 칩을 누르면 취소하고 전액 환불' },
      { category: '신규', text: '작전 종료 확인 창과 결과 화면 (막은 공세·작전 시간·처치 수·보상·레벨 상승)' },
      { category: '신규', text: '기지 내구도 표시. 기지가 파괴되면 패배' },
      { category: '신규', text: '편성 화면에 테스트 옵션 「모든 병종·스킬 해금」. 켜고 출격하면 보상이 없다' },
      { category: '변경', text: '병종·스킬이 사령관 레벨에 따라 열린다 (레벨 1: 기본 병종 1종 + 첫 스킬)' },
      { category: '변경', text: '상단 공세 예고에서 방향을 크게 표시. 스킬이 4개여도 1024px 너비 태블릿 화면에 맞게 상단 바를 줄였다' },
      { category: '수정', text: '편성 화면 카드 글자가 아래 카드와 겹치던 문제' },
    ],
  },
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
