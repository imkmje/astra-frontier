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
    title: '개척 기반 구축',
    changes: [
      { category: '신규', text: '사령관 2명 데이터 추가: 궤도 강하 사령관 발키리-07, 공성 기갑 사령관 아이언클레드 (각 병종 4종·스킬 3종·부관 프로필·레벨 1~10 보상)' },
      { category: '신규', text: '미션 2종 데이터 추가: 궤도 중계탑 탈환, 열차/수송 궤도 방어' },
      { category: '신규', text: '전투 업그레이드, 계정 공용 궤도 연구(개척 데이터), 사령관 경험치 표 추가' },
      { category: '신규', text: '세이브 저장·불러오기, JSON 내보내기/가져오기, 이전 형식 세이브 자동 변환' },
      { category: '신규', text: '게임 내 업데이트 기록 보기' },
      { category: '기술', text: '사령관·미션을 파일 추가만으로 붙일 수 있는 데이터 중심 구조와 자동 검증' },
    ],
  },
];
