/**
 * 부대 색 (1.5.0): 전장에서 내 병력을 그리는 색. 화면 강조색(사령관 색)은 그대로 둔다.
 * achievement 가 있으면 그 도전 과제를 이뤄야 쓸 수 있다.
 * 적(붉은 계열)과 헷갈리지 않게 빨강·주황 계열은 넣지 않았다.
 */
export interface UnitColorDef { id: string; name: string; color: string; achievement?: string; /** (4.10) 개척 데이터로 산다 */ price?: number }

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
  { id: 'abyss', name: '심연', color: '#a48cff', achievement: 'ach_ch4' },
  { id: 'ember', name: '잉걸불', color: '#ff7a45', achievement: 'ach_ch5' },
  { id: 'dawn', name: '새벽', color: '#ffc98a', achievement: 'ach_ch6' },
  { id: 'seal', name: '봉인', color: '#f2e3b3', achievement: 'ach_ch7' },
  { id: 'homecoming', name: '귀환', color: '#c9644a', achievement: 'ach_ch8' },
  { id: 'vein', name: '광맥', color: '#5fd0c0', achievement: 'ach_ch9' },
  { id: 'oath', name: '맹세', color: '#d8b46a', achievement: 'ach_ch10' },
  { id: 'anchor', name: '닻', color: '#8a7fb8', achievement: 'ach_ch11' },
  { id: 'seedling', name: '씨앗', color: '#9cc46a', achievement: 'ach_ch12' },
  { id: 'quake', name: '땅울림', color: '#a0704a', achievement: 'ach_ch13' },
  { id: 'brood', name: '둥지', color: '#c2564a', achievement: 'ach_ch14' },
  { id: 'grip', name: '버팀대', color: '#7f8f7a', achievement: 'ach_ch15' },
  { id: 'firstroom', name: '첫 방', color: '#d9c7a1', achievement: 'ach_ch16' },
  { id: 'corridor', name: '회랑', color: '#6f86d8', achievement: 'ach_ch17' },
  { id: 'recordstone', name: '기록석', color: '#8fb0ff', achievement: 'ach_ch19' },
  { id: 'daybreak', name: '첫 볕', color: '#ffd9a0', achievement: 'ach_ch20' },
  { id: 'sunspark', name: '불씨', color: '#ffb04a', achievement: 'ach_ch18' },
  { id: 'frontierland', name: '개척지', color: '#e6c27a', achievement: 'ach_frontier' },
  { id: 'crimson', name: '진홍', color: '#ff4d6d', achievement: 'ach_veryHard' },
  { id: 'polar', name: '극광', color: '#6dffb0', achievement: 'ach_extreme' },
  // (4.10) 성장 › 부대 색 탭에서 개척 데이터로 산다
  { id: 'frost', name: '서리', color: '#cfeaff', price: 120 },
  { id: 'jade', name: '비취', color: '#4fbf8f', price: 120 },
  { id: 'deep', name: '심해', color: '#3aa6c9', price: 150 },
  { id: 'lilac', name: '라일락', color: '#b9a6ff', price: 150 },
  { id: 'sprout', name: '신록', color: '#b6e86a', price: 180 },
  { id: 'pearl', name: '진주', color: '#ece6f6', price: 200 },
];

/** 쓸 수 있는 색인가: 도전 과제 색은 이뤘을 때, 파는 색은 샀을 때 */
export function colorUnlocked(c: UnitColorDef, achievements: Record<string, string> | undefined, owned: string[] | undefined): boolean {
  if (c.achievement && !achievements?.[c.achievement]) return false;
  if (c.price !== undefined && !owned?.includes(c.id)) return false;
  return true;
}

export const unitColorById = (id: string | undefined) => UNIT_COLORS.find((c) => c.id === id);
