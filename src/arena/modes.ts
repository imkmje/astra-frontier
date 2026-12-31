/** 특별 규칙 판. 규칙을 바꾸는 수는 모두 여기에 적고, rules.ts·sim.ts 는 읽기만 한다 */
/** gate 는 관문 돌파(gate.ts)의 짧은 판. 한 판짜리 규칙을 고르는 목록(RULE_KEYS)에는 넣지 않는다 */
export type RuleKey = 'std' | 'blitz' | 'storm' | 'duel' | 'gate';
export interface RuleSet {
  name: string; /** 고르기 화면의 한 줄 */ note: string;
  /** 배율: 골드 · 경험치 · 스킬 대기 · 궁극기 대기 · 다시 나오는 시간 · 건물이 받는 피해 */
  gold: number; xp: number; cd: number; ult: number; back: number; raze: number;
  /** 시작 레벨과 더 주는 골드 */ level: number; purse: number;
  /** 우리 편이 이만큼 처치하면 이긴다 (0 이면 본진을 무너뜨려야 이긴다) */ kills: number;
  /** 병사의 체력·공격력 배율 · 균열이 넘치기 시작하는 때(초) */ horde: number; flood: number;
}
const STD: RuleSet = { name: '정규전', note: '정해진 규칙 그대로 겨룹니다', gold: 1, xp: 1, cd: 1, ult: 1, back: 1, raze: 1, level: 1, purse: 0, kills: 0, horde: 1, flood: 1200 };
export const RULES: Record<RuleKey, RuleSet> = {
  std: STD,
  blitz: { ...STD, name: '번개전', note: '레벨이 빨리 오르고 건물이 빨리 무너져 10분 안팎에 끝납니다', gold: 2, xp: 2, raze: 3, level: 3, purse: 700, horde: 1.7, flood: 480 },
  storm: { ...STD, name: '스킬 폭풍', note: '모든 스킬의 대기 시간이 절반입니다', cd: 0.5, ult: 0.5, level: 3, purse: 300 },
  duel: { ...STD, name: '결투', note: '적 영웅을 먼저 15번 쓰러뜨린 편이 이깁니다', gold: 1.3, xp: 1.3, back: 0.6, raze: 0.5, level: 3, purse: 500, kills: 15 },
  gate: { ...STD, name: '관문 돌파', note: '짧은 판 다섯을 이어서 깨는 도전입니다', gold: 1.5, back: 0.65, raze: 2.2 },
};
export const RULE_KEYS = (Object.keys(RULES) as RuleKey[]).filter((k) => k !== 'gate');
