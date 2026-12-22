/**
 * 아레나 영웅 (1단계: 벨로 · 레녹스 · 카론).
 * 이름·모습·스킬 그림은 원작 것을 그대로 쓰고, 수치는 3대3 대결에 맞춰 새로 정했다 (원작 수치와 다르다).
 */
export type HeroKey = 'velo' | 'lennox' | 'charon';
/** 조준 방식: self 제자리 · point 땅 한 곳 · dir 한 방향 */
export type Aim = 'self' | 'point' | 'dir';

export interface ArenaSkill {
  id: string;
  /** 그림 아이콘 id (원작 스킬 그림) */
  icon: string;
  name: string;
  desc: string;
  aim: Aim;
  /** 닿는 거리. self 는 효과 반지름 */
  range: number;
  /** point: 범위 반지름 · dir: 줄기 폭 */
  size: number;
  cd: number;
  /** 피해 (레벨 1 기준. 단계가 오르면 함께 는다) */
  dmg: number;
  /** 한 번 쓰면 최대 몇 번 때리나 (없으면 한 번. 위키가 읽는다) */
  hits?: number;
}

export interface ArenaHero {
  key: HeroKey;
  /** 원작 사령관 id (초상화·색) */
  unitId: string;
  name: string;
  role: string;
  blurb: string;
  color: string;
  melee: boolean;
  hp: number; hpUp: number;
  atk: number; atkUp: number;
  armor: number; armorUp: number;
  speed: number;
  range: number;
  /** 평타 간격(초) */
  atkCd: number;
  /** 벤 피해의 몇 배를 되찾나 */
  lifesteal: number;
  /** 평타가 번지는 반지름 (0 = 한 명) */
  splash: number;
  /** 화면에서 보이는 몸 크기 */
  body: number;
  skills: [ArenaSkill, ArenaSkill, ArenaSkill, ArenaSkill];
}

/** 스킬이 열리는 레벨 */
export const UNLOCK = [1, 2, 3, 5] as const;
export const MAX_LEVEL = 10;

export const HEROES: Record<HeroKey, ArenaHero> = {
  velo: {
    key: 'velo', unitId: 'vlo_knight', name: '벨로', role: '근접 전사', color: '#ffb347',
    blurb: '달군 대검으로 앞쪽을 휩쓸고, 벤 만큼 체력을 되찾습니다. 파고들어 싸우는 영웅입니다.',
    melee: true, hp: 1050, hpUp: 118, atk: 72, atkUp: 6.5, armor: 34, armorUp: 4, speed: 128, range: 66, atkCd: 0.95, lifesteal: 0.12, splash: 0, body: 10,
    skills: [
      { id: 'leap', icon: 'vlo_leap', name: '돌진 내려찍기', desc: '고른 자리로 뛰어들어 내려찍고, 맞은 적을 1초 동안 느리게 합니다.', aim: 'point', range: 260, size: 95, cd: 11, dmg: 119 },
      { id: 'spin', icon: 'vlo_spin', name: '회전 베기', desc: '3초 동안 움직이며 둘레를 베고, 그동안 받는 피해가 25% 줄어듭니다.', aim: 'self', range: 100, size: 100, cd: 12, dmg: 25, hits: 10 },
      { id: 'wave', icon: 'vlo_wave', name: '열파 검기', desc: '한 줄로 뻗는 검기를 날려 지나가는 적을 모두 벱니다.', aim: 'dir', range: 360, size: 90, cd: 8, dmg: 144 },
      { id: 'brand', icon: 'ult_velo', name: '항성 낙인', desc: '선 자리에 끓는 쇳물 바닥을 8초 동안 깝니다. 그동안 벨로는 더 많이 되찾고 받는 피해가 20% 줄어듭니다.', aim: 'self', range: 210, size: 210, cd: 70, dmg: 42, hits: 16 },
    ],
  },
  lennox: {
    key: 'lennox', unitId: 'lnx_suit', name: '레녹스', role: '원거리 사수', color: '#8ff5e8',
    blurb: '강화복의 광선과 미사일로 멀리서 때립니다. 몸이 약해 거리를 두고 싸워야 합니다.',
    melee: false, hp: 880, hpUp: 94, atk: 71, atkUp: 7, armor: 25, armorUp: 3.3, speed: 128, range: 215, atkCd: 0.8, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'unibeam', icon: 'lnx_unibeam', name: '가슴 광선', desc: '한 방향으로 굵은 광선을 1.6초 동안 내뿜습니다. 쏘는 동안 걸음이 느려집니다.', aim: 'dir', range: 400, size: 58, cd: 9, dmg: 35, hits: 8 },
      { id: 'dive', icon: 'lnx_dive', name: '추진 강하', desc: '고른 자리로 날아가 내려꽂힙니다. 달아날 때도 쓸 수 있습니다.', aim: 'point', range: 300, size: 100, cd: 14, dmg: 112 },
      { id: 'swarm', icon: 'lnx_swarm', name: '어깨 미사일 일제 사격', desc: '고른 자리에 미사일 열 발을 흩뿌립니다.', aim: 'point', range: 360, size: 120, cd: 11, dmg: 50, hits: 10 },
      { id: 'sky', icon: 'ult_lennox', name: '전 출력 비행 포격', desc: '5초 동안 하늘로 솟아 둘레에 포격을 쏟습니다. 그동안 공격받지 않지만 움직일 수 없습니다.', aim: 'self', range: 300, size: 300, cd: 75, dmg: 78, hits: 26 },
    ],
  },
  charon: {
    key: 'charon', unitId: 'cha_hero', name: '카론', role: '전선 제어', color: '#c4b8e8',
    blurb: '넋의 거인. 단단한 몸으로 앞에 서서 적을 묶고, 쓰러진 병사의 넋을 다시 일으킵니다.',
    melee: false, hp: 1110, hpUp: 122, atk: 57, atkUp: 5, armor: 36, armorUp: 4, speed: 116, range: 165, atkCd: 1.15, lifesteal: 0, splash: 48, body: 12,
    skills: [
      { id: 'toll', icon: 'cha_toll', name: '조종 울림', desc: '고른 자리에 넋의 종소리를 내리꽂습니다.', aim: 'point', range: 320, size: 120, cd: 8.5, dmg: 126 },
      { id: 'chains', icon: 'cha_chains', name: '넋 사슬', desc: '고른 자리의 적을 1.2초 동안 묶어 움직이지도 공격하지도 못하게 합니다.', aim: 'point', range: 290, size: 105, cd: 14, dmg: 75 },
      { id: 'ashfall', icon: 'cha_ashfall', name: '잿비', desc: '넓은 자리에 잿불 여덟 덩이를 떨어뜨리고, 맞은 적을 느리게 합니다.', aim: 'point', range: 340, size: 130, cd: 13, dmg: 45, hits: 8 },
      { id: 'march', icon: 'ult_charon', name: '망자의 행진', desc: '근처에서 최근 쓰러진 병사들의 넋을 최소 넷, 최대 여덟까지 일으켜 10초 동안 함께 싸웁니다.', aim: 'self', range: 420, size: 420, cd: 75, dmg: 0 },
    ],
  },
};
export const HERO_KEYS = Object.keys(HEROES) as HeroKey[];
