/**
 * 부대 색 (1.5.0): 전장에서 내 병력을 그리는 색. 화면 강조색(사령관 색)은 그대로 둔다.
 * achievement 가 있으면 그 도전 과제를 이뤄야 쓸 수 있다.
 * 적(붉은 계열)과 헷갈리지 않게 빨강·주황 계열은 넣지 않았다.
 */
export interface UnitColorDef { id: string; name: string; color: string; achievement?: string }

export const UNIT_COLORS: UnitColorDef[] = [
  { id: 'cyan', name: '개척단 청록', color: '#4fd1e8' },
  { id: 'sky', name: '하늘', color: '#7fb6ff' },
  { id: 'mint', name: '박하', color: '#6fe3b4' },
  { id: 'ivory', name: '상아', color: '#f2ead3', achievement: 'ach_flawless' },
  { id: 'gold', name: '황금', color: '#ffd166', achievement: 'ach_kills1000' },
  { id: 'amethyst', name: '자수정', color: '#c08bff', achievement: 'ach_ch2' },
  { id: 'steel', name: '강철', color: '#b8c7d6', achievement: 'ach_hard' },
  { id: 'aurora', name: '극광', color: '#7dffd8', achievement: 'ach_endless15' },
  { id: 'obsidian', name: '흑요석', color: '#9aa3c8', achievement: 'ach_ch3' },
  { id: 'rose', name: '장미 수정', color: '#ff9fd6', achievement: 'ach_allCommanders' },
];

export const unitColorById = (id: string | undefined) => UNIT_COLORS.find((c) => c.id === id);
