/**
 * 아레나 영웅.
 * 원작의 영웅형 사령관 아홉과, 0.10.0 부터 지휘형 사령관(유닛이 없던 이들은 몸을 새로 만들었다: born).
 * 로코·녹스·루엔의 선로·어둠·정원 규칙은 ground.ts 에, 베스파·케흐트의 유충·빼앗은 병사·허물·독 가루 규칙은 brood.ts 에, 야누·아이언클레드·미로의 층·공성 모드·덫 규칙은 phase.ts 에, 실라·세라프·오드라의 실·드론·굴 규칙은 links.ts 에, 오연·헬리아·셀린의 공포·종·빛·변이 규칙은 dread.ts 에, 아우레아·보레아·이그나의 천칭·냉기·화상 규칙은 elements.ts 에, 로건·모르간·베일의 방벽·포탑·지뢰·관문·접힌 자리 규칙은 outpost.ts 에 있다.
 * 에코·에반·그리트의 넋과 망령·잠식·고철과 거인 규칙은 relic.ts 에 있다.
 * 린네아·마렌·마그나의 얼음·물·자석 규칙은 tide.ts 에 있다.
 * 아스테르·리엔의 함선과 메아리 규칙은 orbit.ts 에, 카야·무영·시구르의 수배·탈·도끼 규칙은 rove.ts 에 있다.
 * 타마르의 바람길·정전기·작살·폭풍 벽 규칙은 gust.ts 에 있다.
 * 이르마의 벼락 기록과 피뢰침·벼락 예고·방전·궁극기 규칙은 bolt.ts 에 있다.
 * 도르의 줄 맞춰 서기와 발 구르기·어깨 맞대기·이랑 갈기·성문 규칙은 row.ts 에 있다.
 * 라훈의 달리는 기세와 투창·번개 걸음·질주·벼락 규칙은 surge.ts 에 있다.
 * 칼릭스의 적 익히기와 탁본·주석·돌판·천 년의 기록 규칙은 annal.ts 에 있다.
 * 비아토르·나디르의 걸음·이정표·행렬과 들어 올리기·짓누르기 규칙은 trek.ts 에 있다.
 * 벨켄·레테의 화구·화산과 자장가·잠·이어진 꿈 규칙은 vigil.ts 에 있다.
 * 하겐·이바르의 공과 훈장·승진과 오로라·등대 불빛 규칙은 muster.ts 에 있다.
 * 메리디아·누비의 해시계와 홀씨 떼 규칙은 errand.ts 에 있다.
 * 라엘·리코의 별자리와 패·주사위 규칙은 fate.ts 에 있다.
 * 도하는 원작에 없는 아레나 오리지널이다. 신상과 이야기는 originals/doha.ts, 전리품과 사냥 규칙은 hunt.ts 에 있다.
 * 메이든 아레도 오리지널이다. 신상은 originals/arae.ts, 선과 넘은 자·결투장 규칙은 bound.ts 에 있다.
 * 베스페르도 아레나 오리지널이다. 신상과 이야기는 originals/vesper.ts, 노을과 일몰의 규칙은 dusk.ts 에 있다.
 * 타래도 아레나 오리지널이다. 신상과 이야기는 originals/tarae.ts, 줄과 말뚝의 규칙은 tow.ts 에 있다.
 * 모스의 대신 받기와 바위·자리 바꾸기·도발·모두의 앞에 규칙은 front.ts 에 있다.
 * 이름·모습·스킬 그림은 원작 것을 그대로 쓰고, 수치는 3대3 대결에 맞춰 새로 정했다 (원작 수치와 다르다).
 */
export type HeroKey = 'velo' | 'lennox' | 'charon' | 'halvar' | 'ion' | 'teres' | 'zarkan' | 'exmachina' | 'bran' | 'skadi' | 'cecilia' | 'tonica' | 'ursha' | 'valkyrie07' | 'fornax' | 'grida' | 'kshir' | 'canon' | 'orr' | 'loco' | 'nox' | 'ruen' | 'vespa' | 'kecht' | 'janu' | 'ironclad' | 'miro' | 'silla' | 'seraph' | 'odra' | 'oyeon' | 'helia' | 'selin' | 'aurea' | 'borea' | 'igna' | 'logan' | 'morgan' | 'veil' | 'marta' | 'volkova' | 'arche' | 'echo' | 'evan' | 'grit' | 'linnea' | 'maren' | 'magna' | 'aster' | 'rien' | 'kaya' | 'muyoung' | 'sigur' | 'viator' | 'nadir' | 'velken' | 'lethe' | 'hagen' | 'ivar' | 'meridia' | 'nubi' | 'rael' | 'riko' | 'doha' | 'arae' | 'vesper' | 'tamar' | 'calix' | 'tarae' | 'mos' | 'dor' | 'rahun' | 'irma';
/** 병과 (뜻과 고유한 힘은 classes.ts) */
export type ClassKey = 'vanguard' | 'bulwark' | 'hunter' | 'marksman' | 'controller' | 'support';
/**
 * 컴퓨터가 스킬을 쓰는 때: poke 닿으면 · hold 묶기(병사에게는 아낀다) · close 바로 곁 · dash 끝낼 수 있을 때 뛰어들고 쫓기면 달아난다
 * · mass 둘 넘게 모였거나 약해졌을 때 · line 멀리 있거나 약해졌을 때 · kill 한 방에 끝낼 만할 때 · call 곁에 있을 때 · buff 싸움이 붙을 때 · aid 다쳤을 때 · hide 몰래 다가가거나 달아날 때
 * · path 다가가거나 달아나는 길 쪽으로 · shade 싸움터 위에 · plant 싸움터와 우리 편 사이에
 */
export type Use = 'poke' | 'hold' | 'close' | 'dash' | 'mass' | 'line' | 'kill' | 'call' | 'buff' | 'aid' | 'hide' | 'path' | 'shade' | 'plant';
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
  /** point: 범위 반지름 · dir: 줄기 폭 · cone: 한쪽으로 벌어진 각도 */
  size: number;
  cone?: boolean;
  use?: Use;
  cd: number;
  /** 피해 (레벨 1 기준. 단계가 오르면 함께 는다) */
  dmg: number;
  /** 한 번 쓰면 최대 몇 번 때리나 (없으면 한 번. 위키가 읽는다) */
  hits?: number;
}

export interface ArenaHero {
  key: HeroKey;
  /** 몸 (원작 병력 id. born 이 있으면 아레나가 새로 등록한 id) */
  unitId: string;
  /** 원작에 제 몸이 없던 지휘형 사령관: 평타가 날아가는 모양 */
  born?: { style: 'tracer' | 'bullet'; speed: number; trail?: number };
  name: string;
  role: string;
  cls: ClassKey;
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
  /** 몸의 반지름: 맞는 크기이자 닿는 거리에 더해진다 */
  body: number;
  skills: [ArenaSkill, ArenaSkill, ArenaSkill, ArenaSkill];
}

/** 스킬이 열리는 레벨 */
export const UNLOCK = [1, 2, 3, 5] as const;
/** 고유한 힘(패시브)의 수치. 레녹스 잔여 출력 · 세실리아 거울 갑주 · 발키리 교범 사격 · 오르 남는 시간 */
export const OWN = { spare: { sec: 4, dmg: 0.35 }, mirror: 0.06, manual: { far: 2 / 3, dmg: 0.1 }, spareTime: 0.6 };
export const MAX_LEVEL = 15;
/** 관문은 짧아서 여기까지만 오른다 (관문의 세기를 이 레벨에 맞춰 두었다) */
export const GATE_LEVEL = 10;
/** 레벨이 올려 주는 힘의 몫. 10레벨을 넘으면 절반씩만 는다: 늦은 레벨의 보람은 강화 점수이고, 앞선 편이 능력치로 달아나지 않게 */
export const LATE = 0.5;
export const upsOf = (level: number): number => Math.min(level, GATE_LEVEL) - 1 + LATE * Math.max(0, level - GATE_LEVEL);
/** 불러낸 것의 체력이나 보호막처럼 레벨에 비례하는 값에 쓰는 레벨 */
export const powLv = (h: { level: number }): number => 1 + upsOf(h.level);

export const HEROES: Record<HeroKey, ArenaHero> = {
  velo: {
    key: 'velo', unitId: 'vlo_knight', name: '벨로', role: '근접 전사', cls: 'vanguard', color: '#ffb347',
    blurb: '달군 대검으로 앞쪽을 휩쓰는, 파고들어 싸우는 영웅입니다. 「쇳물의 갈증」: 준 피해의 12%만큼 체력을 회복합니다.',
    melee: true, hp: 1170, hpUp: 131, atk: 79, atkUp: 7.3, armor: 34, armorUp: 4, speed: 128, range: 66, atkCd: 0.95, lifesteal: 0.12, splash: 0, body: 10,
    skills: [
      { id: 'leap', use: 'dash', icon: 'vlo_leap', name: '돌진 내려찍기', desc: '고른 자리로 뛰어들어 내려찍고, 맞은 적을 1초 동안 느리게 합니다.', aim: 'point', range: 260, size: 95, cd: 11, dmg: 119 },
      { id: 'spin', use: 'close', icon: 'vlo_spin', name: '회전 베기', desc: '3초 동안 움직이며 둘레를 베고, 그동안 받는 피해가 25% 줄어듭니다.', aim: 'self', range: 100, size: 100, cd: 12, dmg: 25, hits: 10 },
      { id: 'wave', icon: 'vlo_wave', name: '열파 검기', desc: '한 줄로 뻗는 검기를 날려 지나가는 적을 모두 벱니다.', aim: 'dir', range: 360, size: 90, cd: 8, dmg: 144 },
      { id: 'brand', use: 'mass', icon: 'ult_velo', name: '항성 낙인', desc: '선 자리에 끓는 쇳물 바닥을 8초 동안 깝니다. 그동안 벨로는 체력을 더 많이 회복하고 받는 피해가 20% 줄어듭니다.', aim: 'self', range: 210, size: 210, cd: 70, dmg: 42, hits: 16 },
    ],
  },
  lennox: {
    key: 'lennox', unitId: 'lnx_suit', name: '레녹스', role: '원거리 사수', cls: 'marksman', color: '#8ff5e8',
    blurb: '강화복의 광선과 미사일로 멀리서 때립니다. 몸이 약해 거리를 두고 싸워야 합니다. 「잔여 출력」: 스킬을 쓰고 4초 안에 쏘는 첫 평타는 피해가 35% 늘어납니다.',
    melee: false, hp: 895, hpUp: 98, atk: 70, atkUp: 7, armor: 25, armorUp: 3.3, speed: 128, range: 215, atkCd: 0.8, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'unibeam', icon: 'lnx_unibeam', name: '가슴 광선', desc: '한 방향으로 굵은 광선을 1.6초 동안 내뿜습니다. 쏘는 동안 걸음이 느려집니다.', aim: 'dir', range: 400, size: 58, cd: 9, dmg: 35, hits: 8 },
      { id: 'dive', use: 'dash', icon: 'lnx_dive', name: '추진 강하', desc: '고른 자리로 날아가 내려꽂힙니다. 달아날 때도 쓸 수 있습니다.', aim: 'point', range: 300, size: 100, cd: 14, dmg: 112 },
      { id: 'swarm', icon: 'lnx_swarm', name: '어깨 미사일 일제 사격', desc: '고른 자리에 미사일 열 발을 흩뿌립니다.', aim: 'point', range: 360, size: 120, cd: 11, dmg: 46, hits: 10 },
      { id: 'sky', use: 'mass', icon: 'ult_lennox', name: '전 출력 비행 포격', desc: '5초 동안 하늘로 솟아 둘레에 포격을 쏟습니다. 그동안 공격받지 않지만 움직일 수 없습니다.', aim: 'self', range: 300, size: 300, cd: 75, dmg: 78, hits: 26 },
    ],
  },
  charon: {
    key: 'charon', unitId: 'cha_hero', name: '카론', role: '전선 제어', cls: 'controller', color: '#c4b8e8',
    blurb: '넋의 거인. 단단한 몸으로 앞에 서서 적을 묶고, 쓰러진 병사의 넋을 다시 일으킵니다. 「잿불 번짐」: 평타가 맞은 자리에서 번져 둘레의 적도 함께 피해를 입습니다.',
    melee: false, hp: 1160, hpUp: 127, atk: 60, atkUp: 5.2, armor: 38, armorUp: 4, speed: 116, range: 165, atkCd: 1.15, lifesteal: 0, splash: 48, body: 12,
    skills: [
      { id: 'toll', icon: 'cha_toll', name: '조종 울림', desc: '고른 자리에 넋의 종소리를 내리꽂습니다.', aim: 'point', range: 320, size: 120, cd: 8, dmg: 138 },
      { id: 'chains', use: 'hold', icon: 'cha_chains', name: '넋 사슬', desc: '고른 자리의 적을 1.2초 동안 묶어 움직이지도 공격하지도 못하게 합니다.', aim: 'point', range: 290, size: 105, cd: 14, dmg: 75 },
      { id: 'ashfall', icon: 'cha_ashfall', name: '잿비', desc: '넓은 자리에 잿불 여덟 덩이를 떨어뜨리고, 맞은 적을 느리게 합니다.', aim: 'point', range: 340, size: 130, cd: 13, dmg: 45, hits: 8 },
      { id: 'march', use: 'call', icon: 'ult_charon', name: '망자의 행진', desc: '근처에서 최근 쓰러진 병사들의 넋을 최소 넷, 최대 여덟까지 일으켜 10초 동안 함께 싸웁니다.', aim: 'self', range: 420, size: 420, cd: 75, dmg: 0 },
    ],
  },
  halvar: {
    key: 'halvar', unitId: 'hlv_hero', name: '케일', role: '창 전사', cls: 'vanguard', color: '#7fb0ff',
    blurb: '긴 얼음 창으로 칼보다 먼저 찌르고, 뛰어들어 여럿을 얼리는 앞줄 영웅입니다. 「서릿발 창끝」: 평타에 찔린 적은 1초 동안 20% 느려지고, 준 피해의 6%만큼 체력을 회복합니다.',
    melee: true, hp: 1150, hpUp: 127, atk: 69, atkUp: 6.3, armor: 36, armorUp: 4, speed: 126, range: 84, atkCd: 0.95, lifesteal: 0.06, splash: 0, body: 10,
    skills: [
      { id: 'throw', icon: 'hlv_throw', name: '빙창 투척', desc: '얼음 창을 던져 길 위의 적을 모두 꿰뚫고, 1.5초 동안 느리게 합니다.', aim: 'dir', range: 400, size: 60, cd: 8, dmg: 122 },
      { id: 'sweep', use: 'close', icon: 'hlv_sweep', name: '서리 휩쓸기', desc: '창대로 둘레를 크게 휩쓸어 맞은 적을 0.9초 동안 얼립니다.', aim: 'self', range: 120, size: 120, cd: 13, dmg: 90 },
      { id: 'charge', use: 'dash', icon: 'mech_halvar', name: '빙창 돌격', desc: '고른 자리까지 내달리며 길 위의 적을 0.7초 동안 얼립니다. 2초 동안 받는 피해가 30% 줄어듭니다.', aim: 'point', range: 270, size: 80, cd: 13, dmg: 95 },
      { id: 'meteor', use: 'mass', icon: 'ult_halvar', name: '유성락', desc: '하늘로 뛰어올라 고른 자리에 내리꽂힙니다. 맞은 적은 1초 동안 얼고 밀려나며, 떠 있는 동안 공격받지 않습니다. 내려앉은 뒤 3초 동안 받는 피해가 40% 줄어듭니다.', aim: 'point', range: 460, size: 165, cd: 75, dmg: 260 },
    ],
  },
  ion: {
    key: 'ion', unitId: 'ion_hero', name: '이온', role: '암살자', cls: 'hunter', color: '#7fe9ff',
    blurb: '공간의 틈으로 건너가 약한 적부터 벱니다. 손이 빠르고 공격이 매섭지만 몸이 약해, 치고 빠져야 합니다. 「틈새 회수」: 준 피해의 13%만큼 체력을 회복합니다. 8초 안에 때린 적 영웅이 쓰러지면 위상 돌진을 바로 다시 쓸 수 있습니다.',
    melee: true, hp: 1045, hpUp: 108, atk: 59, atkUp: 5.8, armor: 30, armorUp: 3.7, speed: 138, range: 62, atkCd: 0.62, lifesteal: 0.13, splash: 0, body: 10,
    skills: [
      { id: 'slash', icon: 'ion_slash', name: '위상 베기', desc: '한 방향으로 공간째 그어 길 위의 적을 한꺼번에 벱니다.', aim: 'dir', range: 310, size: 80, cd: 7.5, dmg: 128 },
      { id: 'phase', use: 'dash', icon: 'mech_ion', name: '위상 돌진', desc: '고른 자리로 건너뛰며 지나온 길의 적을 베고 1.2초 동안 느리게 합니다. 2초 동안 받는 피해가 15% 줄고, 내린 곳에서 반경 300 안의 적 영웅이 둘이면 30%, 셋이면 45% 줄어듭니다.', aim: 'point', range: 290, size: 70, cd: 10, dmg: 100 },
      { id: 'fold', use: 'hold', icon: 'ion_mark', name: '공간 표식', desc: '고른 자리의 공간을 접어 적을 0.9초 동안 묶고, 펴질 때 다시 벱니다.', aim: 'point', range: 280, size: 100, cd: 14, dmg: 85 },
      { id: 'storm', use: 'mass', icon: 'ult_ion', name: '위상 폭풍', desc: '3초 동안 공간으로 흩어져 둘레의 적 사이를 건너다니며 벱니다. 그동안 공격받지 않습니다.', aim: 'self', range: 230, size: 230, cd: 75, dmg: 64, hits: 12 },
    ],
  },
  teres: {
    key: 'teres', unitId: 'tr_hero', name: '테레스', role: '저격수', cls: 'marksman', color: '#8fe0cf',
    blurb: '뼈 작살을 누구보다 멀리 던집니다. 「숨소리 추적」: 같은 적을 평타로 이어 맞힐수록 평타 피해가 8%씩, 40%까지 늘어납니다.',
    melee: false, hp: 900, hpUp: 94, atk: 87, atkUp: 8.4, armor: 24, armorUp: 3.2, speed: 122, range: 250, atkCd: 1.3, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'harpoon', use: 'hold', icon: 'tr_harpoon', name: '작살 꿰기', desc: '밧줄 달린 작살로 처음 맞은 적을 앞까지 끌어당겨 0.7초 동안 묶습니다.', aim: 'dir', range: 380, size: 44, cd: 13, dmg: 100 },
      { id: 'scatter', icon: 'tr_scatter', name: '뼈 산탄', desc: '앞쪽 부채꼴로 뼈 조각을 흩뿌려 맞은 적을 밀어냅니다. 파고든 적을 떼어 낼 때 좋습니다.', aim: 'dir', range: 240, size: 35, cone: true, cd: 9, dmg: 118 },
      { id: 'tremor', icon: 'tr_tremor', name: '땅울림 경보', desc: '넓은 자리의 땅을 울려 2.5초 동안 느리게 합니다. 수풀에 숨은 적도 5초 동안 드러납니다.', aim: 'point', range: 420, size: 170, cd: 14, dmg: 60 },
      { id: 'abyss', use: 'line', icon: 'ult_teres', name: '천 길 아래의 화살', desc: '1.3초 동안 멈춰 겨눈 뒤 맵 끝까지 꿰뚫는 한 발을 쏩니다. 겨누다가 묶이면 끊깁니다.', aim: 'dir', range: 1200, size: 70, cd: 75, dmg: 330 },
    ],
  },
  zarkan: {
    key: 'zarkan', unitId: 'zrk_hero', name: '자르칸', role: '격투가', cls: 'vanguard', color: '#ff4d5e',
    blurb: '맨주먹으로 바짝 붙어 싸우고, 때린 만큼 버팁니다. 「넷째 주먹」: 네 번째 평타마다 적을 올려쳐 0.45초 동안 묶습니다. 준 피해의 10%만큼 체력을 회복합니다.',
    melee: true, hp: 1135, hpUp: 129, atk: 60, atkUp: 6.3, armor: 35, armorUp: 4.1, speed: 134, range: 62, atkCd: 0.6, lifesteal: 0.1, splash: 0, body: 10,
    skills: [
      { id: 'palm', icon: 'zrk_palm', name: '장풍', desc: '넓은 바람을 내질러 길 위의 적을 맞히고 멀리 밀어냅니다.', aim: 'dir', range: 270, size: 110, cd: 8, dmg: 125 },
      { id: 'grab', use: 'dash', icon: 'zrk_stomp', name: '잡아 던지기', desc: '고른 자리로 뛰어들어 가장 가까운 적을 붙잡고, 달려온 쪽으로 메어쳐 0.9초 동안 묶습니다.', aim: 'point', range: 260, size: 70, cd: 13, dmg: 120 },
      { id: 'boil', use: 'buff', icon: 'zrk_boil', name: '끓는 피', desc: '6초 동안 공격 속도가 40%, 흡혈이 12%, 이동 속도가 12% 늘어납니다.', aim: 'self', range: 0, size: 60, cd: 16, dmg: 0 },
      { id: 'heart', use: 'kill', icon: 'ult_zarkan', name: '대맥동', desc: '0.9초 동안 기를 모아 한 적에게 온 힘을 꽂고 둘레까지 터뜨립니다. 모으는 동안 받는 피해가 절반으로 줄고, 준 피해의 30%만큼 체력을 회복합니다.', aim: 'point', range: 240, size: 170, cd: 65, dmg: 440 },
    ],
  },
  exmachina: {
    key: 'exmachina', unitId: 'exm_hero', name: '엑스마키나', role: '집행자', cls: 'vanguard', color: '#ffd77a',
    blurb: '한 명을 지목해 끝까지 쫓는 집행자입니다. 「집행 명부」: 평타나 스킬로 세 번 맞힌 적 영웅에게 6초 동안 선고를 내립니다. 선고받은 적에게 주는 피해가 10% 늘어나고, 그 피해의 12%만큼 체력을 회복합니다. 선고는 한 명에게만 걸립니다.',
    melee: true, hp: 1080, hpUp: 123, atk: 71, atkUp: 6.5, armor: 35, armorUp: 4, speed: 124, range: 74, atkCd: 1, lifesteal: 0.04, splash: 0, body: 11,
    skills: [
      { id: 'verdict', use: 'hold', icon: 'exm_verdict', name: '판결', desc: '고른 자리에 빛의 칼을 떨어뜨려 맞은 적을 0.6초 동안 묶습니다. 맞은 적 영웅 가운데 가장 가까운 하나에게 바로 선고를 내립니다.', aim: 'point', range: 370, size: 78, cd: 9, dmg: 115 },
      { id: 'twinlance', icon: 'exm_lance', name: '두 갈래 창', desc: '앞으로 길게 두 번 찔러 줄 위의 적을 모두 꿰뚫습니다. 둘째 찌르기가 선고받은 적에게 맞으면 그 앞까지 파고듭니다.', aim: 'dir', range: 220, size: 60, cd: 8, dmg: 72, hits: 2 },
      { id: 'descent', use: 'dash', icon: 'mech_exmachina', name: '강림', desc: '날아올라 고른 자리에 내려앉으며 둘레의 적을 밀어내고 0.6초 동안 묶습니다. 선고받은 적이 쓰러지면 남은 대기 시간이 절반이 됩니다.', aim: 'point', range: 330, size: 110, cd: 15, dmg: 100 },
      { id: 'genesis', use: 'mass', icon: 'ult_exmachina', name: '제네시스', desc: '3.6초 동안 하늘에 떠서 천천히 움직이며 둘레의 적에게 빛기둥을 다섯 차례 내립니다. 하나는 늘 선고받은 적에게 떨어집니다. 끝나면 둘레의 우리 영웅이 체력의 10%를 회복합니다.', aim: 'self', range: 400, size: 400, cd: 75, dmg: 92, hits: 5 },
    ],
  },
  bran: {
    key: 'bran', unitId: 'brn_colossus', name: '브란', role: '거신', cls: 'vanguard', color: '#e8b04a',
    blurb: '고철 거신에 올라탄 아주 단단한 영웅입니다. 느리지만 앞에 서서 길을 엽니다. 「고철 포탄」: 평타 포탄이 터져 둘레의 적도 함께 피해를 입습니다.',
    melee: false, hp: 1890, hpUp: 197, atk: 125, atkUp: 9.8, armor: 44, armorUp: 4.6, speed: 118, range: 175, atkCd: 1.2, lifesteal: 0, splash: 46, body: 20,
    skills: [
      { id: 'stomp', use: 'close', icon: 'brn_stomp', name: '내려찍기', desc: '발을 굴러 둘레의 적을 0.7초 동안 묶습니다.', aim: 'self', range: 130, size: 130, cd: 10, dmg: 118 },
      { id: 'furnace', icon: 'brn_furnace', name: '용광로 분사', desc: '2초 동안 앞으로 쇳물을 뿜습니다. 뿜는 동안 걸음이 느려집니다.', aim: 'dir', range: 270, size: 76, cd: 9, dmg: 32, hits: 10 },
      { id: 'overdrive', use: 'buff', icon: 'brn_overdrive', name: '과부하 가동', desc: '7초 동안 공격력이 25%, 이동 속도가 10% 늘고 받는 피해가 20% 줄어듭니다.', aim: 'self', range: 0, size: 70, cd: 18, dmg: 0 },
      { id: 'rampage', use: 'mass', icon: 'mech_bran', name: '무쇠 어미 폭주', desc: '7초 동안 몸집이 커져 둘레의 적을 짓밟고 밀어냅니다. 받는 피해가 30% 줄고 걸음이 빨라집니다.', aim: 'self', range: 130, size: 130, cd: 75, dmg: 66, hits: 14 },
    ],
  },
  skadi: {
    key: 'skadi', unitId: 'ska_hero', born: { style: 'tracer', speed: 900, trail: 14 }, name: '스카디', role: '설원 사냥꾼', cls: 'hunter', color: '#bfeaff',
    blurb: '얼음 석궁으로 적을 느리게 한 뒤 쫓아가 끝냅니다. 「파쇄」: 느려지거나 묶인 적에게 주는 평타 피해가 15% 늘어납니다.',
    melee: false, hp: 880, hpUp: 92, atk: 77, atkUp: 6.9, armor: 26, armorUp: 3.3, speed: 126, range: 205, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'icevolley', icon: 'ska_frostVolley', name: '결빙탄 일제 사격', desc: '한 줄로 결빙탄을 쏟아 지나가는 적을 모두 꿰뚫고 1.8초 동안 느리게 합니다.', aim: 'dir', range: 380, size: 95, cd: 8.5, dmg: 128 },
      { id: 'chase', use: 'dash', icon: 'ska_chase', name: '추격 명령', desc: '고른 쪽으로 미끄러져 나가고, 3초 동안 이동 속도가 25%, 공격 속도가 30% 빨라집니다.', aim: 'point', range: 240, size: 60, cd: 12, dmg: 0 },
      { id: 'shards', icon: 'ska_shardStorm', name: '얼음 파편 폭풍', desc: '넓은 자리에 얼음 파편 열 조각을 떨어뜨리고, 맞은 적을 느리게 합니다.', aim: 'point', range: 350, size: 120, cd: 13, dmg: 40, hits: 10 },
      { id: 'hunt', use: 'buff', icon: 'ult_skadi', name: '대사냥', desc: '8초 동안 지도 위의 적 영웅이 모두 드러나고 처음 2초는 느려집니다. 그동안 스카디는 공격력이 30%, 이동 속도가 20% 늘고 평타가 적을 느리게 합니다.', aim: 'self', range: 0, size: 120, cd: 75, dmg: 0 },
    ],
  },
  cecilia: {
    key: 'cecilia', unitId: 'cc_hero', born: { style: 'tracer', speed: 0 }, name: '세실리아', role: '거울 기사', cls: 'bulwark', color: '#cfe6ff',
    blurb: '오래 버티며 싸움터 한가운데를 차지합니다. 「거울 갑주」: 적 영웅에게 받은 피해의 6%를 늘 돌려줍니다.',
    melee: true, hp: 1210, hpUp: 133, atk: 70, atkUp: 5.7, armor: 44, armorUp: 4.8, speed: 125, range: 70, atkCd: 1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'flare', icon: 'cc_flare', name: '빛 모으기', desc: '모은 빛을 한 줄로 쏘아 지나가는 적을 모두 태웁니다.', aim: 'dir', range: 340, size: 90, cd: 8, dmg: 173 },
      { id: 'glare', use: 'hold', icon: 'cc_glare', name: '눈부심', desc: '방패의 빛을 터뜨려 둘레의 적을 1.1초 동안 묶습니다.', aim: 'self', range: 150, size: 150, cd: 10, dmg: 110 },
      { id: 'polish', use: 'buff', icon: 'cc_polish', name: '거울 닦기', desc: '4초 동안 받는 피해가 30% 줄고, 적 영웅에게 받은 피해의 35%를 그대로 돌려줍니다.', aim: 'self', range: 0, size: 90, cd: 16, dmg: 0 },
      { id: 'kaleido', use: 'close', icon: 'ult_cecilia', name: '만화경', desc: '6초 동안 둘레의 적 사이로 빛이 튕겨 다닙니다. 한 번에 다섯까지, 영웅부터 때립니다. 그동안 받는 피해가 15% 줄어듭니다.', aim: 'self', range: 260, size: 260, cd: 72, dmg: 62, hits: 12 },
    ],
  },
  tonica: {
    key: 'tonica', unitId: 'tn_hero', born: { style: 'tracer', speed: 700, trail: 14 }, name: '토니카', role: '합창 지휘자', cls: 'support', color: '#8fdccf',
    blurb: '지휘봉으로 우리 편의 박자를 끌어올립니다. 「강박」: 네 번째 평타마다 피해가 45% 늘어납니다.',
    melee: false, hp: 950, hpUp: 99, atk: 59, atkUp: 5.2, armor: 28, armorUp: 3.5, speed: 123, range: 195, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'round', icon: 'tn_round', name: '돌림노래', desc: '고른 자리에 음파를 울리고, 0.8초 뒤 같은 자리에서 한 번 더 울립니다.', aim: 'point', range: 340, size: 115, cd: 8, dmg: 74, hits: 2 },
      { id: 'crescendo', use: 'buff', icon: 'tn_crescendo', name: '크레셴도', desc: '5초 동안 자신과 곁의 우리 영웅은 이동 속도가 15%, 공격 속도가 15%, 공격력이 6% 오릅니다.', aim: 'self', range: 320, size: 320, cd: 14, dmg: 0 },
      { id: 'rest', use: 'hold', icon: 'tn_rest', name: '쉼표', desc: '고른 자리의 소리를 지워, 그 안의 적을 1.1초 동안 묶습니다.', aim: 'point', range: 320, size: 100, cd: 14, dmg: 64 },
      { id: 'requiem', use: 'call', icon: 'ult_tonica', name: '레퀴엠', desc: '일곱 박 동안 둘레의 적을 때리고, 박마다 둘레의 우리 영웅을 최대 체력의 2.4%씩 회복시킵니다. 움직이며 지휘합니다.', aim: 'self', range: 380, size: 380, cd: 78, dmg: 36, hits: 7 },
    ],
  },
  ursha: {
    key: 'ursha', unitId: 'urs_hero', born: { style: 'bullet', speed: 760, trail: 8 }, name: '우르샤', role: '심연의 손', cls: 'controller', color: '#7cc4e8',
    blurb: '적을 한데 끌어모아 늪에 가둡니다. 「놓지 않는 손」: 평타에 맞은 적은 1초 동안 15% 느려집니다.',
    melee: false, hp: 1040, hpUp: 118, atk: 62, atkUp: 5.6, armor: 34, armorUp: 3.9, speed: 118, range: 155, atkCd: 1.1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'bog', icon: 'urs_acidBog', name: '산성 늪', desc: '고른 자리를 4초 동안 산성 늪으로 만듭니다. 안에 선 적은 계속 피해를 입고 느려집니다.', aim: 'point', range: 320, size: 115, cd: 10, dmg: 25, hits: 8 },
      { id: 'drag', use: 'hold', icon: 'urs_drag', name: '끌어당기기', desc: '고른 자리에서 촉수가 솟아 둘레의 적을 가운데로 끌어모으고 0.5초 동안 묶습니다.', aim: 'point', range: 310, size: 140, cd: 14, dmg: 72 },
      { id: 'coil', use: 'close', icon: 'urs_coil', name: '휘감기', desc: '둘레의 적을 휘감아 0.8초 동안 묶고 체력을 빨아들입니다. 영웅에게서는 더 많이 회복합니다.', aim: 'self', range: 130, size: 130, cd: 13, dmg: 105 },
      { id: 'grasp', use: 'mass', icon: 'ult_ursha', name: '심연의 손아귀', desc: '큰 자리가 늪으로 꺼지며 거대한 촉수들이 솟아, 적을 1초 동안 묶은 뒤 4초 동안 짓누르고 40% 느리게 합니다.', aim: 'point', range: 380, size: 200, cd: 76, dmg: 37, hits: 8 },
    ],
  },
  valkyrie07: {
    key: 'valkyrie07', unitId: 'v07_hero', born: { style: 'bullet', speed: 1100, trail: 12 }, name: '발키리', role: '강하 사령관', cls: 'marksman', color: '#4fd1e8',
    blurb: '펄스 소총으로 멀리서 쏘고, 궤도의 불을 불러 내립니다. 위험하면 강하 포드로 자리를 옮깁니다. 「교범 사격」: 멀리 있는 적(사거리의 3분의 2 밖)에게 쏜 평타는 피해가 10% 늘어납니다.',
    melee: false, hp: 850, hpUp: 91, atk: 74, atkUp: 7.6, armor: 25, armorUp: 3.2, speed: 121, range: 228, atkCd: 1.05, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'grenade', icon: 'v07_pulseGrenadeField', name: '펄스 수류탄', desc: '고른 자리에 수류탄 셋을 던져 터뜨리고, 맞은 적을 1.2초 동안 느리게 합니다.', aim: 'point', range: 330, size: 60, cd: 9, dmg: 62, hits: 3 },
      { id: 'orbital', use: 'poke', icon: 'v07_orbitalLaser', name: '궤도 레이저 사격', desc: '0.9초 뒤 고른 자리에 궤도에서 굵은 빛줄기가 내리꽂힙니다. 늦게 떨어지는 대신 피해가 큽니다.', aim: 'point', range: 420, size: 85, cd: 12, dmg: 180 },
      { id: 'podraid', use: 'dash', icon: 'v07_podRaid', name: '드랍포드 급습', desc: '강하 포드를 타고 고른 자리로 떨어집니다. 떠 있는 동안 공격받지 않고, 떨어진 자리의 적은 0.6초 동안 묶입니다.', aim: 'point', range: 330, size: 95, cd: 17, dmg: 100 },
      { id: 'company', use: 'mass', icon: 'ult_valkyrie07', name: '전 중대 강하', desc: '넓은 자리에 빈 강하 포드 여덟이 연달아 떨어져 부딪힌 적에게 피해를 주고 0.8초 동안 25% 느리게 합니다.', aim: 'point', range: 430, size: 150, cd: 76, dmg: 118, hits: 8 },
    ],
  },
  fornax: {
    key: 'fornax', unitId: 'fnx_hero', born: { style: 'tracer', speed: 0 }, name: '포르낙스', role: '별의 대장장이', cls: 'vanguard', color: '#ff9a3c',
    blurb: '큰 망치로 앞줄을 두드립니다. 「벼림」: 적을 쓰러뜨려 별 조각을 모으면 여섯 단계까지 몸이 커지고, 한 단계마다 공격력 4.5%와 최대 체력 3%를 얻습니다. 쓰러지면 한 단계 식습니다.',
    melee: true, hp: 1335, hpUp: 155, atk: 82, atkUp: 7.5, armor: 41, armorUp: 4.8, speed: 126, range: 80, atkCd: 1, lifesteal: 0.06, splash: 0, body: 12,
    skills: [
      { id: 'starhammer', icon: 'fx_hammer', name: '별똥 망치', desc: '고른 자리에 달군 쇳덩이를 떨어뜨리고, 맞은 적을 1초 동안 느리게 합니다.', aim: 'point', range: 330, size: 115, cd: 8, dmg: 141 },
      { id: 'quench', use: 'close', icon: 'fx_quench', name: '담금질', desc: '3초 동안 받는 피해가 35% 줄고, 끝나는 순간 둘레로 뜨거운 김을 터뜨립니다.', aim: 'self', range: 140, size: 150, cd: 12, dmg: 145 },
      { id: 'share', use: 'buff', icon: 'fx_share', name: '불씨 나누기', desc: '6초 동안 자신과 곁의 우리 영웅의 공격력이 12% 오릅니다. 벼림 한 단계마다 1%씩 더 오릅니다.', aim: 'self', range: 300, size: 300, cd: 16, dmg: 0 },
      { id: 'supernova', use: 'mass', icon: 'ult_fornax', name: '초신성 단조', desc: '6초 동안 몸을 여덟 단계까지 벼리고 이동 속도가 15% 빨라집니다. 끝나는 순간 둘레를 크게 터뜨려 적을 조금 밀어냅니다.', aim: 'self', range: 210, size: 220, cd: 74, dmg: 340 },
    ],
  },
  grida: {
    key: 'grida', unitId: 'grd_hero', born: { style: 'tracer', speed: 0 }, name: '그리다', role: '눈사태 장군', cls: 'controller', color: '#a8dcff',
    blurb: '눈덩이를 굴려 전선을 통째로 밀어냅니다. 「얼음 깨기」: 느려지거나 묶인 적에게 주는 모든 피해가 8% 늘어납니다.',
    melee: true, hp: 1265, hpUp: 140, atk: 59, atkUp: 5.6, armor: 42, armorUp: 4.7, speed: 121, range: 74, atkCd: 1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'avalanche', icon: 'mech_grida', name: '눈사태', desc: '눈덩이를 굴려 부딪힌 적을 밀고 느리게 합니다. 멀리 구를수록, 눈더미를 지날수록 커지고 피해도 늘어납니다.', aim: 'dir', range: 430, size: 90, cd: 8.5, dmg: 145 },
      { id: 'drift', icon: 'gd_drift', name: '눈더미 쌓기', desc: '고른 자리에 5초 동안 눈더미를 쌓아, 안에 든 적을 계속 느리게 합니다.', aim: 'point', range: 300, size: 130, cd: 12, dmg: 16, hits: 10 },
      { id: 'flash', use: 'close', icon: 'gd_flash', name: '급속 동결', desc: '둘레의 적을 0.8초 동안 얼립니다. 굴러가던 내 눈덩이도 그 자리에서 터져 둘레를 얼립니다.', aim: 'self', range: 130, size: 130, cd: 13, dmg: 95 },
      { id: 'snowwall', use: 'mass', icon: 'ult_grida', name: '대눈사태', desc: '고른 쪽으로 넓은 눈 벽을 밀어 보냅니다. 휩쓸린 적은 밀려나며 1.1초 동안 얼어붙습니다.', aim: 'dir', range: 600, size: 300, cd: 76, dmg: 290 },
    ],
  },
  kshir: {
    key: 'kshir', unitId: 'ksh_hero', born: { style: 'tracer', speed: 0 }, name: '크쉬르', role: '겹턱의 사냥꾼', cls: 'hunter', color: '#e0303c',
    blurb: '땅속에 숨어 다가가 솟구쳐 뭅니다. 「피 냄새」: 준 피해의 일부만큼 체력을 회복합니다. 들키면 오래 버티지 못합니다.',
    melee: true, hp: 1185, hpUp: 124, atk: 76, atkUp: 6.9, armor: 35, armorUp: 4.2, speed: 131, range: 66, atkCd: 0.82, lifesteal: 0.16, splash: 0, body: 10,
    skills: [
      { id: 'rend', icon: 'ksh_rend', name: '땅 가르기', desc: '발톱으로 땅을 갈라 한 줄에 선 적을 모두 할큅니다.', aim: 'dir', range: 300, size: 80, cd: 7.5, dmg: 150 },
      { id: 'burrow', use: 'hide', icon: 'mech_kshir', name: '매복', desc: '5초 동안 땅속에 숨고 이동 속도가 25% 빨라집니다. 포탑이나 바짝 붙은 적에게만 보이며, 나와서 치는 첫 평타는 두 배, 스킬은 40% 더 큰 피해를 줍니다.', aim: 'self', range: 0, size: 60, cd: 13, dmg: 0 },
      { id: 'lure', use: 'hold', icon: 'ksh_lure', name: '미끼 울음', desc: '고른 자리에서 울음을 울려 둘레의 적을 가운데로 끌어모으고 0.4초 동안 묶습니다.', aim: 'point', range: 290, size: 130, cd: 13, dmg: 95 },
      { id: 'bloodhunt', use: 'mass', icon: 'ult_kshir', name: '혈흔 추적', desc: '고른 자리의 적에게 피해를 주고 1.5초 동안 30% 느리게 하며, 8초 동안 피의 표식을 남깁니다. 표식이 붙은 적은 숨어도 보입니다. 그동안 크쉬르는 이동 속도가 25%, 공격 속도가 15% 빨라지고 표식이 붙은 적에게 피해를 25% 더 줍니다. 표식이 붙은 영웅이 쓰러지면 체력을 회복하고 다시 숨습니다.', aim: 'point', range: 380, size: 190, cd: 66, dmg: 225 },
    ],
  },
  canon: {
    key: 'canon', unitId: 'cn_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '카논', role: '율법 서기관', cls: 'controller', color: '#f2d27a',
    blurb: '죄를 적어 두었다가 한꺼번에 묻습니다. 「판결 기입」: 평타와 스킬로 증거 네 장이 쌓인 영웅은 2.5초 뒤 최대 체력의 10%를 잃습니다.',
    melee: false, hp: 955, hpUp: 105, atk: 57, atkUp: 5.3, armor: 27, armorUp: 3.5, speed: 119, range: 190, atkCd: 1.05, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'evidence', icon: 'cn_evidence', name: '증거 제출', desc: '고른 자리를 빛으로 내려찍고, 맞은 적에게 증거 두 장을 적습니다.', aim: 'point', range: 340, size: 105, cd: 8, dmg: 134 },
      { id: 'objection', icon: 'cn_noTolerance', name: '묵인 불가', desc: '넓은 자리의 적을 2초 동안 느리게 하고 증거 한 장을 적습니다. 숨은 적도 5초 동안 드러납니다.', aim: 'point', range: 360, size: 150, cd: 12, dmg: 72 },
      { id: 'sign', use: 'buff', icon: 'cn_sign', name: '서명', desc: '4초 동안 자신과 곁의 우리 영웅이 받는 피해가 18% 줄어듭니다.', aim: 'self', range: 300, size: 300, cd: 15, dmg: 0 },
      { id: 'reading', use: 'mass', icon: 'ult_canon', name: '판결문 낭독', desc: '고른 자리에 판결문을 펼쳐 적을 느리게 합니다. 1.6초 뒤 그 안에 남은 적은 피해를 입고, 영웅은 최대 체력의 10%를 더 잃습니다.', aim: 'point', range: 390, size: 210, cd: 76, dmg: 170 },
    ],
  },
  orr: {
    key: 'orr', unitId: 'orr_hero', born: { style: 'tracer', speed: 760, trail: 14 }, name: '오르', role: '시간 직조자', cls: 'support', color: '#5fe0d0',
    blurb: '시간을 늦추고, 당기고, 되감습니다. 체력이 깎인 우리 편을 몇 초 전으로 돌려놓습니다. 「남는 시간」: 스킬을 쓸 때마다 다른 스킬의 대기 시간이 0.6초씩 줄어듭니다.',
    melee: false, hp: 985, hpUp: 105, atk: 56, atkUp: 5.4, armor: 26, armorUp: 3.4, speed: 121, range: 195, atkCd: 0.88, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'stasis', icon: 'orr_stasis', name: '정지장', desc: '고른 자리의 시간을 4초 동안 늦춥니다. 안에 든 적은 계속 피해를 입고 40% 느려집니다.', aim: 'point', range: 330, size: 115, cd: 10, dmg: 24, hits: 8 },
      { id: 'haste', use: 'buff', icon: 'orr_haste', name: '시간 가속', desc: '5초 동안 자신과 곁의 우리 영웅은 이동 속도가 15%, 공격 속도가 15% 빨라집니다.', aim: 'self', range: 320, size: 320, cd: 14, dmg: 0 },
      { id: 'rewind', use: 'aid', icon: 'mech_orr', name: '되감기', desc: '자신과, 체력이 가장 많이 깎인 우리 영웅의 체력을 지난 4초 가운데 가장 많던 때로 되돌립니다 (최대 체력의 28%까지). 오르는 4초 전 자리로 돌아갑니다.', aim: 'self', range: 340, size: 340, cd: 25, dmg: 0 },
      { id: 'timestop', use: 'mass', icon: 'ult_orr', name: '시간 정지', desc: '고른 자리의 적을 멈춥니다. 영웅은 1.25초, 병사와 괴수는 3초입니다. 멈춘 동안 받은 피해는 쌓였다가 풀릴 때 20% 늘어 한꺼번에 터집니다.', aim: 'point', range: 370, size: 190, cd: 78, dmg: 150 },
    ],
  },
  loco: {
    key: 'loco', unitId: 'lc_hero', born: { style: 'tracer', speed: 0 }, name: '로코', role: '궤도 기관사', cls: 'bulwark', color: '#b87333',
    blurb: '석탄 삽을 든 늙은 기관사. 선로를 깔아 우리 편을 빨리 들이고 빼며, 기관차로 길을 엽니다. 「증기 정비」: 내 선로 곁의 우리 영웅과 자신은 초마다 최대 체력의 1%를 회복합니다.',
    melee: true, hp: 1270, hpUp: 138, atk: 71, atkUp: 6.5, armor: 46, armorUp: 4.7, speed: 119, range: 76, atkCd: 1.1, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'coal', icon: 'lc_coal', name: '석탄 투척', desc: '고른 자리에 불붙은 석탄 한 삽을 던집니다. 맞은 자리는 4초 동안 불타 안에 선 적을 계속 태웁니다.', aim: 'point', range: 320, size: 105, cd: 8, dmg: 107 },
      { id: 'rail', use: 'path', icon: 'mech_loco', name: '선로 깔기', desc: '발밑에서 고른 쪽으로 선로를 8초 동안 깝니다. 선로 위의 우리 편은 이동 속도가 25% 빨라집니다.', aim: 'dir', range: 520, size: 110, cd: 16, dmg: 0 },
      { id: 'whistle', use: 'close', icon: 'lc_whistle', name: '기적 소리', desc: '귀를 찢는 기적을 울려 둘레의 적을 밀어내고 1.5초 동안 35% 느리게 합니다.', aim: 'self', range: 190, size: 190, cd: 12, dmg: 85 },
      { id: 'runaway', use: 'mass', icon: 'ult_loco', name: '폭주 기관차', desc: '고른 쪽으로 기관차를 풀어 보냅니다. 길 위의 적을 들이받아 옆으로 튕기고, 끝에서 보일러가 터집니다. 내 선로 위에서 보내면 더 멀리 달리고 더 세게 들이받습니다.', aim: 'dir', range: 800, size: 90, cd: 72, dmg: 190 },
    ],
  },
  nox: {
    key: 'nox', unitId: 'nox_hero', born: { style: 'tracer', speed: 880, trail: 14 }, name: '녹스', role: '일식의 수호자', cls: 'marksman', color: '#8a5cf0',
    blurb: '해를 가려 싸움터를 밤으로 만듭니다. 어둠 속의 적은 멀리 쏘지 못하고, 우리 영웅은 숨습니다. 「그늘 사냥」: 우리 어둠 속에 든 적에게 주는 평타 피해가 12% 늘어납니다.',
    melee: false, hp: 1060, hpUp: 104, atk: 87, atkUp: 8.1, armor: 27, armorUp: 3.3, speed: 124, range: 210, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'sunflare', icon: 'nox_flare', name: '흑점 폭발', desc: '고른 자리에 가둬 둔 햇빛이 0.6초 뒤 터집니다.', aim: 'point', range: 350, size: 95, cd: 7.5, dmg: 155 },
      { id: 'eclipse', use: 'shade', icon: 'mech_nox', name: '일식', desc: '고른 자리에 6초 동안 어둠을 드리웁니다. 안에 든 적은 사거리가 30% 줄고, 안에 든 우리 영웅은 바짝 다가온 적에게만 보입니다.', aim: 'point', range: 300, size: 190, cd: 18, dmg: 0 },
      { id: 'lightrain', icon: 'nox_rain', name: '빛살 낙하', desc: '넓은 자리에 빛살 여덟 줄기를 떨어뜨리고, 맞은 적을 느리게 합니다.', aim: 'point', range: 340, size: 120, cd: 11, dmg: 48, hits: 8 },
      { id: 'totality', use: 'shade', icon: 'ult_nox', name: '개기 일식', desc: '8초 동안 큰 어둠이 녹스를 따라다닙니다. 안에 든 적은 사거리가 30% 줄고, 안에 든 우리 영웅은 바짝 다가온 적에게만 보입니다.', aim: 'self', range: 460, size: 460, cd: 78, dmg: 0 },
    ],
  },
  ruen: {
    key: 'ruen', unitId: 'ru_hero', born: { style: 'bullet', speed: 700, trail: 8 }, name: '루엔', role: '정원사', cls: 'support', color: '#8fd468',
    blurb: '싸움터에 정원을 가꿉니다. 싹은 우리 편을 회복시키고, 덤불은 적의 발을 붙잡고, 나무는 열매를 던집니다. 「서두르지 않는 걸음」: 1.5초 넘게 제자리에 서 있으면 받는 피해가 8% 줄어듭니다.',
    melee: false, hp: 1200, hpUp: 122, atk: 69, atkUp: 6.2, armor: 30, armorUp: 3.6, speed: 119, range: 180, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'seed', use: 'plant', icon: 'mech_ruen', name: '씨앗 심기', desc: '고른 자리에 씨앗을 심습니다. 싹(4초)은 둘레의 우리 영웅을 회복시키고, 덤불(6초)은 둘레의 적을 찌르며 30% 느리게 하고, 나무(10초)는 2초마다 열매를 던집니다. 셋까지 심을 수 있고, 적이 부술 수 있습니다.', aim: 'point', range: 300, size: 150, cd: 9, dmg: 66 },
      { id: 'vinenet', use: 'hold', icon: 'ru_vineNet', name: '덩굴 그물', desc: '고른 자리에서 덩굴이 솟아 적을 1초 동안 묶습니다.', aim: 'point', range: 320, size: 120, cd: 13, dmg: 98 },
      { id: 'compost', use: 'aid', icon: 'ru_compost', name: '거름 주기', desc: '고른 자리의 우리 영웅을 회복시키고, 그 안의 내 식물을 곧바로 한 단계 키웁니다. 나무는 5초 더 삽니다.', aim: 'point', range: 300, size: 150, cd: 11, dmg: 0 },
      { id: 'season', use: 'call', icon: 'ult_ruen', name: '한철', desc: '내 식물이 모두 곧바로 나무가 되고, 8초 동안 루엔 둘레에 꽃가루 폭풍이 붑니다. 안에 든 적은 25% 느려지고 피해를 10% 더 입으며, 우리 영웅은 초마다 최대 체력의 1%를 회복합니다.', aim: 'self', range: 420, size: 420, cd: 78, dmg: 0 },
    ],
  },
  vespa: {
    key: 'vespa', unitId: 'ves_hero', born: { style: 'tracer', speed: 760, trail: 16 }, name: '베스파', role: '기생 군락의 여왕', cls: 'hunter', color: '#ff6fb5',
    blurb: '붙어서 빨아먹으며 버팁니다. 포식 광란으로 우리 편에게도 흡혈을 나눠 주고, 적 병사를 빼앗아 제 편으로 삼습니다. 「기생 흡수」: 준 피해의 12%만큼 체력을 회복합니다. 유충이 준 피해로는 회복하지 않습니다.',
    melee: false, hp: 1010, hpUp: 99, atk: 64, atkUp: 5.7, armor: 26, armorUp: 3.3, speed: 130, range: 175, atkCd: 0.85, lifesteal: 0.12, splash: 0, body: 10,
    skills: [
      { id: 'spore', icon: 'ves_sporeBurst', name: '산란 포자', desc: '고른 자리에 포자가 터지고, 4초 동안 포자 구름이 남아 안에 선 적에게 계속 피해를 줍니다.', aim: 'point', range: 320, size: 110, cd: 9, dmg: 54 },
      { id: 'feast', use: 'buff', icon: 'ves_feast', name: '포식 광란', desc: '5초 동안 자신과 곁의 우리 영웅이 준 피해의 12%만큼 체력을 더 회복하고, 공격 속도가 15% 빨라집니다.', aim: 'self', range: 300, size: 300, cd: 15, dmg: 0 },
      { id: 'brood', icon: 'ves_broodRain', name: '유충 투하', desc: '고른 자리에 알주머니가 떨어져 터지고, 기생 유충 3마리가 7초 동안 싸웁니다.', aim: 'point', range: 300, size: 100, cd: 16, dmg: 70 },
      { id: 'takeover', use: 'mass', icon: 'ves_deputySpore', name: '군락 점령', desc: '고른 자리의 적 병사 가운데 단단한 것부터 3기가 12초 동안 우리 편이 됩니다. 그 자리의 적 영웅은 피해를 입고 1초 동안 묶입니다. 괴수와 건물은 빼앗지 못합니다.', aim: 'point', range: 380, size: 190, cd: 78, dmg: 190 },
    ],
  },
  kecht: {
    key: 'kecht', unitId: 'kt_hero', born: { style: 'tracer', speed: 0 }, name: '케흐트', role: '허물 벗는 자', cls: 'bulwark', color: '#c9893f',
    blurb: '빈 허물을 세워 대신 맞게 합니다. 적 병사와 괴수는 허물을 먼저 치고, 깨진 허물은 독 가루를 뿜습니다. 「새 살」: 초마다 최대 체력의 0.4%를 회복합니다.',
    melee: true, hp: 1610, hpUp: 169, atk: 94, atkUp: 8.1, armor: 43, armorUp: 4.6, speed: 119, range: 72, atkCd: 1.1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'wall', use: 'plant', icon: 'kt_wall', name: '허물 벽', desc: '고른 자리에 허물 셋을 나란히 세웁니다. 6초 동안 서 있고, 깨지면 4초 동안 독 가루를 뿜습니다. 허물은 6개까지 둘 수 있습니다.', aim: 'point', range: 300, size: 110, cd: 9.5, dmg: 0 },
      { id: 'shed', use: 'aid', icon: 'mech_kecht', name: '탈피', desc: '낡은 껍질을 벗어 그 자리에 허물을 남기고 4초 동안 이동 속도가 25% 빨라집니다. 체력이 절반 아래면 최대 체력의 18%를 회복합니다.', aim: 'self', range: 0, size: 60, cd: 12, dmg: 0 },
      { id: 'venom', use: 'close', icon: 'kt_venom', name: '독 껍질', desc: '서 있는 내 허물이 모두 터져 4초 동안 독 가루를 뿜습니다. 허물이 없으면 망토 한 조각을 떼어 제자리에서 터뜨립니다. 독 가루가 겹쳐도 피해는 한 번만 줍니다.', aim: 'self', range: 110, size: 110, cd: 8.5, dmg: 43, hits: 8 },
      { id: 'molt', use: 'call', icon: 'ult_kecht', name: '대탈피', desc: '자신과 곁의 우리 영웅이 최대 체력의 18%를 회복하고 4초 동안 이동 속도가 25% 빨라집니다. 앞쪽에 허물 다섯이 솟고, 10초 동안 독 가루의 피해가 2배가 됩니다.', aim: 'self', range: 380, size: 380, cd: 72, dmg: 0 },
    ],
  },
  janu: {
    key: 'janu', unitId: 'jn_hero', born: { style: 'tracer', speed: 820, trail: 12 }, name: '야누', role: '평행 분대장', cls: 'vanguard', color: '#7fe9ff',
    blurb: '두 세계에 한 발씩 걸친 몸입니다. 빛의 층에서는 단단한 몸으로 붙어 싸우고, 그늘의 층에서는 멀리서 쏩니다. 「쉬는 반쪽」: 층을 바꿀 때마다 쉬던 몸이 나서며 잃은 체력의 10%를 회복합니다.',
    melee: false, hp: 1180, hpUp: 129, atk: 78, atkUp: 7.1, armor: 32, armorUp: 3.9, speed: 124, range: 78, atkCd: 0.95, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'spear', icon: 'jn_overlap', name: '겹침', desc: '두 몸이 겹치며 앞으로 위상 창을 내지릅니다. 빛의 층이면 맞은 적이 1.2초 동안 35% 느려지고, 그늘의 층이면 피해가 25% 늘어납니다.', aim: 'dir', range: 300, size: 80, cd: 7.5, dmg: 115 },
      { id: 'layer', use: 'close', icon: 'mech_janu', name: '층 바꾸기', desc: '숨은 몸과 자리를 바꿉니다. 바꾸는 순간 둘레에 위상 파열이 일어납니다. 빛의 층은 붙어서 싸우며 공격력 +12%, 방어력 +16을 얻고, 그늘의 층은 사거리가 215로 늘어납니다.', aim: 'self', range: 120, size: 120, cd: 6, dmg: 70 },
      { id: 'refuge', use: 'aid', icon: 'jn_refuge', name: '피신', desc: '1.2초 동안 다른 층으로 사라져 공격받지 않고, 최대 체력의 12%를 회복합니다. 그동안 걸을 수 있지만 공격하지 못합니다.', aim: 'self', range: 0, size: 60, cd: 17, dmg: 0 },
      { id: 'twoworlds', use: 'buff', icon: 'ult_janu', name: '두 세계의 행군', desc: '8초 동안 두 몸이 함께 싸웁니다. 두 층의 장점을 모두 얻고 공격력이 15% 늘며, 평타마다 다른 몸이 한 번 더 때려 절반의 피해를 줍니다.', aim: 'self', range: 260, size: 260, cd: 76, dmg: 0 },
    ],
  },
  ironclad: {
    key: 'ironclad', unitId: 'icl_hero', born: { style: 'bullet', speed: 640, trail: 16 }, name: '아이언클레드', role: '공성 기갑 사령관', cls: 'marksman', color: '#f0a03c',
    blurb: '자리를 잡고 멀리서 부숩니다. 걸음은 느리지만 공성 모드로 서면 사거리가 가장 깁니다. 평타는 맞은 곳 둘레로 번집니다. 「공성 교리」: 포탑과 본진에 주는 피해가 20% 늘어납니다.',
    melee: false, hp: 1135, hpUp: 113, atk: 85, atkUp: 7.4, armor: 36, armorUp: 4, speed: 114, range: 212, atkCd: 1.2, lifesteal: 0, splash: 45, body: 11,
    skills: [
      { id: 'volley', icon: 'icl_siegeVolley', name: '일제 사격', desc: '고른 자리에 강화 포탄을 쏩니다. 잠깐 뒤 떨어져 넓게 터지고, 맞은 적은 느려집니다. 공성 모드에서는 피해가 25% 늘어납니다.', aim: 'point', range: 420, size: 95, cd: 8, dmg: 135 },
      { id: 'siege', use: 'buff', icon: 'mech_ironclad', name: '공성 모드', desc: '그 자리에 몸을 고정합니다. 걷지 못하는 대신 사거리 +40%, 공격력 +18%, 방어력 +20을 얻습니다. 다시 누르면 풀리고, 10초가 지나면 저절로 풀립니다.', aim: 'self', range: 0, size: 60, cd: 2, dmg: 0 },
      { id: 'repair', use: 'aid', icon: 'icl_emergencyRepair', name: '긴급 수리 장', desc: '자신과 곁의 우리 영웅의 체력을 회복시킵니다. 공성 모드는 풀리지 않습니다.', aim: 'self', range: 280, size: 280, cd: 16, dmg: 0 },
      { id: 'barrage', use: 'mass', icon: 'ult_ironclad', name: '전 포열 동시 사격', desc: '멀리 고른 넓은 구역에 5초 동안 포탄 스무 발이 쏟아집니다.', aim: 'point', range: 640, size: 220, cd: 80, dmg: 95, hits: 6 },
    ],
  },
  miro: {
    key: 'miro', unitId: 'mr_hero', born: { style: 'tracer', speed: 900, trail: 10 }, name: '미로', role: '틈 장난꾼', cls: 'controller', color: '#4fd8f0',
    blurb: '접힌 공간으로 적을 옮깁니다. 덫을 깔아 밟은 적을 끌어내고, 달아난 적을 왔던 자리로 되돌립니다. 「틈새 걸음」: 8초마다 적 영웅에게 받는 피해 한 번을 틈으로 흘려보냅니다.',
    melee: false, hp: 795, hpUp: 82, atk: 52, atkUp: 5, armor: 25, armorUp: 3.2, speed: 124, range: 185, atkCd: 0.95, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'trap', use: 'plant', icon: 'mech_miro', name: '틈 덫', desc: '고른 자리에 덫을 놓습니다. 적에게는 바로 곁에서만 희미하게 보입니다. 밟은 적 영웅은 피해를 입고 미로의 본진 쪽으로 230만큼 굴러 나와 0.9초 동안 묶입니다. 셋까지 놓을 수 있고 45초 뒤 닫힙니다.', aim: 'point', range: 320, size: 55, cd: 10, dmg: 90 },
      { id: 'rewound', use: 'hold', icon: 'mr_rewind', name: '되돌리기', desc: '고른 자리의 적 영웅을 2.5초 전에 있던 곳으로 되돌려 보내고 0.7초 동안 묶습니다. 다른 적은 1초 동안 묶입니다.', aim: 'point', range: 340, size: 105, cd: 13, dmg: 85 },
      { id: 'foldway', use: 'dash', icon: 'mr_fold', name: '접힌 길', desc: '고른 곳으로 곧바로 건너가며 내린 자리의 적에게 피해를 줍니다. 3초 안에 다시 누르면 떠난 자리로 돌아옵니다.', aim: 'point', range: 270, size: 80, cd: 15, dmg: 70 },
      { id: 'beyond', use: 'mass', icon: 'ult_miro', name: '접힌 저편', desc: '고른 자리의 적을 2.2초 동안 다른 차원으로 보냅니다. 그동안 아무도 건드리지 못하고, 돌아온 적은 스킬 피해를 입고 0.8초 동안 묶입니다. 영웅은 최대 체력의 18%를 더 잃습니다.', aim: 'point', range: 380, size: 180, cd: 78, dmg: 150 },
    ],
  },
  silla: {
    key: 'silla', unitId: 'sl_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '실라', role: '신경 직조자', cls: 'support', color: '#ffe2a0',
    blurb: '거미의 몸으로 신경 실을 자아 우리 편을 잇습니다. 「신경 실」: 반경 280 안의 우리 영웅과 실로 이어지고, 실 한 가닥마다 이어진 둘이 받는 피해가 5%씩 줄어듭니다.',
    melee: false, hp: 1260, hpUp: 135, atk: 72, atkUp: 6.6, armor: 30, armorUp: 3.6, speed: 121, range: 180, atkCd: 1, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'web', use: 'hold', icon: 'sl_webThrow', name: '거미줄 투척', desc: '고른 자리에 커다란 거미줄을 던집니다. 맞은 적은 1.2초 동안 발이 묶여 걷거나 뛰어들지 못합니다. 그동안에도 공격은 할 수 있습니다.', aim: 'point', range: 340, size: 105, cd: 10, dmg: 85 },
      { id: 'threads', use: 'close', icon: 'mech_silla', name: '번개 그물', desc: '제자리에 실 매듭을 두고, 5초 동안 이어진 모든 신경 실에 번개를 흘립니다. 실에 걸친 적과, 실라나 매듭에서 반경 90 안의 적은 0.5초마다 피해를 입습니다. 실은 실라를 따라 움직이고, 매듭과는 거리 400 안에서 이어집니다.', aim: 'self', range: 280, size: 280, cd: 13, dmg: 41, hits: 10 },
      { id: 'cocoon', use: 'aid', icon: 'sl_cocoonWrap', name: '고치 감싸기', desc: '곁의 우리 영웅 가운데 남은 체력의 비율이 가장 낮은 이와 자신을 실 고치로 감쌉니다. 고치는 3초 동안 피해를 대신 받아 냅니다. 받아 내는 양은 레벨과 스킬 단계, 스킬 위력이 오르면 함께 늘어납니다.', aim: 'self', range: 380, size: 380, cd: 14, dmg: 0 },
      { id: 'sync', use: 'call', icon: 'ult_silla', name: '전 군체 동기화', desc: '8초 동안 우리 영웅 모두가 거리와 상관없이 이어집니다. 받는 피해가 모두 20% 줄고, 모든 실과 실라의 반경 90 안에 두 배로 센 번개가 흐릅니다.', aim: 'self', range: 600, size: 600, cd: 78, dmg: 70, hits: 16 },
    ],
  },
  seraph: {
    key: 'seraph', unitId: 'srp_hero', born: { style: 'bullet', speed: 760, trail: 10 }, name: '세라프', role: '공중 강습 사령관', cls: 'hunter', color: '#ffd166',
    blurb: '비행 날개로 땅을 스치며 드론과 함께 덮칩니다. 가볍고 빠르지만 몸이 약합니다. 「제공권」: 4초 동안 맞지 않으면 이동 속도가 12% 빨라지고, 다음 평타의 피해가 40% 늘어납니다. 센 평타는 쓰고 나서 4초 뒤에 다시 찹니다.',
    melee: false, hp: 935, hpUp: 104, atk: 69, atkUp: 7, armor: 26, armorUp: 3.3, speed: 130, range: 190, atkCd: 0.85, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'strafe', icon: 'srp_strafingRun', name: '기총 소사', desc: '잠시 뒤 전투기 한 대가 고른 방향으로 스쳐 지나가며 긴 줄에 기총을 퍼붓습니다.', aim: 'dir', range: 460, size: 75, cd: 8, dmg: 118 },
      { id: 'drones', use: 'buff', icon: 'srp_droneSwarm', name: '드론 편대 사출', desc: '말벌 드론 셋이 6초 동안 곁을 돌며 0.5초마다 한 발씩 가까운 적을 쏩니다. 적 영웅을 먼저 노립니다.', aim: 'self', range: 240, size: 240, cd: 13, dmg: 19, hits: 12 },
      { id: 'climb', use: 'dash', icon: 'srp_airSuperiority', name: '급상승', desc: '날아올라 고른 자리에 내리며 둘레의 적에게 피해를 줍니다. 바위 언덕을 넘고, 떠 있는 동안 공격받지 않습니다. 내린 뒤 3초 동안 공격 속도가 30% 빨라집니다.', aim: 'point', range: 320, size: 70, cd: 14, dmg: 60 },
      { id: 'carrier', use: 'mass', icon: 'ult_seraph', name: '하늘정원 출격', desc: '공중 모함 「하늘정원」이 고른 방향으로 전장을 가로지르며 4초 동안 폭탄을 일곱 번 떨어뜨립니다. 폭격은 앞으로 나아가므로 한자리에 선 적은 두세 번 맞습니다.', aim: 'dir', range: 720, size: 260, cd: 78, dmg: 110, hits: 3 },
    ],
  },
  odra: {
    key: 'odra', unitId: 'odr_hero', born: { style: 'tracer', speed: 0 }, name: '오드라', role: '굴의 어미', cls: 'bulwark', color: '#d8c25a',
    blurb: '굴 입구를 파 두고 땅속으로 옮겨 다닙니다. 느리지만 굴 곁에서 끈질깁니다. 「굴의 품」: 내 굴 입구에서 반경 170 안에 있으면 1초마다 최대 체력의 1.6%를 회복합니다.',
    melee: true, hp: 1545, hpUp: 166, atk: 81, atkUp: 7.2, armor: 41, armorUp: 4.5, speed: 116, range: 76, atkCd: 1.1, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'quake', use: 'hold', icon: 'odr_quake', name: '땅울림', desc: '고른 자리의 땅을 울려 피해를 주고 0.8초 동안 묶습니다.', aim: 'point', range: 280, size: 105, cd: 10, dmg: 117 },
      { id: 'tunnel', use: 'dash', icon: 'mech_odra', name: '지하 갱도', desc: '땅속으로 파고들어 고른 자리로 솟아오르며 둘레의 적에게 피해를 주고 굴 입구를 남깁니다. 땅속에서는 공격받지 않습니다. 입구에서 반경 170 안에 있을 때 다른 입구 쪽으로 끝까지 겨누면 아무리 멀어도 그 입구까지 건너갑니다. 입구는 셋까지 둘 수 있습니다. 60초가 지나거나, 오드라가 없을 때 적 영웅이 1.5초 밟고 서 있으면 닫힙니다.', aim: 'point', range: 260, size: 90, cd: 12, dmg: 85 },
      { id: 'worms', use: 'plant', icon: 'odr_burrowMore', name: '굴 증식', desc: '내 굴 입구마다 굴벌레 두 마리가 기어 나와 9초 동안 싸웁니다. 가까운 입구부터 나오고, 입구가 없으면 제자리에서 나옵니다. 여섯 마리까지 부릴 수 있습니다.', aim: 'self', range: 200, size: 60, cd: 15, dmg: 0 },
      { id: 'collapse', use: 'mass', icon: 'ult_odra', name: '지반 붕락', desc: '0.7초 뒤 고른 넓은 땅이 꺼지며 피해를 주고 1.3초 동안 묶습니다. 오드라는 땅속으로 건너가 그 한가운데로 솟습니다. 그 자리에 남은 큰 굴 입구는 12초 뒤에 닫히고, 셋까지인 입구 수에 넣지 않습니다.', aim: 'point', range: 420, size: 210, cd: 80, dmg: 250 },
    ],
  },
  oyeon: {
    key: 'oyeon', unitId: 'oy_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '오연', role: '종지기', cls: 'controller', color: '#c8b27a',
    blurb: '장례 종을 놓지 못한 넋. 종소리를 들은 적은 등을 돌려 달아납니다. 「종지기의 곡」: 공포에 질렸거나 겁먹은 적에게 주는 피해가 15% 늘어납니다. 공포가 풀린 적은 4초 동안 겁먹습니다.',
    melee: false, hp: 1115, hpUp: 118, atk: 67, atkUp: 6, armor: 32, armorUp: 3.8, speed: 118, range: 175, atkCd: 1.05, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'dirge', use: 'hold', icon: 'oy_toll', name: '조종', desc: '0.35초 뒤 고른 자리에 조종(弔鐘)이 한 번 울려 피해를 주고, 적을 1초 동안 공포에 질리게 합니다. 공포에 질린 적은 공격도 스킬도 못 하고 소리에서 달아납니다.', aim: 'point', range: 320, size: 110, cd: 11.5, dmg: 113 },
      { id: 'knell', use: 'plant', icon: 'mech_oyeon', name: '흐느끼는 종', desc: '고른 자리에 종을 하나 세웁니다. 1초 뒤 울려 둘레의 적에게 피해를 주고 1.2초 동안 공포에 질리게 합니다. 종은 10초 동안 남고, 한 번 울린 뒤에는 종 둘레에서 쓰거나 그 둘레를 겨눈 「조종」에 맞춰 곧바로 다시 울립니다. 같은 적은 2초에 한 번만 놀랍니다.', aim: 'point', range: 260, size: 125, cd: 18, dmg: 94 },
      { id: 'farewell', use: 'aid', icon: 'oy_farewell', name: '마지막 배웅', desc: '남은 체력의 비율이 가장 낮은 곁의 우리 영웅(자신 포함)이 1.8초 동안 쓰러지지 않습니다. 끝나면 잃은 체력의 15%를 회복합니다.', aim: 'self', range: 360, size: 360, cd: 23, dmg: 0 },
      { id: 'hundred', use: 'mass', icon: 'ult_oyeon', name: '백 번의 종소리', desc: '커다란 넋의 종이 떠올라 오연을 따라다니며 4초 동안 일곱 번 울립니다. 울릴 때마다 둘레의 적이 피해를 입고, 첫 울림에는 1.4초 동안 공포에 질립니다. 한 번이라도 맞은 적은 마지막 울림 2초 뒤까지 받는 피해가 15% 늘어납니다.', aim: 'self', range: 330, size: 330, cd: 92, dmg: 52, hits: 7 },
    ],
  },
  helia: {
    key: 'helia', unitId: 'hel_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '헬리아', role: '항성 집광자', cls: 'marksman', color: '#ffd75e',
    blurb: '궤도 거울로 항성 빛을 모읍니다. 싸울 자리를 먼저 정해 놓고 싸웁니다. 「광휘」: 6초 동안 맞지 않으면 최대 체력 10%만큼의 빛 보호막이 생깁니다. 깎인 보호막도 다시 6초 동안 맞지 않아야 찹니다.',
    melee: false, hp: 990, hpUp: 102, atk: 64, atkUp: 6, armor: 23, armorUp: 2.9, speed: 118, range: 215, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'sunray', icon: 'hel_flare', name: '태양 플레어', desc: '0.7초 뒤 고른 자리에 항성 빛이 내리꽂힙니다. 한가운데(반경의 40%)에서 맞은 적은 피해를 1.35배로 입습니다.', aim: 'point', range: 380, size: 100, cd: 7.5, dmg: 120 },
      { id: 'lens', use: 'plant', icon: 'mech_helia', name: '집광 렌즈', desc: '고른 자리를 7초 동안 비춥니다. 빛의 원 안에 선 우리 영웅은 공격력이 18% 늡니다. 헬리아가 안에 서 있으면 모든 스킬의 사거리도 15% 늘어납니다.', aim: 'point', range: 280, size: 150, cd: 14, dmg: 0 },
      { id: 'focus', icon: 'hel_focus', name: '집광 광선', desc: '고른 방향으로 1.8초 동안 긴 광선을 쏩니다. 쏘는 동안 움직이거나 다른 스킬을 쓰지 못하고, 묶이거나 공포에 질리면 끊깁니다. 광선은 노린 적을 따라 천천히 돌며, 조이스틱을 밀면 그쪽으로 돕니다.', aim: 'dir', range: 480, size: 48, cd: 12, dmg: 31, hits: 9 },
      { id: 'sun', use: 'mass', icon: 'ult_helia', name: '인공 태양', desc: '고른 곳 하늘에 작은 태양이 떠 4초 동안 아래를 불태우고, 끝날 때 크게 터져 불태우는 피해의 세 배를 한꺼번에 줍니다.', aim: 'point', range: 520, size: 200, cd: 82, dmg: 45, hits: 8 },
    ],
  },
  selin: {
    key: 'selin', unitId: 'sel_hero', born: { style: 'tracer', speed: 0 }, name: '셀린', role: '공생 학자', cls: 'vanguard', color: '#c58cff',
    blurb: '몸에 깃든 군체와 함께 싸우는 생물학자. 싸울수록 변이해 강해집니다. 「재생 조직」: 1초마다 최대 체력의 0.6%를 회복합니다. 반경 280 안에서 병사가 쓰러지면 생체량 1, 영웅이 쓰러지면 4를 얻고, 10이 차면 8초 동안 「변이」가 켜져 몸이 커지고 공격력이 15% 늡니다.',
    melee: true, hp: 1235, hpUp: 128, atk: 77, atkUp: 7, armor: 35, armorUp: 4, speed: 125, range: 78, atkCd: 0.9, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'sporecloud', icon: 'sel_sporeCloud', name: '포자 구름', desc: '포자 꼬투리를 던집니다. 0.8초 뒤 떨어진 자리에 독성 포자가 4초 동안 퍼져, 안의 적은 거듭 피해를 입고 25% 느려집니다.', aim: 'point', range: 300, size: 110, cd: 9, dmg: 35, hits: 8 },
      { id: 'swarmlings', use: 'plant', icon: 'sel_swarm', name: '군체 소집', desc: '고른 자리의 땅속에서 새끼 군체충 셋이 솟아올라 둘레의 적에게 피해를 주고 8초 동안 함께 싸웁니다. 여섯 마리까지 부릴 수 있습니다.', aim: 'point', range: 260, size: 80, cd: 15, dmg: 55 },
      { id: 'frenzy', use: 'buff', icon: 'sel_frenzy', name: '광란', desc: '5초 동안 공격 속도가 35%, 이동 속도가 20% 빨라집니다. 「변이」나 「대변이」가 켜져 있으면 준 피해의 12%만큼 체력을 회복합니다(병사와 괴수에게서는 그 60%).', aim: 'self', range: 200, size: 60, cd: 13, dmg: 0 },
      { id: 'mutate', use: 'close', icon: 'ult_selin', name: '대변이', desc: '1초 동안 고치에 싸여 움직이지 못하는 대신 받는 피해가 70% 줄고, 큰 몸으로 깨어나며 둘레에 포자를 터뜨려 피해를 줍니다. 깨어난 뒤 12초 동안 최대 체력이 30%, 공격력이 25% 늡니다.', aim: 'self', range: 200, size: 200, cd: 86, dmg: 160 },
    ],
  },
  aurea: {
    key: 'aurea', unitId: 'aur_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '아우레아', role: '저울지기', cls: 'support', color: '#e8d9a8',
    blurb: '천칭으로 싸움의 무게를 다는 천인. 「천칭」: 반경 450 안의 우리 영웅이 받은 피해는 왼쪽 접시에, 적 영웅에게 준 피해는 오른쪽 접시에 쌓입니다. 병사와 괴수에게 준 피해는 10%만 쌓입니다. 쌓인 무게는 정산 스킬로 돌려줍니다.',
    melee: false, hp: 1180, hpUp: 122, atk: 73, atkUp: 6.6, armor: 28, armorUp: 3.4, speed: 118, range: 190, atkCd: 1.05, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'level', icon: 'au_level', name: '공평한 판', desc: '고른 자리의 적에게 피해를 주고 보호막을 모두 걷어 냅니다. 맞은 적은 4초 동안 받는 피해가 12% 늘어납니다.', aim: 'point', range: 340, size: 105, cd: 9, dmg: 95 },
      { id: 'shift', use: 'aid', icon: 'au_shift', name: '무게 옮기기', desc: '둘레 우리 영웅의 체력 비율을 고르게 맞추고, 저마다 최대 체력의 6%를 더 회복시킵니다. 체력이 많은 영웅이 적은 영웅에게 나눠 주지만, 25% 아래로는 내려가지 않습니다. 두 접시에 쌓인 무게도 서로 바뀝니다.', aim: 'self', range: 300, size: 300, cd: 17, dmg: 0 },
      { id: 'settle', use: 'buff', icon: 'au_settle', name: '정산', desc: '더 무거운 접시를 비웁니다. 왼쪽이면 둘레의 우리 영웅에게 5초 동안 보호막을 주고 쌓인 무게의 70%를 나눠 더합니다. 오른쪽이면 둘레에서 체력이 가장 많은 적 영웅에게 빛을 내리고 쌓인 무게의 35%를 피해에 더합니다. 빛을 맞을 적 영웅이 없으면 왼쪽을 비웁니다.', aim: 'self', range: 320, size: 320, cd: 14, dmg: 120 },
      { id: 'lastscale', use: 'mass', icon: 'ult_aurea', name: '최후의 저울', desc: '4초 동안 하늘에 큰 천칭이 펼쳐져 둘레의 우리 영웅이 받는 피해를 담습니다. 끝나는 순간 둘레의 적에게 빛을 내리고, 담은 피해의 1.2배를 적 영웅들에게 나눠 더합니다. 더하는 피해는 레벨에 따라 300에서 1110까지입니다. 그동안 걸을 수 있습니다.', aim: 'self', range: 340, size: 340, cd: 92, dmg: 180 },
    ],
  },
  borea: {
    key: 'borea', unitId: 'bor_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '보레아', role: '혹한의 사령관', cls: 'controller', color: '#bfe8ff',
    blurb: '얼음 행성의 겨울을 버텨 낸 지휘관. 눈보라로 싸움터를 가두고 발이 묶인 적을 얼립니다. 「냉기」: 평타와 스킬이 냉기를 쌓습니다. 한 겹마다 6%씩 느려지고, 다섯 겹이 되면 0.8초 동안 얼어붙습니다. 냉기는 3초 동안 새로 쌓이지 않으면 사라집니다.',
    melee: false, hp: 960, hpUp: 103, atk: 58, atkUp: 5.4, armor: 29, armorUp: 3.5, speed: 116, range: 185, atkCd: 1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'icefall', icon: 'bor_iceShard', name: '빙창 낙하', desc: '0.5초 뒤 고른 자리에 얼음 창이 떨어져 피해를 주고 1.5초 동안 40% 느리게 합니다. 냉기가 두 겹 쌓입니다.', aim: 'point', range: 360, size: 90, cd: 9, dmg: 87 },
      { id: 'blizzard', use: 'hold', icon: 'mech_borea', name: '눈보라', desc: '고른 자리에 5초 동안 눈보라가 몰아칩니다. 안의 적은 35% 느려지고 거듭 피해를 입으며 1초마다 냉기가 한 겹 쌓입니다. 눈보라가 끝날 때 안에 남아 있으면 1초 동안 얼어붙습니다.', aim: 'point', range: 320, size: 145, cd: 19.5, dmg: 15, hits: 10 },
      { id: 'rime', use: 'buff', icon: 'bor_rime', name: '서리 갑주', desc: '둘레의 우리 영웅이 5초 동안 서리 갑주를 두릅니다. 받는 피해가 18% 줄고, 갑주를 가까이에서 친 적에게는 냉기가 한 겹 쌓입니다.', aim: 'self', range: 280, size: 280, cd: 20, dmg: 0 },
      { id: 'iceage', use: 'mass', icon: 'ult_borea', name: '빙하기', desc: '고른 곳에 5초 동안 혹한이 몰아칩니다. 안의 적은 이동 속도가 절반으로 줄고 거듭 피해를 입으며 1초마다 냉기가 한 겹 쌓입니다. 끝날 때 아직 안에 있는 적은 1.8초 동안 얼어붙습니다.', aim: 'point', range: 480, size: 230, cd: 100, dmg: 26, hits: 10 },
    ],
  },
  igna: {
    key: 'igna', unitId: 'ign_hero', born: { style: 'tracer', speed: 0 }, name: '이그나', role: '유랑단의 대장장이', cls: 'vanguard', color: '#ff8a3c',
    blurb: '큰 망치와 용광로로 싸우는 대장장이. 「달군 쇠」: 평타와 스킬이 화상을 쌓습니다. 화상은 다섯 겹까지 쌓이고 겹마다 3초 동안 적을 태웁니다. 다섯 겹인 적을 망치로 치면 화상이 터져 반경 90 안의 적이 공격력의 90%만큼 피해를 입습니다.',
    melee: true, hp: 1530, hpUp: 164, atk: 99, atkUp: 8.3, armor: 37, armorUp: 4.3, speed: 123, range: 82, atkCd: 1.05, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'bellows', use: 'close', icon: 'ign_breath', name: '불길 뿜기', desc: '앞으로 1초 동안 불길을 뿜어 거듭 피해를 주고 화상을 세 겹 쌓습니다. 뿜는 동안 걸을 수 있습니다.', aim: 'dir', range: 210, size: 60, cone: true, cd: 9, dmg: 44, hits: 5 },
      { id: 'oil', use: 'hold', icon: 'ign_oil', name: '기름 웅덩이', desc: '고른 자리에 6초 동안 기름을 쏟아 적을 35% 느리게 합니다. 안의 적에게 화상이 있으면 기름이 한 번 타올라, 안의 모든 적에게 피해를 주고 화상을 두 겹 쌓은 뒤 사라집니다.', aim: 'point', range: 280, size: 115, cd: 14, dmg: 130 },
      { id: 'smelter', use: 'plant', icon: 'mech_igna', name: '이동 용광로', desc: '고른 자리에 8초 동안 용광로를 세웁니다. 곁의 우리 영웅은 공격력이 15% 늘고, 곁의 적은 1초마다 화상이 한 겹 쌓입니다. 끝날 때 터져 둘레에 피해를 줍니다. 하나만 세울 수 있습니다.', aim: 'point', range: 220, size: 140, cd: 17, dmg: 110 },
      { id: 'firestorm', use: 'mass', icon: 'ult_igna', name: '불기둥', desc: '고른 자리에서 불 회오리가 솟아 6초 동안 가장 가까운 적 영웅을 쫓아갑니다. 걷는 영웅보다 느립니다. 닿은 적은 거듭 피해를 입고 0.5초마다 화상이 한 겹 쌓입니다. 지나간 자리는 3초 동안 불타며, 밟은 적에게 1초마다 화상을 한 겹 쌓습니다.', aim: 'point', range: 360, size: 105, cd: 84, dmg: 34, hits: 24 },
    ],
  },
  logan: {
    key: 'logan', unitId: 'lgn_hero', born: { style: 'tracer', speed: 0 }, name: '로건', role: '수호 결전 사령관', cls: 'bulwark', color: '#8ea8ff',
    blurb: '큰 방패를 들고 맨 앞을 지키는 노장. 「철벽 진형」: 평타를 맞힐 때마다 4초 동안 진형이 한 겹씩 세 겹까지 쌓입니다. 한 겹마다 자신과 반경 200 안의 우리 영웅이 받는 피해가 5% 줄어듭니다. 움직이며 싸워도 풀리지 않습니다.',
    melee: true, hp: 1800, hpUp: 192, atk: 95, atkUp: 8.4, armor: 43, armorUp: 4.7, speed: 117, range: 80, atkCd: 1.04, lifesteal: 0, splash: 0, body: 13,
    skills: [
      { id: 'ironrain', icon: 'lgn_ironBarrage', name: '철갑탄 포격', desc: '어깨 대포로 고른 자리에 무거운 철갑탄 세 발을 차례로 떨어뜨립니다.', aim: 'point', range: 320, size: 85, cd: 8, dmg: 79, hits: 3 },
      { id: 'guardwall', use: 'buff', icon: 'lgn_guardWall', name: '수호 방벽 전개', desc: '제자리에 5초 동안 둥근 방벽을 세웁니다. 방벽은 적 영웅과 병사가 밖에서 쏜 평타를 막고, 안에 있는 우리 영웅은 받는 피해가 15% 줄어듭니다.', aim: 'self', range: 150, size: 150, cd: 14, dmg: 0 },
      { id: 'citadel', icon: 'mech_logan', name: '성채 주포', desc: '바위성채에 좌표를 보냅니다. 1.2초 뒤 고른 자리에 초대형 포탄 한 발이 떨어져 넓게 터집니다.', aim: 'point', range: 620, size: 125, cd: 13, dmg: 215 },
      { id: 'laststand', use: 'mass', icon: 'ult_logan', name: '바위성채 최후 방어', desc: '둘레에 5초 동안 성벽을 세웁니다. 안에 있던 적은 피해를 입고 밖으로 밀려납니다. 성벽은 적 영웅과 병사가 밖에서 쏜 평타를 막고, 안에 있는 우리 영웅은 받는 피해가 35% 줄어듭니다.', aim: 'self', range: 220, size: 220, cd: 82, dmg: 120 },
    ],
  },
  morgan: {
    key: 'morgan', unitId: 'mrg_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '모르간', role: '야전 공병 사령관', cls: 'controller', color: '#7ee08a',
    blurb: '포탑과 지뢰로 싸움터에 진지를 짓는 공병 지휘관. 「야전 축성」: 반경 350 안의 우리 포탑과 본진이 3초 동안 공격받지 않으면 천천히 고쳐집니다. 직접 세운 자동 포탑은 받는 피해가 25% 줄어듭니다.',
    melee: false, hp: 1205, hpUp: 126, atk: 69, atkUp: 6.1, armor: 33, armorUp: 3.9, speed: 120, range: 185, atkCd: 1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'minefield', use: 'hold', icon: 'mrg_minefield', name: '지뢰밭', desc: '고른 자리에 14초 동안 지뢰 여섯 개를 깝니다. 적에게는 가까이에서만 보입니다. 밟은 적은 피해를 입고 1.5초 동안 40% 느려집니다. 지뢰는 한 번 터지면 사라집니다.', aim: 'point', range: 300, size: 110, cd: 12, dmg: 88, hits: 6 },
      { id: 'sentry', use: 'plant', icon: 'mrg_dropTurrets', name: '자동 포탑', desc: '고른 자리에 18초 동안 가까운 적을 쏘는 자동 포탑을 세웁니다. 두 개까지 세울 수 있고, 하나를 더 세우면 먼저 세운 것이 사라집니다. 영웅에게는 피해가 줄어듭니다.', aim: 'point', range: 260, size: 60, cd: 11, dmg: 39 },
      { id: 'overclock', use: 'buff', icon: 'mrg_overclock', name: '진지 과부하', desc: '5초 동안 직접 세운 자동 포탑이 60% 빨리 쏩니다. 둘레에 있던 우리 영웅도 공격 속도가 20% 빨라집니다.', aim: 'self', range: 300, size: 300, cd: 16, dmg: 0 },
      { id: 'fortress', use: 'mass', icon: 'ult_morgan', name: '요새화', desc: '고른 자리에 10초 동안 자동 포탑 세 개와 낮은 방벽, 지뢰 여섯 개가 한꺼번에 내려옵니다. 방벽을 넘는 적은 40% 느려집니다. 이 포탑은 두 개까지인 자동 포탑과 따로 셉니다.', aim: 'point', range: 360, size: 170, cd: 90, dmg: 80, hits: 6 },
    ],
  },
  veil: {
    key: 'veil', unitId: 'vel_hero', born: { style: 'tracer', speed: 900, trail: 16 }, name: '베일', role: '위상 도약 사령관', cls: 'hunter', color: '#7ff0ff',
    blurb: '공간을 접어 다니는 전 항로 측량사. 「위상 회피」: 7초마다 적 영웅의 다음 평타 한 번이 몸을 지나쳐 빗나갑니다.',
    melee: false, hp: 985, hpUp: 108, atk: 79, atkUp: 7.8, armor: 28, armorUp: 3, speed: 126, range: 165, atkCd: 0.93, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'foldspace', icon: 'vel_fold', name: '공간 접기', desc: '0.6초 뒤 고른 자리의 공간을 접었다 펴서 피해를 주고, 맞은 적을 가운데로 조금 끌어당깁니다.', aim: 'point', range: 320, size: 95, cd: 8, dmg: 156 },
      { id: 'cutrift', use: 'line', icon: 'vel_rift', name: '균열 절단', desc: '고른 방향으로 공간을 길게 찢습니다. 2.5초 동안 균열 위의 적이 0.5초마다 피해를 입습니다.', aim: 'dir', range: 420, size: 45, cd: 12, dmg: 53, hits: 5 },
      { id: 'phasegate', use: 'dash', icon: 'mech_veil', name: '위상 관문', desc: '고른 자리로 건너가고 떠난 자리에 5초 동안 관문을 남깁니다. 그 안에 다시 쓰면 관문으로 돌아오고 관문은 닫힙니다.', aim: 'point', range: 300, size: 60, cd: 15, dmg: 0 },
      { id: 'bigfold', use: 'mass', icon: 'ult_veil', name: '큰 접기', desc: '고른 자리의 공간을 5초 동안 접어 둡니다. 안에 있거나 들어온 적은 피해를 입고 바깥으로 200만큼 튕겨 나가 0.8초 동안 묶입니다. 같은 적은 2.5초에 한 번만 튕겨 냅니다. 괴수와 건물은 피해만 입습니다.', aim: 'point', range: 420, size: 200, cd: 88, dmg: 160, hits: 2 },
    ],
  },
  marta: {
    key: 'marta', unitId: 'amta_hero', born: { style: 'tracer', speed: 0 }, name: '마르타', role: '격벽지기', cls: 'bulwark', color: '#f0964a',
    blurb: '뜯겨 나온 이주선 문짝을 방패로 드는 쉰여덟 살의 정비장. 「내 뒤로」: 마르타의 등 뒤 200 안에 있는 다른 우리 영웅은 받는 피해가 12% 줄어듭니다.',
    melee: true, hp: 1695, hpUp: 177, atk: 97, atkUp: 9, armor: 43, armorUp: 4.8, speed: 121, range: 78, atkCd: 1.05, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'doorbash', use: 'hold', icon: 'mta_bash', name: '문짝 후려치기', desc: '문짝을 앞으로 후려쳐 피해를 주고, 맞은 적을 85만큼 밀쳐 내며 0.6초 동안 묶습니다.', aim: 'dir', range: 150, size: 50, cone: true, cd: 8, dmg: 155 },
      { id: 'closeup', use: 'buff', icon: 'mta_close', name: '붙어 서!', desc: '반경 240 안의 우리 영웅에게 4초 동안 보호막을 씌웁니다. 마르타의 반경 90 안에 있는 적은 1초 동안 도발되어 스킬을 쓰지 못하고 마르타만 공격합니다.', aim: 'self', range: 240, size: 240, cd: 13, dmg: 0 },
      { id: 'bulkhead', use: 'plant', icon: 'mech_marta', name: '격벽 내리기', desc: '고른 방향에 문짝을 박고 양옆으로 철벽을 펼쳐 6초 동안 버팁니다. 철벽은 적 영웅과 병사가 앞에서 쏜 평타를 막고, 닿은 적을 40% 느리게 합니다. 끝날 때 앞쪽 170 안의 적에게 피해를 주고 밀쳐 냅니다.', aim: 'dir', range: 170, size: 130, cd: 16, dmg: 175 },
      { id: 'eleventh', use: 'mass', icon: 'ult_marta', name: '열하루째', desc: '5초 동안 마르타의 반경 280 안에 있는 우리 영웅은 아무리 맞아도 체력이 1 아래로 내려가지 않습니다. 끝날 때 같은 범위로 충격파가 퍼져 적에게 피해를 주고 밀쳐 냅니다.', aim: 'self', range: 280, size: 280, cd: 90, dmg: 230 },
    ],
  },
  volkova: {
    key: 'volkova', unitId: 'vlk_hero', born: { style: 'tracer', speed: 900, trail: 16 }, name: '볼코바', role: '군집 의식 연구자', cls: 'marksman', color: '#5fe3ff',
    blurb: '작업 드론 떼와 신경이 이어진 연구원. 싸움터에 선 몸은 드론을 움직이는 중계기입니다. 「흩어진 몸」: 평타를 쏠 때마다 드론 두 기가 같은 적을 함께 쏘아 저마다 평타의 20%만큼 피해를 줍니다.',
    melee: false, hp: 1100, hpUp: 113, atk: 76, atkUp: 7.4, armor: 30, armorUp: 3.3, speed: 118, range: 205, atkCd: 0.95, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'overloadwave', icon: 'vk_overload', name: '과부하 파동', desc: '고른 자리에 드론의 전류를 한꺼번에 쏟아 피해를 주고, 맞은 적을 1.5초 동안 35% 느리게 합니다.', aim: 'point', range: 320, size: 95, cd: 9, dmg: 115 },
      { id: 'analyze', use: 'hold', icon: 'vk_analyze', name: '표적 분석', desc: '고른 자리의 반경 90 안에서 가장 가까운 적에게 피해를 주고 5초 동안 분석합니다. 영웅이 있으면 영웅부터 고릅니다. 분석한 적은 받는 피해가 15% 늘고, 숨거나 멀어져도 우리 편에게 보입니다.', aim: 'point', range: 360, size: 90, cd: 13, dmg: 40 },
      { id: 'gather', use: 'plant', icon: 'mech_volkova', name: '집결', desc: '드론이 모두 고른 자리에 모여 8초 동안 반경 210 안의 적을 쏘는 구조체가 됩니다. 볼코바가 방금 친 적을 먼저 노리고, 없으면 가장 가까운 적을 쏩니다. 그동안 「흩어진 몸」은 쉽니다.', aim: 'point', range: 300, size: 210, cd: 18, dmg: 32, hits: 12 },
      { id: 'swarmstorm', use: 'mass', icon: 'ult_volkova', name: '군집 폭풍', desc: '6초 동안 드론이 크게 불어나 볼코바의 반경 320 안의 모든 적을 저마다 쫓아가며 0.5초마다 쏩니다.', aim: 'self', range: 320, size: 320, cd: 88, dmg: 30, hits: 12 },
    ],
  },
  arche: {
    key: 'arche', unitId: 'arc_hero', born: { style: 'tracer', speed: 0 }, name: '아르케', role: '군체 모체', cls: 'vanguard', color: '#b8e05a',
    blurb: '군체의 어미 개체와 신경을 이은 지휘관. 둥지를 심어 자리를 넓힙니다. 「점막」: 둥지 둘레의 점막 위에서 아르케와 우리 영웅은 이동 속도가 12% 빨라지고, 아르케는 1초마다 최대 체력의 1.2%를 회복합니다.',
    melee: true, hp: 1340, hpUp: 137, atk: 79, atkUp: 7, armor: 36, armorUp: 4.2, speed: 122, range: 80, atkCd: 1, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'acidrain', icon: 'arc_acidRain', name: '산성 비', desc: '고른 자리에 산성 비를 다섯 번 뿌려 피해를 주고, 맞은 적의 방어력을 3초 동안 30% 깎습니다.', aim: 'point', range: 300, size: 105, cd: 9, dmg: 43, hits: 5 },
      { id: 'broodnest', use: 'plant', icon: 'mech_arche', name: '산란 둥지', desc: '고른 자리에 16초 동안 살아 있는 둥지를 심고 둘레를 점막으로 덮습니다. 둥지는 심자마자 새끼를 한 마리 낳고, 그 뒤로 4초마다 한 마리씩 더 낳습니다. 두 개까지 심을 수 있고, 하나를 더 심으면 먼저 심은 것이 시듭니다. 적이 둥지를 때려 부술 수 있습니다.', aim: 'point', range: 260, size: 130, cd: 13, dmg: 26 },
      { id: 'hivemind', use: 'buff', icon: 'arc_hiveMind', name: '군체 의식', desc: '5초 동안 아르케와 아르케가 낳은 새끼, 모체의 공격 속도가 30% 빨라지고 받는 피해가 15% 줄어듭니다. 멀리 있는 새끼도 함께 강해집니다.', aim: 'self', range: 300, size: 300, cd: 16, dmg: 0 },
      { id: 'matriarch', use: 'mass', icon: 'ult_arche', name: '모체 강림', desc: '고른 자리에 거대한 둥지가 솟아 둘레의 적에게 피해를 주고 넓은 점막을 깝니다. 둥지에서 커다란 모체가 나와 12초 동안 함께 싸우며 두 낫으로 앞쪽의 적을 한꺼번에 찍습니다.', aim: 'point', range: 340, size: 210, cd: 92, dmg: 140 },
    ],
  },
  echo: {
    key: 'echo', unitId: 'aech_hero', born: { style: 'tracer', speed: 760, trail: 18 }, name: '에코', role: '망령 소환사', cls: 'controller', color: '#9fe0d0',
    blurb: '전장에 남은 마지막 메아리를 듣는 소환사. 「넋 거두기」: 반경 300 안에서 적이 쓰러지면 넋이 남아 에코에게 옵니다. 병사와 괴수는 하나, 영웅은 셋이며 열 개까지 모읍니다. 넋 하나마다 스킬 피해가 3% 늘어납니다. 쓰러지면 모은 넋을 모두 잃습니다.',
    melee: false, hp: 1200, hpUp: 127, atk: 63, atkUp: 5.7, armor: 28, armorUp: 3.5, speed: 118, range: 180, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'wail', use: 'hold', icon: 'ech_wail', name: '통곡', desc: '고른 자리에 4초 동안 넋의 통곡이 울립니다. 안의 적은 40% 느려지고 0.5초마다 피해를 입습니다.', aim: 'point', range: 320, size: 110, cd: 10, dmg: 24, hits: 8 },
      { id: 'soulcall', icon: 'ech_call', name: '넋 부르기', desc: '떠도는 넋 셋을 고른 방향으로 나란히 날려 보냅니다. 넋은 지나가는 적을 모두 뚫고 갑니다. 한 적은 두 번까지 맞습니다.', aim: 'dir', range: 400, size: 80, cd: 8, dmg: 73, hits: 2 },
      { id: 'raisedead', use: 'call', icon: 'mech_echo', name: '망령 일으키기', desc: '모은 넋을 셋까지 써서 넋 하나마다 망령을 하나씩 일으킵니다. 망령은 10초 동안 가까운 적을 공격합니다. 모은 넋이 없어도 하나는 일어납니다.', aim: 'self', range: 280, size: 280, cd: 18, dmg: 26 },
      { id: 'procession', use: 'mass', icon: 'ult_echo', name: '망자의 행렬', desc: '이번 판에 쓰러진 적의 넋 열둘이 등 뒤에서 일어나 고른 방향으로 3초 동안 줄지어 나아갑니다. 스친 적은 여섯 번까지 거듭 피해를 입고 30% 느려집니다.', aim: 'dir', range: 700, size: 150, cd: 88, dmg: 56, hits: 6 },
    ],
  },
  evan: {
    key: 'evan', unitId: 'aev_hero', born: { style: 'tracer', speed: 980, trail: 14 }, name: '에반', role: '잠식된 소대장', cls: 'hunter', color: '#e0a040',
    blurb: '포자 폭풍에서 홀로 살아 돌아온 정찰 소대장. 「잠식」: 평타와 스킬이 적에게 잠식을 한 겹씩 쌓습니다. 열 겹까지 쌓이고, 열 겹인 적은 받는 피해가 12% 늘어납니다. 에반에게 6초 동안 다시 맞지 않으면 모두 사라집니다. 건물에는 쌓이지 않습니다.',
    melee: false, hp: 1450, hpUp: 153, atk: 96, atkUp: 8.6, armor: 30, armorUp: 3.3, speed: 123, range: 165, atkCd: 0.8, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'sporenade', icon: 'ev_sporeGrenade', name: '포자 수류탄', desc: '고른 자리에 포자 수류탄을 던집니다. 터지며 피해를 주고 잠식을 두 겹 쌓습니다. 포자가 4초 동안 남아 안의 적을 30% 느리게 하고 1초마다 잠식을 한 겹 쌓습니다.', aim: 'point', range: 300, size: 100, cd: 11, dmg: 95 },
      { id: 'coverfire', icon: 'ev_coverFire', name: '엄호 사격', desc: '앞쪽 부채꼴로 1.2초 동안 여섯 발을 이어 쏩니다. 한 발은 적 하나를 맞히고 영웅을 먼저 노리며, 맞은 적에게 잠식을 한 겹 쌓습니다. 쏘는 동안 걸을 수 있습니다.', aim: 'dir', range: 270, size: 24, cone: true, cd: 9, dmg: 40, hits: 6 },
      { id: 'crystalchain', use: 'kill', icon: 'mech_evan', name: '결정화 연쇄', desc: '반경 420 안에 있는 적의 잠식을 모두 결정으로 터뜨립니다. 한 겹마다 피해를 주고, 겹의 절반이 반경 120 안의 다른 적에게 번집니다.', aim: 'self', range: 420, size: 420, cd: 13, dmg: 25, hits: 10 },
      { id: 'sporestorm', use: 'mass', icon: 'ult_evan', name: '포자 폭풍의 기억', desc: '6초 동안 둘레에 그날의 포자 폭풍이 붑니다. 안의 적은 거듭 피해를 입고 0.5초마다 잠식이 한 겹 쌓입니다. 잠식된 적이 폭풍 안에서 쓰러지면 그 겹이 반경 140 안의 적에게 모두 옮겨 갑니다.', aim: 'self', range: 260, size: 260, cd: 86, dmg: 30, hits: 12 },
    ],
  },
  grit: {
    key: 'grit', unitId: 'agrt_hero', born: { style: 'tracer', speed: 0 }, name: '그리트', role: '고철 재조립 사령관', cls: 'bulwark', color: '#ffb347',
    blurb: '개척지 폐기장에서 자란 정비공 출신 지휘관. 「고철 줍기」: 둘레에서 쓰러진 병사와 무너진 건물, 두들겨 맞은 제 갑옷에서 고철이 떨어집니다. 하나를 주울 때마다 최대 체력의 1.5%를 회복하고 방어력이 8초 동안 3 오릅니다. 다섯 겹까지 쌓입니다.',
    melee: true, hp: 1820, hpUp: 190, atk: 97, atkUp: 8.5, armor: 42, armorUp: 4.2, speed: 115, range: 78, atkCd: 1.15, lifesteal: 0, splash: 0, body: 13,
    skills: [
      { id: 'junkfall', icon: 'grt_junkBarrage', name: '고철 포격', desc: '고철 덩어리 다섯 개를 고른 자리에 차례로 쏟아붓습니다. 떨어진 자리마다 주울 고철이 하나씩 남습니다.', aim: 'point', range: 320, size: 110, cd: 10, dmg: 48, hits: 5 },
      { id: 'scrapspin', use: 'close', icon: 'grt_scrapStorm', name: '고철 폭풍', desc: '큰 렌치를 두 바퀴 휘둘러 고철 회오리를 일으키고 둘레의 적을 두 번 칩니다. 첫 바퀴에 맞은 적은 그리트 쪽으로 80만큼 끌려옵니다. 맞을 때마다 1.5초 동안 30% 느려집니다. 괴수와 건물은 끌려오지 않습니다.', aim: 'self', range: 160, size: 160, cd: 12, dmg: 82, hits: 2 },
      { id: 'reassemble', use: 'buff', icon: 'mech_grit', name: '재조립', desc: '반경 260 안의 고철을 모두 끌어모아 줍고 몸에 덧댑니다. 5초 동안 보호막이 생기고, 모은 고철 하나마다 보호막이 15% 두꺼워집니다. 보호막이 끝나거나 깨지면 덧댄 판이 터져 둘레의 적이 피해를 입습니다.', aim: 'self', range: 260, size: 130, cd: 15, dmg: 92 },
      { id: 'scraptitan', use: 'mass', icon: 'ult_grit', name: '고철 거인', desc: '고른 자리에 굴착기를 이어 붙인 고철 거인을 세웁니다. 거인은 일어서며 둘레의 적에게 피해를 주고 1초 동안 묶습니다. 그 뒤 12초 동안 가까운 적을 내리찍어 둘레의 적에게까지 피해를 줍니다.', aim: 'point', range: 300, size: 130, cd: 92, dmg: 145 },
    ],
  },
  linnea: {
    key: 'linnea', unitId: 'alin_hero', born: { style: 'tracer', speed: 780, trail: 14 }, name: '린네아', role: '얼음 성소의 수호자', cls: 'support', color: '#8ff0dc',
    blurb: '빙하 깊은 곳의 성소를 지켜 온 서리족 수호자. 「서리 숨결」: 린네아와 반경 260 안의 우리 영웅은 1초마다 최대 체력의 0.3%를 회복하고 받는 피해가 6% 줄어듭니다.',
    melee: false, hp: 1075, hpUp: 116, atk: 69, atkUp: 6.2, armor: 28, armorUp: 3.3, speed: 118, range: 185, atkCd: 1, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'thawbreath', use: 'aid', icon: 'lin_thaw', name: '해빙의 숨결', desc: '고른 자리에 따뜻한 숨결을 불어 넣습니다. 안의 우리 영웅은 최대 체력의 8%를 회복하고 느려짐이 풀립니다. 안의 적은 피해를 입습니다.', aim: 'point', range: 300, size: 120, cd: 14, dmg: 75 },
      { id: 'glacierjail', use: 'hold', icon: 'lin_glacier', name: '빙하 감옥', desc: '고른 자리에서 빙하가 솟구쳐 피해를 줍니다. 맞은 적은 1초 동안 얼어붙고, 풀린 뒤 2초 동안 35% 느려집니다.', aim: 'point', range: 330, size: 95, cd: 15, dmg: 98 },
      { id: 'icesanctum', use: 'plant', icon: 'mech_linnea', name: '얼음 성소', desc: '고른 자리에 6초 동안 얼음 성소를 세웁니다. 안의 우리 영웅은 받는 피해가 15% 줄고 1초마다 최대 체력의 1.5%를 회복합니다. 안의 적은 20% 느려지고, 성소가 닫힐 때 안에 남은 적은 1초 동안 얼어붙습니다.', aim: 'point', range: 280, size: 150, cd: 24.5, dmg: 0 },
      { id: 'icecitadel', use: 'mass', icon: 'ult_linnea', name: '얼음 성채', desc: '고른 자리에 얼음 성벽을 둥글게 세워 6초 동안 버팁니다. 솟을 때 안에 있던 적은 피해를 입고 밖으로 밀려나며, 안의 우리 영웅은 최대 체력의 15%를 회복합니다. 성벽은 적 영웅과 병사가 밖에서 쏜 평타를 막습니다. 적 영웅과 병사는 걸어서도 이동 스킬로도 들어올 수 없고, 우리 편은 자유롭게 드나듭니다.', aim: 'point', range: 320, size: 200, cd: 108, dmg: 150 },
    ],
  },
  maren: {
    key: 'maren', unitId: 'amar_hero', born: { style: 'tracer', speed: 860, trail: 16 }, name: '마렌', role: '빙해의 물길잡이', cls: 'hunter', color: '#38c8ff',
    blurb: '얼음 밑 바다를 헤엄쳐 다니던 잠수 정찰대장. 「물장구 박자」: 스킬을 쓰면 3초 동안 이동 속도가 20% 빨라지고, 다음 평타 한 번이 물살을 일으켜 피해를 35% 더 주며 적을 40만큼 밀어냅니다.',
    melee: false, hp: 1380, hpUp: 147, atk: 100, atkUp: 9.6, armor: 33, armorUp: 3.5, speed: 127, range: 175, atkCd: 0.85, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'waterjet', icon: 'mar_jet', name: '물대포', desc: '제자리에 서서 고른 방향으로 1초 동안 센 물줄기를 뿜습니다. 물줄기에 닿은 적은 거듭 피해를 입고 조금씩 뒤로 밀려납니다. 묶이거나 다른 스킬을 쓰면 물줄기가 끊깁니다.', aim: 'dir', range: 300, size: 60, cd: 9, dmg: 41, hits: 5 },
      { id: 'bigwave', use: 'dash', icon: 'mar_wave', name: '큰 물결', desc: '물결을 타고 고른 방향으로 260만큼 나아갑니다. 물결에 닿은 적은 피해를 입고 물결이 멎을 때까지 함께 쓸려 갑니다. 바위에 닿으면 물결도 멎습니다.', aim: 'dir', range: 260, size: 80, cd: 12, dmg: 110 },
      { id: 'sprayspring', use: 'plant', icon: 'mech_maren', name: '물보라 샘', desc: '고른 자리에 6초 동안 샘이 솟습니다. 안의 우리 영웅은 이동 속도와 공격 속도가 20% 빨라집니다. 샘이 솟는 순간부터 2초마다 세 번 물기둥이 솟아 안의 적에게 피해를 주고 바깥으로 밀쳐 냅니다.', aim: 'point', range: 280, size: 130, cd: 15, dmg: 62, hits: 3 },
      { id: 'torrent', use: 'mass', icon: 'ult_maren', name: '격류', desc: '고른 자리에 4초 동안 큰 소용돌이가 돕니다. 안의 적은 40% 느려지고 가운데로 끌려가며 거듭 피해를 입습니다. 끝날 때 물기둥이 솟아 한가운데 반경 90 안의 적에게 큰 피해를 더 주고 바깥으로 튕겨 냅니다.', aim: 'point', range: 340, size: 200, cd: 88, dmg: 32, hits: 8 },
    ],
  },
  magna: {
    key: 'magna', unitId: 'amag_hero', born: { style: 'tracer', speed: 0 }, name: '마그나', role: '거대 자석의 고물상', cls: 'controller', color: '#ffcf5a',
    blurb: '커다란 말굽자석을 끌고 다니는 유랑단 고물상들의 우두머리. 「고물상 장부」: 반경 300 안에서 적이 쓰러지면 쇳조각이 마그나 둘레에 붙어 돕니다. 병사와 괴수는 하나, 영웅은 셋이며 여섯 개까지 모입니다. 쇳조각 하나마다 받는 피해가 2% 줄어듭니다. 쓰러지면 모두 잃습니다.',
    melee: true, hp: 1345, hpUp: 132, atk: 79, atkUp: 6.9, armor: 33, armorUp: 3.7, speed: 118, range: 110, atkCd: 1.05, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'magnetfield', use: 'hold', icon: 'mag_field', name: '자기장 덫', desc: '고른 자리에 4초 동안 자기장을 깝니다. 안의 적은 45% 느려지고 0.5초마다 피해를 입습니다. 처음 닿은 영웅과 병사는 0.6초 동안 묶입니다.', aim: 'point', range: 300, size: 110, cd: 13, dmg: 18, hits: 8 },
      { id: 'scrapdrop', icon: 'mag_drop', name: '고철 낙하', desc: '고철 덩어리 네 개를 고른 자리에 차례로 떨어뜨립니다. 마그나의 자기장 안에 떨어진 덩이는 피해를 30% 더 줍니다.', aim: 'point', range: 320, size: 105, cd: 9, dmg: 44, hits: 4 },
      { id: 'greatmagnet', use: 'hold', icon: 'mech_magna', name: '거대 자석', desc: '자석의 힘을 앞으로 뻗어 부채꼴 안의 적을 마그나 쪽으로 끌어당깁니다. 끌려온 적은 피해를 입고 0.5초 동안 묶입니다. 괴수와 건물은 끌려오지 않고 피해만 입습니다.', aim: 'dir', range: 280, size: 30, cone: true, cd: 16, dmg: 80 },
      { id: 'polarity', use: 'mass', icon: 'ult_magna', name: '역극성', desc: '고른 자리에 거대한 자석이 내려와 둘레의 적을 한가운데로 끌어모으고 1.5초 동안 묶습니다. 그 뒤 극이 뒤집혀 둘레의 적에게 큰 피해를 주고 바깥으로 튕겨 냅니다. 괴수와 건물은 피해만 입습니다.', aim: 'point', range: 340, size: 220, cd: 104, dmg: 190 },
    ],
  },
  aster: {
    key: 'aster', unitId: 'aast_hero', born: { style: 'tracer', speed: 1200, trail: 22 }, name: '아스테르', role: '궤도 함장', cls: 'marksman', color: '#ff7b54',
    blurb: '궤도에 떠 있는 낡은 함선 「트와일라잇」의 함장. 이번만은 배에서 내려와 땅을 밟았습니다. 「궤도 관측」: 평타를 네 번 맞힐 때마다 0.3초 뒤 마지막으로 맞은 적이 있던 자리에 함선의 작은 포탄이 떨어져, 반경 70 안의 적에게 공격력의 60%만큼 피해를 더 줍니다.',
    melee: false, hp: 1130, hpUp: 121, atk: 80, atkUp: 7.8, armor: 30, armorUp: 3.3, speed: 118, range: 200, atkCd: 0.97, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'shipsalvo', icon: 'ast_salvo', name: '함포 일제사', desc: '고른 자리를 함선에 알립니다. 0.8초 뒤부터 0.18초마다 포탄이 하나씩, 모두 다섯 발 떨어집니다. 포탄 하나는 반경 72 안의 적에게 피해를 주며, 한가운데에 있으면 다섯 발을 모두 맞습니다.', aim: 'point', range: 360, size: 115, cd: 9, dmg: 48, hits: 5 },
      { id: 'shockshell', use: 'hold', icon: 'ast_concussion', name: '충격 포탄', desc: '고른 자리에 표적이 뜨고, 1초 뒤 묵직한 포탄 한 발이 떨어집니다. 맞은 적은 바깥으로 90만큼 밀려나고 0.8초 동안 묶입니다.', aim: 'point', range: 340, size: 120, cd: 13, dmg: 125 },
      { id: 'shipsupply', use: 'aid', icon: 'mech_aster', name: '함선 보급', desc: '고른 자리에 함선이 수리 드론 셋을 내려보냅니다. 드론이 맴도는 5초 동안 안의 우리 영웅은 1초마다 최대 체력의 3%를 회복하고 받는 피해가 15% 줄어듭니다.', aim: 'point', range: 300, size: 130, cd: 17, dmg: 0 },
      { id: 'twilightguns', use: 'mass', icon: 'ult_aster', name: '트와일라잇 포격', desc: '하늘에 트와일라잇이 나타납니다. 1.7초 뒤부터 6초 동안 고른 자리에 포탄 스물네 발을 퍼붓고, 두 발에 한 발은 안에 있는 적을 노립니다. 한 적은 여덟 번까지 맞습니다. 마지막에 주포가 자리 전체에 떨어져 레벨 1 기준 260의 피해를 더 주고, 적을 바깥으로 밀쳐 1초 동안 묶습니다. 아스테르가 쓰러지면 포격이 멎습니다.', aim: 'point', range: 420, size: 210, cd: 96, dmg: 42, hits: 8 },
    ],
  },
  rien: {
    key: 'rien', unitId: 'arie_hero', born: { style: 'tracer', speed: 900, trail: 18 }, name: '리엔', role: '잔향 공명 사령관', cls: 'hunter', color: '#b9a6ff',
    blurb: '무너진 옛 개척지의 신호를 쫓다 몸의 절반이 메아리가 된 공명 연구자. 「메아리」: 평타가 적에게 메아리를 한 겹씩 세 겹까지 남기고, 장막과 분신도 메아리를 쌓습니다. 세 겹이 쌓인 적을 평타로 때리면 0.35초 뒤 같은 타격이 한 번 더 울려 피해를 45% 더 줍니다. 5초 동안 새로 쌓이지 않으면 메아리가 사라집니다.',
    melee: false, hp: 1265, hpUp: 134, atk: 80, atkUp: 7.6, armor: 32, armorUp: 3.5, speed: 126, range: 160, atkCd: 0.85, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'echoburst', icon: 'rie_burst', name: '잔향 폭발', desc: '0.4초 뒤 고른 자리를 울려 안의 적에게 피해를 줍니다. 메아리가 쌓인 적은 한 겹마다 피해를 25% 더 입고, 그 메아리는 모두 사라집니다.', aim: 'point', range: 320, size: 105, cd: 9, dmg: 119 },
      { id: 'echoshroud', use: 'hold', icon: 'rie_hush', name: '메아리 장막', desc: '0.5초 뒤 고른 자리에 4초 동안 울림을 깝니다. 안의 적은 35% 느려지고 0.5초마다 피해를 입으며, 1초마다 메아리가 한 겹 쌓입니다.', aim: 'point', range: 300, size: 120, cd: 12, dmg: 19, hits: 8 },
      { id: 'echodouble', use: 'call', icon: 'mech_rien', name: '잔향 분신', desc: '서 있는 자리에 반투명한 분신을 8초 동안 남깁니다. 리엔이 평타로 맞힌 적이 분신의 반경 280 안에 있으면 분신이 0.3초 뒤 따라 때려 그 평타 피해의 40%를 주고 메아리를 한 겹 쌓습니다. 분신이 서 있는 동안 다시 쓰면 한 번 자리를 바꿉니다. 묶여 있거나 분신이 700보다 멀면 바꿀 수 없습니다.', aim: 'self', range: 280, size: 280, cd: 15, dmg: 0 },
      { id: 'thousandechoes', use: 'mass', icon: 'ult_rien', name: '천의 잔상', desc: '0.6초 뒤 분신 다섯이 둘레에서 일어나 6초 동안 리엔을 따라다닙니다. 1초마다 분신들이 한꺼번에 울려 안의 적에게 피해를 주고 메아리를 한 겹 쌓습니다. 모두 여섯 번 울립니다.', aim: 'self', range: 260, size: 260, cd: 90, dmg: 46, hits: 6 },
    ],
  },
  kaya: {
    key: 'kaya', unitId: 'ky_hero', name: '카야', role: '현상금 사냥꾼', cls: 'marksman', color: '#ffc45c',
    blurb: '떠돌이 유랑단에서 가장 먼 과녁을 맞히던 명사수. 쏘기 전에 얼굴부터 확인합니다. 「현상금」: 적 영웅 한 명에게 수배가 붙습니다. 수배된 영웅을 카야가 쓰러뜨리면 60골드, 쓰러뜨리는 것을 도우면 40골드를 더 받고, 수배는 다음 적 영웅에게 옮겨 갑니다.',
    melee: false, hp: 1100, hpUp: 118, atk: 113, atkUp: 11, armor: 30, armorUp: 3.5, speed: 123, range: 255, atkCd: 1.3, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'lasso', use: 'hold', icon: 'ky_lasso', name: '올가미 던지기', desc: '0.45초 뒤 고른 자리에 올가미가 떨어집니다. 안의 적을 가운데로 끌어모아 0.8초 동안 묶습니다.', aim: 'point', range: 330, size: 95, cd: 13, dmg: 70 },
      { id: 'smoke', use: 'dash', icon: 'ky_roll', name: '연막 구르기', desc: '고른 쪽으로 구르고 곧바로 평타를 쏠 수 있습니다. 구르기 전에 있던 자리에는 반경 110의 연막이 4초 동안 남아, 안에 든 적은 사거리가 30% 줄어듭니다.', aim: 'dir', range: 180, size: 40, cd: 10, dmg: 0 },
      { id: 'deadeye', use: 'line', icon: 'mech_kaya', name: '정조준', desc: '0.7초 동안 멈춰 겨눈 뒤 곧게 한 발을 쏩니다. 총알은 병사를 꿰뚫고 처음 맞은 적 영웅에게서 멎습니다. 영웅이 잃은 체력이 많을수록 피해가 두 배까지 늘고, 이 한 발로 영웅을 쓰러뜨리면 바로 다시 쓸 수 있습니다. 겨누는 선은 적에게도 보이고, 겨누다가 묶이면 끊깁니다.', aim: 'dir', range: 560, size: 44, cd: 10, dmg: 165 },
      { id: 'noon', use: 'mass', icon: 'ult_kaya', name: '정오의 여섯 발', desc: '0.8초 뒤부터 둘레의 보이는 적에게 0.25초마다 한 발씩 여섯 발을 쏩니다. 영웅을 먼저, 덜 맞은 영웅부터 고루 노립니다. 같은 영웅에게 이어 쏘는 발은 앞선 발의 75%만큼만 피해를 줍니다. 쏘는 동안 움직일 수 없고, 묶이면 끊깁니다.', aim: 'self', range: 330, size: 330, cd: 80, dmg: 125, hits: 6 },
    ],
  },
  muyoung: {
    key: 'muyoung', unitId: 'mu_hero', name: '무영', role: '탈춤꾼', cls: 'support', color: '#e8574a',
    blurb: '장터를 돌던 놀이패의 우두머리였던 넋. 탈 셋을 번갈아 쓰며 능청스럽게 판을 벌입니다. 「신명」: 탈을 바꿀 때마다 신명이 한 겹 쌓여 공격 속도가 6%, 이동 속도가 3% 빨라집니다. 다섯 겹까지 쌓이고, 10초 동안 탈을 바꾸지 않으면 모두 식습니다.',
    melee: true, hp: 1490, hpUp: 162, atk: 87, atkUp: 8.3, armor: 38, armorUp: 4.2, speed: 124, range: 78, atkCd: 1.02, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'mask', use: 'aid', icon: 'mech_muyoung', name: '탈 바꾸기', desc: '붉은 탈, 검은 탈, 흰 탈 차례로 바꿔 씁니다. 쓴 탈은 반경 240 안의 우리 영웅에게 힘을 줍니다. 붉은 탈은 공격력을 12% 올리고, 검은 탈은 받는 피해를 10% 줄이고, 흰 탈은 1초마다 최대 체력의 0.8%를 회복시킵니다. 바꾸는 순간 새 탈이 한 번 울립니다. 붉은 탈은 둘레의 적에게 피해를 주고, 검은 탈은 적을 0.5초 동안 묶고, 흰 탈은 우리 영웅의 체력을 5% 회복시킵니다.', aim: 'self', range: 170, size: 170, cd: 6, dmg: 82 },
      { id: 'whirl', use: 'close', icon: 'mu_whirl', name: '맴돌기', desc: '2.5초 동안 돌며 둘레의 적을 다섯 번 칩니다. 도는 동안 걸을 수 있고 이동 속도가 15% 빨라지며 받는 피해가 20% 줄어듭니다. 평타는 치지 않습니다.', aim: 'self', range: 130, size: 130, cd: 11, dmg: 38, hits: 5 },
      { id: 'toss', icon: 'mu_toss', name: '탈 던지기', desc: '0.45초 뒤 고른 자리에 지금 쓴 탈의 힘이 떨어집니다. 붉은 탈은 적에게 큰 피해를 줍니다. 검은 탈은 적에게 약한 피해를 주고 0.9초 동안 묶습니다. 흰 탈은 우리 영웅의 체력을 9% 회복시키고 적을 2초 동안 40% 느리게 합니다.', aim: 'point', range: 300, size: 110, cd: 9, dmg: 135 },
      { id: 'revel', use: 'mass', icon: 'ult_muyoung', name: '탈놀이 한마당', desc: '선 자리에 8초 동안 놀이판을 벌입니다. 안의 우리 영웅은 세 탈의 힘을 함께 받습니다. 1.5초마다 큰 탈이 붉은 탈, 검은 탈, 흰 탈 차례로 모두 여섯 번 울립니다. 붉은 탈은 적에게 피해를 주고, 검은 탈은 0.6초 동안 묶고, 흰 탈은 우리 영웅의 체력을 6% 회복시킵니다.', aim: 'self', range: 260, size: 260, cd: 92, dmg: 140, hits: 2 },
    ],
  },
  sigur: {
    key: 'sigur', unitId: 'sg_hero', name: '시구르', role: '얼음숲 나무꾼', cls: 'vanguard', color: '#7fc8a9',
    blurb: '얼어붙은 숲에서 평생 나무를 벤 거구. 도끼는 부르면 돌아옵니다. 「나이테」: 돌아오는 도끼로 병사와 괴수를 베면 한 줄, 영웅을 베면 세 줄씩 나이테가 늘어납니다. 한 줄마다 공격력이 1.5% 오르고 받는 피해가 1% 줄며, 열 줄까지 늘어납니다. 8초 동안 베지 못하면 2초마다 한 줄씩 줄어듭니다.',
    melee: true, hp: 1680, hpUp: 181, atk: 94, atkUp: 8.6, armor: 41, armorUp: 4.3, speed: 116, range: 80, atkCd: 1.16, lifesteal: 0, splash: 0, body: 13,
    skills: [
      { id: 'axe', icon: 'mech_sigur', name: '도끼 던지기', desc: '고른 자리에 도끼를 던져 꽂습니다. 꽂힐 때는 아래에 적힌 피해의 60%를 주고, 6초 동안 반경 110 안의 적을 30% 느리게 합니다. 다시 쓰면 도끼가 곧장 돌아오며 길 위의 적을 베고 0.6초 동안 얼립니다. 도끼가 손에 없는 동안은 맨주먹이라 공격력이 30% 줄고 이동 속도가 15% 빨라집니다. 다시 쓰지 않아도 6초가 지나면 돌아옵니다.', aim: 'point', range: 330, size: 80, cd: 10, dmg: 110, hits: 2 },
      { id: 'chop', icon: 'sg_chop', name: '장작 패기', desc: '앞을 내려찍습니다. 얼거나 묶인 적은 피해를 40% 더 입습니다. 도끼가 꽂혀 있으면 그 자리에서도 얼음이 솟아 반경 95 안의 적에게 피해의 70%를 주고 0.7초 동안 얼립니다.', aim: 'dir', range: 135, size: 55, cone: true, cd: 8, dmg: 130 },
      { id: 'timber', use: 'hold', icon: 'sg_timber', name: '나무 쓰러뜨리기', desc: '0.6초 뒤 앞으로 언 나무가 쓰러져 깔린 적에게 피해를 주고 0.9초 동안 얼립니다. 쓰러진 나무는 5초 동안 남아 그 위의 적을 35% 느리게 합니다.', aim: 'dir', range: 300, size: 70, cd: 14, dmg: 100 },
      { id: 'greattree', use: 'mass', icon: 'ult_sigur', name: '천년목', desc: '고른 쪽으로 도끼질을 세 번 한 뒤, 1.6초에 거대한 나무가 길고 넓게 쓰러집니다. 깔린 적은 큰 피해를 입고 1.5초 동안 얼어붙습니다. 찍는 동안 나무가 쓰러질 자리가 적에게도 보이고, 시구르는 움직일 수 없습니다.', aim: 'dir', range: 620, size: 140, cd: 92, dmg: 300 },
    ],
  },
  viator: {
    key: 'viator', unitId: 'avia_hero', born: { style: 'tracer', speed: 0 }, name: '비아토르', role: '순례 인도자', cls: 'vanguard', color: '#d98a5c',
    blurb: '하늘을 나는 대신 땅을 걷기로 한 천인. 긴 지팡이를 짚고 맨 앞에서 길을 엽니다. 「걸음」: 120만큼 걸을 때마다 걸음이 하나씩 여덟까지 쌓입니다. 하나마다 공격력이 2% 오르고 받는 피해가 1% 줄어듭니다. 4초 동안 걷지 않으면 1.5초마다 하나씩 사라집니다.',
    melee: true, hp: 1135, hpUp: 133, atk: 70, atkUp: 6.8, armor: 32, armorUp: 4, speed: 127, range: 88, atkCd: 1.0, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'staffdown', icon: 'wa_staff', name: '지팡이 내리치기', desc: '0.4초 뒤 고른 자리에 지팡이를 내리꽂아 피해를 주고 0.7초 동안 묶습니다. 쌓인 걸음 하나마다 피해가 5% 늘어납니다.', aim: 'point', range: 210, size: 95, cd: 9, dmg: 84 },
      { id: 'waypost', use: 'dash', icon: 'mech_viator', name: '순례길', desc: '고른 자리에 이정표를 세웁니다. 5초 동안 이동 속도가 35% 빨라지고 받는 피해가 10% 줄어듭니다. 그 안에 이정표에 닿으면 걸음이 가득 차고 최대 체력의 6%를 회복하며, 이정표가 빛나 반경 140 안의 적에게 피해를 주고 1.5초 동안 30% 느리게 합니다. 닿지 못하면 이정표는 그냥 사라집니다.', aim: 'point', range: 480, size: 140, cd: 14, dmg: 80 },
      { id: 'leadlight', use: 'buff', icon: 'wa_light', name: '앞장서는 빛', desc: '등불을 들어 올립니다. 반경 250 안의 우리 영웅은 5초 동안 이동 속도가 20%, 공격 속도가 15% 빨라지고, 비아토르는 걸음을 셋 얻습니다.', aim: 'self', range: 250, size: 250, cd: 15, dmg: 0 },
      { id: 'endlessmarch', use: 'mass', icon: 'ult_viator', name: '끝없는 행렬', desc: '고른 쪽으로 길이 760, 폭 180의 길이 열리고 앞서 걸어간 순례자들의 행렬이 7초 동안 지나갑니다. 길 위의 적은 0.5초마다 피해를 입고 35% 느려집니다. 길 위의 우리 영웅은 1초마다 최대 체력의 2%를 회복하고, 비아토르는 길 위에 있는 동안 1초마다 걸음을 하나 얻습니다.', aim: 'dir', range: 760, size: 180, cd: 90, dmg: 22, hits: 14 },
    ],
  },
  nadir: {
    key: 'nadir', unitId: 'anad_hero', born: { style: 'tracer', speed: 820, trail: 14 }, name: '나디르', role: '거꾸로 걷는 이', cls: 'controller', color: '#8fb4ff',
    blurb: '위아래가 뒤집힌 채 태어난 위상 종족. 적을 하늘로 떨어뜨렸다가 원하는 곳에 내려놓습니다. 「남은 무게」: 나디르가 띄웠다 떨어뜨린 적은 3초 동안 25% 느려지고 받는 피해가 6% 늘어납니다.',
    melee: false, hp: 1040, hpUp: 120, atk: 60, atkUp: 6.8, armor: 26, armorUp: 3.4, speed: 122, range: 170, atkCd: 1.0, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'liftup', use: 'hold', icon: 'mech_nadir', name: '들어 올리기', desc: '0.35초 뒤 고른 자리의 적 영웅과 병사를 1.1초 동안 공중에 띄웁니다. 뜬 적은 움직이지도 공격하지도 못합니다. 그동안 다시 쓰면 뜬 적을 모두 고른 자리(띄운 곳에서 거리 260 안)로 던져, 떨어진 자리의 반경 100 안에 있는 적에게까지 피해를 줍니다. 던진 적 하나마다 피해가 10%씩, 40%까지 늘어납니다. 던지지 않으면 제자리에 떨어져 피해의 60%만 입습니다. 괴수와 건물은 뜨지 않습니다.', aim: 'point', range: 320, size: 100, cd: 17, dmg: 80 },
      { id: 'pressdown', icon: 'nd_press', name: '짓누르기', desc: '0.4초 뒤 고른 자리를 짓눌러 피해를 주고 2.5초 동안 35% 느리게 합니다. 공중에 뜬 적은 피해를 40% 더 입습니다.', aim: 'point', range: 340, size: 110, cd: 10, dmg: 85 },
      { id: 'gathering', icon: 'nd_gather', name: '한데 모으기', desc: '고른 자리의 적에게 약한 피해를 주고 0.8초에 걸쳐 가운데로 110만큼 끌어당깁니다. 괴수와 건물은 끌려오지 않습니다.', aim: 'point', range: 330, size: 180, cd: 16, dmg: 40 },
      { id: 'threefalls', use: 'mass', icon: 'ult_nadir', name: '세 번 뒤집히는 하늘', desc: '고른 자리의 위아래가 0.6초 뒤부터 1.2초마다 세 번 뒤집힙니다. 뒤집힐 때마다 안의 적 영웅과 병사가 0.4초 동안 떠올랐다가 땅에 처박혀 피해를 입습니다. 세 번째에는 피해가 60% 더 큽니다. 괴수와 건물은 뜨지 않고 피해만 입습니다.', aim: 'point', range: 400, size: 220, cd: 100, dmg: 50, hits: 3 },
    ],
  },
  velken: {
    key: 'velken', unitId: 'avk_hero', born: { style: 'tracer', speed: 640, trail: 16 }, name: '벨켄', role: '늙은 화구지기', cls: 'controller', color: '#ff8a3c',
    blurb: '오래된 화구를 지켜 온 느린 이. 땅에 화구를 열어 두고, 압력이 차기를 기다렸다가 터뜨립니다. 「이어진 땅속」: 화구 하나가 터지면 열려 있는 다른 화구의 압력이 25% 오릅니다.',
    melee: false, hp: 1275, hpUp: 141, atk: 66, atkUp: 6.8, armor: 35, armorUp: 4, speed: 115, range: 160, atkCd: 1.15, lifesteal: 0, splash: 0, body: 12,
    skills: [
      { id: 'crater', use: 'hold', icon: 'mech_velken', name: '화구 트기', desc: '고른 자리에 화구를 엽니다. 5초에 걸쳐 압력이 차고, 셋까지 열어 둡니다. 압력이 25%를 넘으면 그 화구를 다시 눌러 0.35초 뒤에 터뜨립니다. 압력이 낮으면 아래에 적힌 피해의 35%만 주고 범위도 65%로 좁지만, 가득 차면 피해를 모두 주고 0.9초 동안 묶습니다. 터뜨릴 화구가 있을 때 빈 땅을 누르면, 대기 시간이 끝났을 때만 새 화구가 열립니다. 터뜨리지 않은 화구는 14초 뒤 그냥 꺼집니다.', aim: 'point', range: 340, size: 140, cd: 7, dmg: 225 },
      { id: 'cinderfall', icon: 'vn_bombs', name: '화산탄', desc: '고른 자리에 0.5초 뒤부터 0.15초마다 불붙은 돌이 하나씩 여섯 떨어집니다. 첫 돌은 한가운데에 떨어지고, 돌마다 반경 60 안의 적이 피해를 입습니다. 한가운데에 그대로 서 있으면 여섯을 모두 맞습니다.', aim: 'point', range: 340, size: 120, cd: 9, dmg: 56, hits: 6 },
      { id: 'stokeup', use: 'close', icon: 'vn_stoke', name: '압력 돋우기', desc: '0.25초 뒤 발을 굴러 둘레의 적에게 피해를 주고 1.5초 동안 40% 느리게 합니다. 열어 둔 모든 화구의 압력이 35% 오릅니다.', aim: 'self', range: 160, size: 160, cd: 11, dmg: 86 },
      { id: 'wakemount', use: 'mass', icon: 'ult_velken', name: '깨어난 산', desc: '0.7초 뒤 고른 자리에 화산이 솟아 한가운데 반경 120 안의 적에게 큰 피해(용암 덩이의 4배)를 주고, 열어 둔 모든 화구의 압력을 가득 채웁니다. 화산은 0.5초마다 용암 덩이를 하나씩 열두 번 던집니다. 덩이가 떨어질 자리는 0.7초 앞서 보이고, 저마다 반경 70 안의 적에게 피해를 줍니다.', aim: 'point', range: 420, size: 300, cd: 98, dmg: 50, hits: 12 }
    ],
  },
  lethe: {
    key: 'lethe', unitId: 'alt_hero', born: { style: 'tracer', speed: 700, trail: 18 }, name: '레테', role: '밤 간호사의 넋', cls: 'support', color: '#b8c4ff',
    blurb: '숨을 거둔 뒤에도 밤 병실을 돌보는 간호사의 넋. 자장가로 적을 재우고 우리 편을 쉬게 합니다. 「이어진 꿈」: 잠든 적이 맞으면, 반경 320 안에서 함께 잠든 적 둘까지 그 피해의 25%를 나눠 입습니다. 나눠 입은 피해로는 깨지 않습니다.',
    melee: false, hp: 1020, hpUp: 109, atk: 62, atkUp: 6, armor: 24, armorUp: 3.2, speed: 121, range: 185, atkCd: 1.05, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'lullaby', use: 'hold', icon: 'mech_lethe', name: '자장가', desc: '고른 자리에 4초 동안 자장가를 띄웁니다. 안의 적은 20% 느려지고 0.5초마다 조금씩 피해를 입으며, 1초를 머물면 1.6초 동안 잠듭니다. 잠든 적은 최대 체력의 12%만큼 맞으면 깨고, 깬 뒤 5초 동안은 다시 졸리지 않습니다. 괴수와 건물은 잠들지 않습니다.', aim: 'point', range: 340, size: 130, cd: 15.5, dmg: 18, hits: 8 },
      { id: 'hushword', icon: 'lt_whisper', name: '속삭임', desc: '0.4초 뒤 고른 자리의 적에게 피해를 주고 1.5초 동안 30% 느리게 하며, 졸음을 60% 쌓습니다. 졸음이 가득 차면 잠듭니다.', aim: 'point', range: 330, size: 95, cd: 8, dmg: 96 },
      { id: 'deeprest', use: 'aid', icon: 'lt_rest', name: '단잠', desc: '고른 자리의 우리 영웅이 최대 체력의 12%를 회복합니다. 그 자리의 반경 400 안에 잠든 적이 있으면 하나마다 2%씩, 다섯까지 더 회복합니다.', aim: 'point', range: 340, size: 170, cd: 13, dmg: 0 },
      { id: 'longnight', use: 'mass', icon: 'ult_lethe', name: '아무도 깨지 않는 밤', desc: '0.7초 뒤 고른 자리에 4초 동안 밤이 내려앉습니다. 안의 적은 0.5초만 머물러도 잠들고, 잠든 동안에는 맞아도 깨지 않으며, 이어진 꿈으로 나눠 입는 피해가 40%로 늘어납니다. 안의 적은 1초마다 피해를 입고, 동이 트는 마지막에는 2.5배로 입습니다.', aim: 'point', range: 380, size: 230, cd: 100, dmg: 48, hits: 4 }
    ],
  },
  hagen: {
    key: 'hagen', unitId: 'ahag_hero', born: { style: 'tracer', speed: 0 }, name: '하겐', role: '이름을 외우는 교관', cls: 'vanguard', color: '#d9a94a',
    blurb: '신병 훈련소의 늙은 교관. 진압봉을 들고 맨 앞에서 싸워 공을 쌓고, 그렇게 얻은 훈장으로 곁의 병사와 우리 영웅을 승진시킵니다. 「끝까지 부르는 이름」: 계급을 단 우리 병사나 영웅이 반경 600 안에서 쓰러지면 그 이름을 부릅니다. 반경 600 안의 우리 영웅은 6초 동안 공격력이 6% 오르고, 하겐의 공이 50% 찹니다.',
    melee: true, hp: 1060, hpUp: 116, atk: 69, atkUp: 6.2, armor: 30, armorUp: 3.6, speed: 123, range: 84, atkCd: 1.02, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'focusfire', icon: 'hg_volley', name: '집중 사격', desc: '0.2초 뒤 진압봉으로 앞을 후려쳐 거리 125 안의 적에게 아래에 적힌 피해의 1.3배를 주고 1.5초 동안 25% 느리게 합니다. 봉이 가리킨 쪽으로 0.5초 뒤부터 0.15초마다 포탄이 하나씩, 점점 멀리 셋 떨어집니다. 포탄마다 반경 70 안의 적이 피해를 입습니다.', aim: 'dir', range: 300, size: 130, cd: 8, dmg: 68, hits: 4 },
      { id: 'chargecall', use: 'dash', icon: 'hg_order', name: '돌격 구령', desc: '호각을 불며 고른 자리로 뛰어들어, 0.3초 뒤 반경 85 안의 적에게 피해를 주고 0.6초 동안 묶습니다. 구령을 들은 반경 340 안의 우리 영웅과 병사는 4초 동안 이동 속도가 18% 빨라지고, 영웅은 공격 속도도 15% 빨라집니다.', aim: 'point', range: 240, size: 85, cd: 13, dmg: 90 },
      { id: 'awardmedal', use: 'buff', icon: 'mech_hagen', name: '훈장 수여', desc: '훈장 하나로 반경 420 안의 가장 가까운 우리 영웅(없으면 하겐)과 병사 넷까지 12초 동안 한 계급 올립니다(상병, 하사, 상사). 계급마다 영웅은 공격력이 5% 오르고 받는 피해가 3% 줄며, 병사는 주는 피해가 15% 늘고 받는 피해가 10% 줄어듭니다. 계급이 오를 때 영웅은 최대 체력의 5%, 병사는 15%를 회복합니다. 공은 적 영웅을 평타로 맞히면 20%, 스킬이면 15%, 다른 적이면 3% 찹니다. 가득 차면 훈장이 되고, 셋까지 모읍니다.', aim: 'self', range: 420, size: 420, cd: 5, dmg: 0 },
      { id: 'attention', use: 'mass', icon: 'ult_hagen', name: '전원 차렷', desc: '0.4초 뒤 발을 굴러 반경 210 안의 적에게 피해를 주고 1.5초 동안 40% 느리게 합니다. 반경 400 안의 우리 영웅과 병사는 모두 최대 체력의 8%를 회복하고 한 계급씩 오릅니다. 8초 동안 쓰러질 피해를 한 번 버티고 체력 20%로 일어섭니다. 우리 영웅은 그동안 공격력이 8%, 공격 속도가 10% 오르고 받는 피해가 8% 줄어듭니다.', aim: 'self', range: 400, size: 400, cd: 95, dmg: 150 },
    ],
  },
  ivar: {
    key: 'ivar', unitId: 'aiva_hero', born: { style: 'tracer', speed: 900, trail: 20 }, name: '이바르', role: '극야의 등대수', cls: 'controller', color: '#7ff0c4',
    blurb: '석 달 동안 해가 뜨지 않는 해안에서 마흔 해 등대를 지킨 이. 땅에 오로라를 드리워 지나는 적을 물들이고, 물든 적을 등대 불빛으로 쫓습니다. 「극야의 눈」: 반경 300 안에 내 오로라 장막이 있으면 평타 사거리가 12% 늘어납니다. 장막 너머로 쏜 평타는 피해가 15% 늘고 적을 물들입니다.',
    melee: false, hp: 860, hpUp: 90, atk: 68, atkUp: 6.1, armor: 25, armorUp: 3.2, speed: 122, range: 215, atkCd: 1.15, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'auroraveil', use: 'plant', icon: 'mech_ivar', name: '오로라 드리우기', desc: '고른 자리에, 겨눈 쪽을 가로질러 길이 290의 오로라 장막을 7초 동안 드리웁니다. 장막에 닿은 적은 피해를 입고 1.5초 동안 30% 느려지며, 0.5초마다 세 번 더 타면서 처음 피해의 25%씩을 입습니다. 닿은 적은 5초 동안 오로라에 물들어 숨거나 멀어져도 우리 편에게 보입니다. 같은 적은 2초가 지나야 장막에 다시 피해를 입습니다.', aim: 'point', range: 320, size: 145, cd: 10, dmg: 40 },
      { id: 'lampsweep', icon: 'iv_lamp', name: '등대 불빛', desc: '0.3초 뒤 등대 불빛을 켜 고른 쪽을 부채꼴로 0.9초 동안 쓸어 냅니다. 불빛은 이바르를 따라다니며 지나간 적에게 한 번씩 피해를 주고 잠깐 드러냅니다. 오로라에 물든 적은 피해를 50% 더 입고 0.4초 동안 묶이며, 물든 시간이 5초로 다시 늘어납니다.', aim: 'dir', range: 370, size: 40, cone: true, cd: 10, dmg: 75 },
      { id: 'icehunt', icon: 'iv_icicle', name: '고드름', desc: '0.5초 뒤부터 0.15초마다 고드름이 하나씩 여섯 떨어집니다. 고른 자리의 반경 450 안에 오로라에 물든 적이 있으면 영웅부터 그 자리를 찾아 떨어지고, 없으면 고른 자리에 흩어져 떨어집니다. 고드름마다 반경 60 안의 적이 피해를 입고 1초 동안 20% 느려집니다.', aim: 'point', range: 360, size: 120, cd: 11, dmg: 22, hits: 6 },
      { id: 'skyfall', use: 'mass', icon: 'ult_ivar', name: '하늘이 내려앉는 밤', desc: '0.6초 뒤 고른 자리 둘레를 여섯 장막이 닫아 4초 동안 가둡니다. 안의 적은 20% 느려지고 0.5초마다 피해를 입습니다. 닫힌 장막에 닿은 적은 오로라에 물들고 1초 동안 얼어붙으며, 3초 뒤에 다시 얼 수 있습니다. 끝나는 순간 하늘이 내려앉아 안의 적에게 3.5배의 피해를 줍니다.', aim: 'point', range: 400, size: 210, cd: 100, dmg: 27, hits: 8 },
    ],
  },
  meridia: {
    key: 'meridia', unitId: 'amer_hero', born: { style: 'tracer', speed: 860, trail: 18 }, name: '메리디아', role: '해시계지기', cls: 'marksman', color: '#ffd27a',
    blurb: '태양족의 시각을 재던 집안의 마지막 사람. 땅에 해시계를 세워 도는 볕으로 적을 태우고, 볕에 든 적을 골라 쏩니다. 「정각의 종」: 바늘이 한 바퀴를 돌 때마다 해시계 안의 우리 영웅은 최대 체력의 3%를 회복하고 적은 볕 피해의 3배를 입습니다. 볕에 든 적은 메리디아의 평타에 피해를 12% 더 입습니다.',
    melee: false, hp: 955, hpUp: 100, atk: 69, atkUp: 6.3, armor: 23, armorUp: 2.9, speed: 118, range: 210, atkCd: 1.02, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'sundial', use: 'hold', icon: 'mech_meridia', name: '해시계', desc: '고른 자리에 해시계를 9초 동안 세웁니다. 볕 한 줄기가 열두 시부터 4.5초에 한 바퀴를 돌며, 볕에 든 적은 0.4초마다 피해를 입고 우리 영웅은 이동 속도가 12%, 공격 속도가 15% 빨라집니다. 다시 누르면 바늘이 고른 쪽으로 빠르게 돌아가 2.5초 동안 멈추고, 그동안 피해를 50% 더 줍니다.', aim: 'point', range: 340, size: 170, cd: 11, dmg: 16, hits: 6 },
      { id: 'highnoon', icon: 'md_flare', name: '한낮', desc: '0.5초 뒤 고른 자리에 정오의 볕이 내리꽂힙니다. 이미 볕에 든 적은 피해를 50% 더 입고, 맞은 적은 2초 동안 볕에 든 것으로 칩니다.', aim: 'point', range: 380, size: 95, cd: 7, dmg: 71 },
      { id: 'windup', use: 'buff', icon: 'md_wind', name: '태엽 감기', desc: '5초 동안 해시계의 바늘이 2.5배 빠르게 돌고, 멈춘 바늘도 다시 돕니다. 메리디아는 그동안 이동 속도가 12%, 공격 속도가 25% 빨라집니다.', aim: 'self', range: 60, size: 60, cd: 14, dmg: 0 },
      { id: 'twelvenoons', use: 'mass', icon: 'ult_meridia', name: '열두 번의 정오', desc: '0.6초 뒤 고른 자리에 커다란 해시계 판이 펼쳐집니다. 열두 시부터 시계 방향으로 0.3초마다 한 시각씩 볕이 내리쳐, 그 자리의 적이 피해를 입고 1초 동안 25% 느려집니다. 열두 번을 모두 치고 0.6초 뒤에는 판 전체가 터져 2배의 피해를 줍니다. 볕은 가운데로 갈수록 자주 닿아, 한가운데에 선 적은 열두 번을 모두 맞습니다. 판 안의 우리 영웅은 공격 속도가 20% 빨라집니다.', aim: 'point', range: 420, size: 250, cd: 100, dmg: 78, hits: 12 },
    ],
  },
  nubi: {
    key: 'nubi', unitId: 'anub_hero', born: { style: 'tracer', speed: 700, trail: 16 }, name: '누비', role: '홀씨 배달부', cls: 'support', color: '#ffb59a',
    blurb: '편지와 약을 나르던 우편배달부. 홀씨 떼를 적에게 보내 꽃가루를 모으고, 우리 영웅에게 보내 체력을 회복시킵니다. 「받는 이 표시」: 홀씨에 닿은 적에게 3초 동안 받는 이 표시가 붙어, 누구에게 맞아도 피해를 4% 더 입습니다.',
    melee: false, hp: 940, hpUp: 98, atk: 57, atkUp: 5.2, armor: 25, armorUp: 3.2, speed: 124, range: 190, atkCd: 1.05, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'sendflock', use: 'aid', icon: 'mech_nubi', name: '홀씨 배달', desc: '홀씨 떼를 고른 영웅이나 자리로 보내 5초 동안 머물게 합니다. 영웅에게 붙은 떼는 걸어서 떨칠 수 없습니다. 반경 100 안의 적은 0.5초마다 피해를 입고 15% 느려지며, 떼는 꽃가루를 모읍니다. 우리 영웅에게 닿으면 꽃가루를 모두 풀어 최대 체력의 2~10%를 회복시킵니다. 가득 찬 배달은 5초 동안 공격력도 10% 올립니다.', aim: 'point', range: 460, size: 100, cd: 5, dmg: 10, hits: 10 },
      { id: 'seedparcel', icon: 'nb_pod', name: '씨앗 소포', desc: '0.6초 뒤 고른 자리에 소포가 떨어지고 싹이 4초 동안 돋습니다. 싹 위의 적은 30% 느려지고 0.5초마다 처음 피해의 15%를 더 입습니다. 싹을 밟은 우리 영웅은 한 번씩 약을 챙겨 최대 체력의 3%를 회복합니다.', aim: 'point', range: 360, size: 90, cd: 9, dmg: 62 },
      { id: 'sneezedust', use: 'call', icon: 'nb_sneeze', name: '재채기 가루', desc: '홀씨 떼가 있는 자리에서 가루가 퍼집니다. 0.3초 뒤부터 1.2초마다 세 번, 떼의 반경 130 안에 있는 적이 재채기를 해 피해를 입고 0.3초 동안 묶입니다. 가루는 떼를 따라다닙니다.', aim: 'self', range: 130, size: 130, cd: 15, dmg: 26, hits: 3 },
      { id: 'skyreply', use: 'mass', icon: 'ult_nubi', name: '하늘 가득한 답장', desc: '0.6초 뒤 고른 자리에 6초 동안 답장과 홀씨가 눈처럼 내립니다. 0.5초마다 안의 적은 피해를 입고 25% 느려지며, 우리 영웅은 최대 체력의 0.8%를 회복합니다. 끝나는 순간 커다란 홀씨 꽃이 피어 적에게 5배의 피해를 주고, 떼의 꽃가루가 가득 찹니다.', aim: 'point', range: 420, size: 230, cd: 100, dmg: 18, hits: 12 },
    ],
  },
  rael: {
    key: 'rael', unitId: 'arae_hero', born: { style: 'tracer', speed: 121, trail: 18 }, name: '라엘', role: '성소의 별지기', cls: 'controller', color: '#c9d4ff',
    blurb: '모두가 땅을 볼 때 하늘을 본 별지기. 땅 위에 별을 띄우고, 셋을 이어 별자리를 짭니다. 「지는 별」: 16초가 지났거나 넷째 별에 밀려난 별은 0.5초 뒤 떨어져 반경 95 안의 적에게 공격력의 70%만큼 피해를 주고 1초 동안 25% 느리게 합니다. 별자리 안의 적을 평타로 치면 가까운 별이 빛을 보태 피해를 25% 더 줍니다. 평타로 적 영웅을 맞힐 때마다 「별자리 잇기」의 대기 시간이 0.5초 줄어듭니다.',
    melee: false, hp: 1000, hpUp: 94, atk: 75, atkUp: 6.6, armor: 27, armorUp: 3.3, speed: 118, range: 230, atkCd: 1, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'starhang', use: 'plant', icon: 'mech_rael', name: '별자리 잇기', desc: '별을 하나 띄워 반경 80 안의 적에게 피해를 줍니다. 셋까지 16초 동안 떠 있고, 넷째를 띄우면 첫 별이 떨어집니다. 서로 거리 420 안에 있는 셋은 별자리로 이어집니다. 안의 우리 영웅은 공격력이 8% 오르고 받는 피해가 6% 줄며, 적은 0.5초마다 공격력의 12%만큼 피해를 입고 16% 느려집니다. 이 힘은 좁게 이으면 1.5배까지 세지고, 넓으면 0.6배까지 약해집니다.', aim: 'point', range: 340, size: 80, cd: 4.5, dmg: 44 },
      { id: 'comet', icon: 'rl_fall', name: '별똥별', desc: '0.6초 뒤 고른 자리에 별똥별이 떨어져 적에게 피해를 주고 1.2초 동안 30% 느리게 합니다. 그 자리가 내 별자리 안이면 피해가 40% 늘고 0.5초 동안 묶습니다.', aim: 'point', range: 400, size: 90, cd: 9, dmg: 106 },
      { id: 'starshift', use: 'buff', icon: 'rl_move', name: '별자리 옮기기', desc: '띄운 별을 모양 그대로 고른 자리로 0.6초 동안 옮깁니다. 별이 지나간 자리의 적은 한 번 피해를 입고 1.5초 동안 35% 느려집니다. 별은 4초 더 떠 있고, 라엘은 2초 동안 이동 속도가 20% 빨라집니다.', aim: 'point', range: 400, size: 110, cd: 11, dmg: 72 },
      { id: 'polestar', use: 'mass', icon: 'ult_rael', name: '북극성', desc: '0.5초 뒤 고른 자리 위에 움직이지 않는 별을 6초 동안 띄웁니다. 둘레 전체가 가장 센 별자리가 되고, 0.5초마다 적의 자리에 별이 하나씩 떨어집니다. 별이 떨어질 자리는 0.55초 앞서 보이고, 반경 70 안의 적이 피해를 입습니다.', aim: 'point', range: 420, size: 250, cd: 95, dmg: 50, hits: 12 },
    ],
  },
  riko: {
    key: 'riko', unitId: 'arik_hero', born: { style: 'tracer', speed: 130, trail: 12 }, name: '리코', role: '유랑극단의 노름꾼', cls: 'hunter', color: '#ffcf5a',
    blurb: '운은 믿지 않지만 운 나쁜 사람 곁에 서는 이는 믿는 노름꾼. 패가 저절로 모이고, 한꺼번에 펴며 적을 쫓습니다. 「본전치기」: 싸우는 동안 3.6초마다 칼·장화·심장·폭탄 가운데 한 장이 들어와 넷까지 모입니다. 평타로 적 영웅을 맞히면 0.4초 빨리 들어옵니다. 같은 패가 겹친 채 펴면 힘은 절반이지만 「패 펴기」도 절반만 기다립니다. 싸우지 않을 때는 겹치지 않게 두 장까지만 모입니다.',
    melee: false, hp: 1085, hpUp: 109, atk: 82, atkUp: 7.2, armor: 31, armorUp: 3.7, speed: 126, range: 150, atkCd: 0.9, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'playhand', icon: 'mech_riko', name: '패 펴기', desc: '손에 든 패를 모두 뿌려 부채꼴 안의 적에게 피해를 줍니다. 칼은 이 피해를 1.7배로 늘리고, 장화는 2.5초 동안 이동 속도를 18% 올리고, 심장은 최대 체력의 5.5%를 회복시킵니다. 폭탄은 0.5초 뒤 고른 자리에서 터져 반경 85 안의 적을 1.5초 동안 25% 느리게 합니다. 서로 다른 패가 둘이면 모두 1.2배, 셋이면 1.45배, 넷이면 1.75배입니다.', aim: 'point', range: 300, size: 85, cd: 5, dmg: 67 },
      { id: 'slipcard', use: 'dash', icon: 'rk_slip', name: '밑장 빼기', desc: '고른 자리로 미끄러지며 지나간 길의 적에게 피해를 주고, 손에 없는 패를 한 장 뽑습니다. 겹친 패가 있으면 그것과 바꿉니다.', aim: 'point', range: 240, size: 60, cd: 10, dmg: 65 },
      { id: 'raisestake', icon: 'rk_wager', name: '판돈 걸기', desc: '동전을 던져 0.25초 뒤 적에게 피해를 주고 1초 동안 30% 느리게 합니다. 맞은 영웅에게는 5초 동안 판돈이 걸려 우리 편에게 받는 피해가 10% 늘어납니다. 그동안 쓰러지면 리코와 반경 700 안의 우리 영웅이 저마다 25골드를 받고, 「밑장 빼기」를 바로 다시 쓰며 패가 한 장 들어옵니다.', aim: 'point', range: 330, size: 65, cd: 12, dmg: 80 },
      { id: 'allin', use: 'mass', icon: 'ult_riko', name: '올인', desc: '서로 다른 패 넷을 모두 쥐고 「패 펴기」를 바로 다시 씁니다. 0.75초 뒤부터 0.3초마다 큰 주사위가 하나씩 여섯 떨어집니다. 첫 자리는 고른 곳, 다음부터는 그 둘레의 적 영웅입니다. 자리는 0.75초 앞서 보입니다. 눈은 1부터 6까지 하나씩 나와, 눈 하나마다 피해가 10%씩 늘어납니다. 맞은 적은 0.8초 동안 25% 느려집니다.', aim: 'point', range: 400, size: 200, cd: 95, dmg: 92, hits: 6 },
    ],
  },
  doha: {
    key: 'doha', unitId: 'adoh_hero', born: { style: 'tracer', speed: 0 }, name: '도하', role: '혼자 남은 거수 사냥꾼', cls: 'hunter', color: '#d8a03c',
    blurb: '갈고리 창 한 자루로 거수를 쫓는 사냥꾼. 「전리품」: 괴수를 잡는 데 거들면 스킬 하나가 판이 끝날 때까지 바뀝니다. 갑각 수호충은 창 찌르기, 산성 포자충은 갈고리 걸기, 대턱 거수는 거수 사냥입니다. 적 영웅을 쓰러뜨리거나 도울 때, 공성 병사가 곁에서 쓰러질 때 쇳조각을 하나 줍습니다. 넷이 모이면 아직 없는 전리품을 만듭니다(용수철 창대부터). 괴수에게 주는 피해가 20% 늘어납니다.',
    melee: true, hp: 1385, hpUp: 145, atk: 83, atkUp: 7.3, armor: 37, armorUp: 4.2, speed: 126, range: 90, atkCd: 0.95, lifesteal: 0.05, splash: 0, body: 10,
    skills: [
      { id: 'spearthrust', icon: 'dh_thrust', name: '창 찌르기', desc: '창을 길게 내질러 줄 위의 적을 모두 꿰뚫습니다. 창끝(끝 75)에 맞은 적은 피해를 35% 더 입습니다. 껍질 창날: 0.35초 뒤 한 번 더 긁어 피해의 40%를 더 주고, 첫 찌르기에 맞은 적의 방어력을 4초 동안 25% 깎습니다.', aim: 'dir', range: 220, size: 46, cd: 6.5, dmg: 120 },
      { id: 'cliffhook', use: 'dash', icon: 'mech_doha', name: '갈고리 걸기', desc: '갈고리를 던져 처음 걸린 적이나 고른 땅으로 몸을 끌어갑니다. 걸린 적은 피해를 입고 1.2초 동안 35% 느려집니다. 산 묻은 갈고리: 닿은 자리에 3초 동안 산이 고여, 적이 0.5초마다 처음 피해의 20%를 입고 20% 느려집니다.', aim: 'point', range: 330, size: 32, cd: 12, dmg: 98 },
      { id: 'polevault', use: 'dash', icon: 'dh_vault', name: '창대 짚고 넘기', desc: '창대를 짚고 0.35초 동안 뛰어넘습니다. 그동안 공격받지 않고, 3초 안에 치는 다음 평타는 피해가 40% 늘어납니다. 용수철 창대: 80 더 멀리 넘고, 내려선 자리의 반경 95 안에 있는 적이 피해를 입고 1.2초 동안 30% 느려집니다.', aim: 'point', range: 170, size: 40, cd: 12, dmg: 92 },
      { id: 'beasthunt', use: 'mass', icon: 'ult_doha', name: '거수 사냥', desc: '작살 창을 던져 처음 맞은 적 영웅이나 괴수에게 줄을 겁니다. 1.8초 동안 서로 끌려가고 적은 35% 느려지며, 끝에 뛰어올라 반경 115 안을 내리찍어 2.2배의 피해를 줍니다. 적이 400보다 멀리 달아나면 바로 뛰어오릅니다. 괴수에게 주는 피해는 50% 늘어납니다. 빗나가면 대기 시간이 절반입니다. 거수의 턱: 커다란 턱이 솟아 반경 160 안의 적에게 피해를 25% 더 주고 0.8초 동안 묶습니다.', aim: 'dir', range: 380, size: 40, cd: 92, dmg: 141, hits: 3 },
    ],
  },
  arae: {
    key: 'arae', unitId: 'aare_hero', born: { style: 'tracer', speed: 760, trail: 16 }, name: '메이든 아레', role: '갈림길의 심판상', cls: 'controller', color: '#5fd4f0',
    blurb: '다투는 둘 사이에 선을 긋던 돌과 빛의 상. 「경계선」: 아레가 그은 선을 어떻게든 넘은 적은 3초 동안 「넘은 자」가 되어 25% 느려지고, 아레에게 피해를 20% 더 입습니다. 선을 넘은 우리 영웅은 2초 동안 이동 속도가 25% 빨라집니다.',
    melee: false, hp: 1430, hpUp: 157, atk: 76, atkUp: 8, armor: 40, armorUp: 4.2, speed: 119, range: 170, atkCd: 1.08, lifesteal: 0, splash: 0, body: 11,
    skills: [
      { id: 'drawline', icon: 'mech_arae', name: '선 긋기', desc: '0.3초 뒤 고른 자리에 겨눈 쪽을 가로막는 길이 300의 선을 긋습니다. 그을 때 선 위의 적이 피해를 입고, 선은 6초 동안 남습니다. 어느 쪽에서 넘든, 걷든 뛰든 밀리든 넘은 적은 「넘은 자」가 됩니다. 새로 그으면 앞의 선은 지워집니다.', aim: 'point', range: 310, size: 150, cd: 10, dmg: 113 },
      { id: 'partstone', icon: 'ar_stone', name: '가름돌', desc: '0.55초 뒤 고른 자리에 돌기둥이 떨어져 반경 95 안의 적이 피해를 입습니다. 「넘은 자」는 0.9초 동안 묶입니다.', aim: 'point', range: 330, size: 95, cd: 9, dmg: 159 },
      { id: 'standback', use: 'hold', icon: 'ar_push', name: '물러서라', desc: '낮은 돌벽이 앞으로 230만큼 미끄러지며 닿은 적에게 피해를 주고 끝까지 밀어냅니다. 괴수와 건물은 피해만 입습니다. 밀려서 선을 넘어도 「넘은 자」가 됩니다.', aim: 'dir', range: 230, size: 176, cd: 13, dmg: 102 },
      { id: 'duelring', use: 'kill', icon: 'ult_arae', name: '결투장', desc: '0.45초 뒤 아레와 고른 자리 사이에 반경 190의 둥근 벽이 솟아 적 영웅 하나와 아레만 3.5초 동안 남기고 모두 밀어냅니다. 갇힌 적은 피해를 입으며 「넘은 자」가 되고, 끝까지 남으면 1.4배의 피해를 한 번 더 입습니다. 벽 너머로 오가는 피해는 절반입니다. 기둥 하나를 세 번 치거나, 뛰어서 나가면 벽이 걷힙니다. 아무도 없으면 대기 시간이 절반입니다.', aim: 'point', range: 300, size: 190, cd: 95, dmg: 199, hits: 2 },
    ],
  },
  vesper: {
    key: 'vesper', unitId: 'avsp_hero', born: { style: 'tracer', speed: 0 }, name: '베스페르', role: '거울 도시의 저녁지기', cls: 'vanguard', color: '#e0713c',
    blurb: '거울 방패로 길을 열고 곁의 우리 편에게 빛을 나눠 두르는 앞줄 기사. 「노을」: 적을 맞히거나 맞으면 갑옷의 빛이 차오르고, 싸움이 5초 멎으면 천천히 집니다. 가득 차면 다음 보통 스킬 하나가 더 크고 거친 모습으로 나가고 노을이 비워집니다.',
    melee: true, hp: 1260, hpUp: 141, atk: 77, atkUp: 6.8, armor: 41, armorUp: 4.7, speed: 126, range: 84, atkCd: 1, lifesteal: 0.06, splash: 0, body: 12,
    skills: [
      { id: 'mirrorcharge', use: 'dash', icon: 'vp_charge', name: '거울 돌진', desc: '거울 방패를 앞세워 내달립니다. 닿은 적은 피해를 입고 1.2초 동안 35% 느려지며, 처음 부딪힌 적 영웅은 밀려나고 돌진이 멈춥니다. 노을: 60 더 멀리 가고, 멈춘 자리에서 방패가 번쩍여 앞쪽의 적이 피해를 70% 더 입고 0.7초 동안 묶입니다.', aim: 'dir', range: 230, size: 60, cd: 10, dmg: 108 },
      { id: 'dusksweep', icon: 'vp_sweep', name: '저녁 훑기', desc: '0.22초 뒤 앞을 낮고 넓게 훑습니다. 맞은 적 영웅 하나마다 최대 체력의 4%를 회복합니다. 노을: 한 바퀴를 모두 훑고, 노을빛 물결이 반경 250까지 번져 피해의 60%를 더 주고 1.5초 동안 35% 느리게 합니다.', aim: 'dir', range: 150, size: 78, cone: true, cd: 6, dmg: 115 },
      { id: 'lastlight', use: 'aid', icon: 'mech_vesper', name: '마지막 빛', desc: '3.5초 동안 자신과 곁의 우리 영웅에게 빛의 보호막을 두릅니다. 끝나거나 깨지면 두른 사람마다 반경 115 안의 적에게 피해를 주고, 남은 보호막의 40%는 체력이 됩니다. 노을: 반경 290까지 두르고 보호막이 35% 두꺼워집니다. 2.5초 동안 이동 속도가 20% 빨라지고 반경 150까지 터집니다.', aim: 'self', range: 200, size: 200, cd: 14, dmg: 156 },
      { id: 'sunset', use: 'mass', icon: 'ult_vesper', name: '일몰', desc: '0.6초 뒤 고른 자리에 저녁이 내리고 지는 해가 2.4초 동안 머뭅니다. 그동안 안의 적은 가운데로 끌리며 0.4초마다 조금씩 피해를 입습니다. 해가 지는 순간에는 큰 피해를 입고 1.2초 동안 40% 느려집니다. 가운데에서 140보다 멀면 피해가 40% 줄어듭니다. 쓰는 즉시 노을이 가득 찹니다.', aim: 'point', range: 330, size: 240, cd: 80, dmg: 260, hits: 7 },
    ],
  },
  tamar: {
    key: 'tamar', unitId: 'atam_hero', born: { style: 'tracer', speed: 860, trail: 16 }, name: '타마르', role: '폭풍 항해사', cls: 'support', color: '#7fd4ff',
    blurb: '구름 위를 떠도는 배 「열아홉 번째 돛」의 선장. 바람길을 열어 우리 편을 실어 나르고, 걸으며 쌓은 정전기를 번개로 돌려줍니다. 「바람 냄새」: 타마르와 우리 영웅은 걸을 때마다 저마다 정전기가 쌓이고, 700만큼 걸으면 가득 찹니다. 가득 차면 다음 평타에서 번개가 맞은 적의 반경 190 안에 있는 다른 적 둘에게 옮겨붙어, 타마르 공격력의 25%만큼 피해를 줍니다. 곁에 다른 적이 없으면 쓰지 않고 남겨 둡니다. 하나에 옮겨붙을 때마다 「바람 부르기」의 대기 시간이 0.4초씩, 1초에 1.2초까지 줄어듭니다. 타마르가 쓰러져 있는 동안에는 쌓이지 않습니다.',
    melee: false, hp: 985, hpUp: 109, atk: 71, atkUp: 6.6, armor: 27, armorUp: 3.3, speed: 124, range: 180, atkCd: 1.05, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'callwind', icon: 'mech_tamar', name: '바람 부르기', desc: '0.3초 뒤 고른 쪽으로 폭 150의 긴 바람길이 6초 동안 열립니다. 열릴 때 안의 적이 한 번 피해를 입고, 바람길 안의 적은 20% 느려집니다. 바람을 등지고 걷는 우리 영웅은 이동 속도가 25% 빨라집니다. 안에서 걸으면 정전기가 두 배로 쌓입니다. 새로 부르면 앞의 바람길은 걷힙니다.', aim: 'dir', range: 520, size: 150, cd: 13, dmg: 55 },
      { id: 'harpoonrain', icon: 'tm_harpoons', name: '작살 세례', desc: '0.45초 뒤부터 0.2초마다 작살 다섯이 꽂힙니다. 그때마다 안의 적이 피해를 입고 가운데로 28만큼 끌려가며, 마지막에는 0.4초 동안 묶입니다. 괴수는 끌려오지 않습니다. 바람길 위에서는 반경 80의 회오리가 일어 2.5초 동안 바람을 타고 가며, 닿은 적에게 0.5초마다 작살 하나의 60%만큼 피해를 주고 30% 느리게 합니다.', aim: 'point', range: 340, size: 115, cd: 13, dmg: 20, hits: 5 },
      { id: 'opensail', use: 'buff', icon: 'tm_sail', name: '돛 펴기', desc: '돛을 펴 반경 260 안의 우리 영웅에게 5초 동안 보호막을 두르고 공격 속도를 18% 올립니다. 정전기도 바로 가득 찹니다. 보호막은 레벨과 스킬 단계, 아이템에 따라 두꺼워집니다.', aim: 'self', range: 260, size: 260, cd: 18, dmg: 0 },
      { id: 'stormfront', use: 'mass', icon: 'ult_tamar', name: '폭풍 전선', desc: '0.8초 뒤 등 뒤에서 폭 420의 벽이 일어나 4초 동안 바위를 뚫고 갑니다. 닿은 적은 한 번 피해를 입고 70만큼 밀려나 0.5초 묶입니다. 벽 둘레에서 체력이 가장 많은 적(영웅부터)은 0.5초마다 벼락을 맞아 이 스킬 피해의 30%를 입습니다. 벽이 지난 우리 영웅은 정전기가 꽉 차고 5초 동안 이동 속도가 20%, 공격 속도가 10% 오릅니다.', aim: 'dir', range: 800, size: 420, cd: 95, dmg: 140, hits: 9 },
    ],
  },
  calix: {
    key: 'calix', unitId: 'acxl_hero', born: { style: 'tracer', speed: 0 }, name: '칼릭스', role: '기록지기', cls: 'bulwark', color: '#e2c27a',
    blurb: '본 것을 모두 돌에 새기는 돌 파수꾼. 오래 맞설수록 그 적에게 강해집니다. 「적 익히기」: 적 영웅마다 기록이 여덟 줄까지 쌓입니다. 그 적이 반경 480 안에서 스킬을 쓰면 한 줄(궁극기는 두 줄), 칼릭스와 치고받으면 1.6초에 한 줄 늡니다. 여덟 줄을 다 채우면 「간파한 적」이 됩니다. 칼릭스는 그 적에게 피해를 15% 더 주고 12% 덜 입습니다. 스킬마다 간파한 적에게만 더하는 힘이 하나씩 있습니다. 칼릭스가 쓰러지면 기록이 반으로 줄어듭니다.',
    melee: true, hp: 1480, hpUp: 162, atk: 84, atkUp: 7.2, armor: 43, armorUp: 4.6, speed: 117, range: 86, atkCd: 1.15, lifesteal: 0, splash: 0, body: 14,
    skills: [
      { id: 'rubbing', icon: 'cx_rubbing', name: '탁본', desc: '0.5초 뒤 커다란 돌판으로 고른 자리를 내리찍습니다. 맞은 적은 1.5초 동안 30% 느려지고, 적 영웅은 기록이 한 줄 늡니다. 간파한 적은 0.9초 동안 발이 묶입니다.', aim: 'point', range: 290, size: 115, cd: 8, dmg: 128 },
      { id: 'annotate', icon: 'cx_note', name: '주석 달기', desc: '금빛 글자 띠를 날려 처음 닿은 적 영웅을 감습니다. 병사는 지나칩니다. 4.5초 동안 그 적이 주는 피해가 20% 줄어듭니다. 간파한 적은 그동안 스킬을 쓰는 순간 띠가 죄어 처음 피해의 70%를 더 입고 0.7초 동안 묶입니다.', aim: 'dir', range: 430, size: 48, cd: 11, dmg: 92 },
      { id: 'oldslabs', use: 'aid', icon: 'cx_slabs', name: '옛 기록 펼치기', desc: '5초 동안 돌판 여섯이 둘레를 돕니다. 반경 190 안의 우리 영웅은 적 영웅에게 받는 피해가 25% 줄어듭니다. 적 영웅이 때리면 돌판이 하나 깨지고 그 적의 기록이 한 줄 늡니다. 간파한 적은 돌판을 깨지 못합니다.', aim: 'self', range: 190, size: 190, cd: 15, dmg: 0 },
      { id: 'thousandyears', use: 'mass', icon: 'ult_calix', name: '천 년의 기록', desc: '0.7초 뒤 하늘에 돌판이 책처럼 펼쳐집니다. 반경 620 안의 적 영웅은 기록이 세 줄 늡니다. 5초 동안 간파한 적은 어디 있든 보이고, 우리 영웅 모두가 칼릭스처럼 간파한 적에게 피해를 15% 더 주고 12% 덜 입습니다. 책을 덮을 때 반경 900 안의 간파한 적마다 반경 110의 빛기둥이 떨어져 큰 피해를 주고 1.2초 동안 40% 느리게 합니다. 떨어질 자리는 0.7초 먼저 보이고, 기둥이 겹쳐도 한 번만 피해를 입습니다.', aim: 'self', range: 620, size: 620, cd: 90, dmg: 230 },
    ],
  },
  tarae: {
    key: 'tarae', unitId: 'atar_hero', born: { style: 'tracer', speed: 0 }, name: '타래', role: '유랑단의 견인꾼', cls: 'bulwark', color: '#b5523f',
    blurb: '줄을 걸고 걸어서 끌어내는 견인꾼. 우리 편은 위험한 자리에서 끌어내고, 적은 우리 쪽으로 끌고 옵니다. 「견인」: 줄은 한 번에 하나, 3초 동안 이어집니다. 걸린 영웅은 타래와 150보다 멀어지면 타래가 걷는 대로 끌려오고, 타래가 멈추면 끌리지 않습니다. 걸린 우리 영웅은 피해를 12% 덜 입고, 끌려가는 반대쪽으로 움직이면 줄을 풉니다. 걸린 적 영웅은 260 밖으로 걸어 나가지 못하지만 공격과 스킬은 쓸 수 있고, 이동 스킬을 쓰면 줄이 끊깁니다. 적 하나를 끄는 거리는 합쳐 220까지이고, 우리 포탑의 사거리 안에서는 끄는 힘이 절반입니다. 적을 끄는 동안 타래는 이동 속도가 15% 줄어듭니다.',
    melee: true, hp: 1870, hpUp: 198, atk: 97, atkUp: 8.8, armor: 42, armorUp: 4.5, speed: 118, range: 78, atkCd: 1.12, lifesteal: 0, splash: 0, body: 14,
    skills: [
      { id: 'hookline', icon: 'tar_hook', name: '줄 걸기', desc: '고른 자리로 갈고리를 던져 처음 닿은 적 영웅에게 피해를 주고 3초 동안 줄을 겁니다. 고른 자리에 우리 영웅이 더 가까우면 피해 없이 그 영웅에게 겁니다. 영웅이 없으면 병사 하나를 타래 앞까지 끌어옵니다. 짧게 누르면 싸우다 체력이 절반 아래로 떨어진 우리 영웅에게, 없으면 가장 가까운 적 영웅에게 던집니다.', aim: 'point', range: 330, size: 60, cd: 11, dmg: 130 },
      { id: 'ironswing', use: 'close', icon: 'tar_swing', name: '쇠뭉치 돌리기', desc: '0.3초 뒤 줄 끝의 쇠뭉치를 크게 돌려 반경 135 안의 적에게 피해를 주고 60만큼 밀쳐 냅니다. 줄에 걸린 적은 밀려나지 않고 피해를 30% 더 입습니다.', aim: 'self', range: 135, size: 135, cd: 8, dmg: 195 },
      { id: 'groundstake', icon: 'tar_stake', name: '말뚝 박기', desc: '0.25초 뒤 고른 자리에 5초 동안 말뚝을 박아 반경 90 안의 적에게 피해를 주고 1.2초 동안 30% 느리게 합니다. 줄이 이어져 있으면 말뚝에 옮겨 매고, 줄 걸기를 곧바로 다시 쓸 수 있습니다. 말뚝에 매인 적은 말뚝에서 170 밖으로 걸어 나가지 못하고, 매인 우리 영웅은 말뚝에서 170 안에 있으면 피해를 12% 덜 입습니다. 적 영웅이 말뚝을 네 번 치면 뽑힙니다.', aim: 'point', range: 200, size: 90, cd: 12, dmg: 160 },
      { id: 'haulall', use: 'mass', icon: 'ult_tarae', name: '모두 끌어내기', desc: '0.6초 뒤 고른 자리의 반경 200 안에 있는 모든 영웅에게 줄을 겁니다. 3초 동안 적 영웅은 타래의 앞으로, 우리 영웅은 등 뒤로 끌려옵니다. 끝나는 순간 줄을 감아, 끌려온 적은 피해를 입고 0.8초 동안 묶이며 끌려온 우리 영웅은 4초 동안 최대 체력의 10%만큼 보호막을 얻습니다. 타래가 묶이거나 밀려나면 줄이 모두 풀립니다.', aim: 'point', range: 420, size: 200, cd: 86, dmg: 340 },
    ],
  },
  mos: {
    key: 'mos', unitId: 'amos_hero', born: { style: 'tracer', speed: 0 }, name: '모스', role: '자리를 바꾸는 방패', cls: 'bulwark', color: '#8fc8c0',
    blurb: '떨어져 나간 거석문의 문짝을 방패로 드는 파수. 말없이 먼저 나섭니다. 「앞에 선 이」: 반경 170 안의 다른 우리 영웅이 입을 피해의 20%를 모스가 대신 받고, 모스는 그 가운데 50%만 입습니다. 모스의 체력이 30% 아래이면 대신 받지 않습니다.',
    melee: true, hp: 1960, hpUp: 207, atk: 102, atkUp: 9, armor: 46, armorUp: 4.9, speed: 114, range: 80, atkCd: 1.1, lifesteal: 0, splash: 0, body: 15,
    skills: [
      { id: 'rockthrow', icon: 'ms_boulder', name: '돌 던지기', desc: '고른 자리에 바위를 던져, 0.45초 뒤 반경 90 안의 적에게 피해를 주고 0.6초 동안 묶습니다. 바위는 5초 동안 남아 반경 120 안의 우리 영웅이 받는 피해를 10% 줄입니다. 길을 막지는 않습니다.', aim: 'point', range: 300, size: 90, cd: 9, dmg: 125 },
      { id: 'standin', use: 'aid', icon: 'mech_mos', name: '자리 바꾸기', desc: '거리 480 안의 우리 영웅과 자리를 맞바꿉니다. 바뀐 영웅은 최대 체력의 10%를 회복하고, 모스가 선 곳의 반경 130 안에 있는 적은 피해를 입고 0.8초 동안 묶입니다. 짧게 누르면 피해를 입은 우리 영웅 가운데 체력이 가장 낮은 영웅을 고릅니다. 바꿀 영웅이 없으면 쓰이지 않습니다.', aim: 'point', range: 480, size: 130, cd: 16, dmg: 70 },
      { id: 'comeon', use: 'close', icon: 'ms_come', name: '이리 와', desc: '0.2초 뒤 반경 200 안의 적을 불러 1.2초 동안 도발합니다. 도발된 적은 스킬을 쓰지 못하고 모스만 공격합니다. 그동안 모스가 받는 피해는 25% 줄어듭니다.', aim: 'self', range: 200, size: 200, cd: 14, dmg: 0 },
      { id: 'infront', use: 'mass', icon: 'ult_mos', name: '모두의 앞에', desc: '5초 동안 반경 600 안의 다른 우리 영웅이 입을 피해의 50%를 모스가 대신 받고, 그 가운데 50%만 입습니다. 그동안 모스는 아무리 맞아도 쓰러지지 않습니다. 끝날 때 그동안 입은 피해의 50%를 반경 250 안의 적에게 돌려주고 0.8초 동안 묶습니다. 돌려주는 피해는 적힌 피해보다 적지 않고, 그 2.5배를 넘지 않습니다.', aim: 'self', range: 600, size: 250, cd: 90, dmg: 140 },
    ],
  },
  dor: {
    key: 'dor', unitId: 'ador_hero', born: { style: 'tracer', speed: 0 }, name: '도르', role: '대열장', cls: 'bulwark', color: '#7fc4a8',
    blurb: '줄 맞추기를 좋아하고 무를 기르는 돌 농부. 곁에 우리 편이 있어야 강하고, 혼자면 약합니다. 「줄 맞춰 서기」: 반경 190 안에 있는 우리 병사와 영웅 하나마다 받는 피해가 4%씩, 20%까지 줄어듭니다. 둘 이상이면 1초마다 최대 체력의 1.2%를 회복합니다. 병사를 불러내지 않고 길을 걷는 우리 병사와 함께 싸우니, 병사들 곁을 떠나지 마세요.',
    melee: true, hp: 1960, hpUp: 217, atk: 106, atkUp: 9.6, armor: 46, armorUp: 4.9, speed: 114, range: 80, atkCd: 1.05, lifesteal: 0, splash: 0, body: 15,
    skills: [
      { id: 'rowstomp', use: 'close', icon: 'dr_stomp', name: '발 구르기', desc: '0.35초 뒤 땅을 굴러 반경 150 안의 적에게 피해를 주고 2초 동안 40% 느리게 합니다. 줄에 선 우리 편도 함께 발을 굴러, 하나마다 피해가 12%씩 늘어 45%까지 오릅니다.', aim: 'self', range: 150, size: 150, cd: 7, dmg: 165 },
      { id: 'shoulderline', use: 'line', icon: 'mech_dor', name: '어깨 맞대기', desc: '곁의 우리 병사 여섯까지 좌우로 줄을 세워 3초 동안 고른 쪽으로 나아가며 앞의 적을 밀어냅니다. 밀린 적은 한 번 피해를 입습니다. 병사가 많을수록 줄이 넓습니다. 그동안 도르와 줄의 병사는 피해를 25% 덜 입습니다. 괴수와 거수, 포탑, 본진은 밀리지 않습니다. 도르가 묶이거나 밀려나면 멈추고, 0.5초 동안 반대쪽으로 움직여도 멈춥니다. 나아가는 동안에도 다른 스킬은 쓸 수 있습니다.', aim: 'dir', range: 336, size: 180, cd: 14, dmg: 80 },
      { id: 'plowground', icon: 'dr_furrow', name: '이랑 갈기', desc: '0.35초 뒤 고른 쪽으로 땅이 길게 솟아 적에게 피해를 주고 0.85초 동안 띄웁니다. 솟은 땅은 5초 동안 남아 위에 선 적을 30% 느리게 합니다.', aim: 'dir', range: 320, size: 92, cd: 9.5, dmg: 140 },
      { id: 'gatewalk', use: 'mass', icon: 'ult_dor', name: '성문이 걷는다', desc: '0.7초 뒤 앞에서 거대한 돌 성문이 솟아 3초 동안 620을 걸어가며 앞의 적을 밀어냅니다. 다 걸으면 문이 닫히며 반경 160 안의 적에게 큰 피해를 주고 1초 동안 묶습니다. 옆으로 비켜난 적은 밀리지 않고, 괴수와 거수, 포탑, 본진은 밀리지 않습니다.', aim: 'dir', range: 620, size: 210, cd: 78, dmg: 360 },
    ],
  },
  rahun: {
    key: 'rahun', unitId: 'arah_hero', born: { style: 'tracer', speed: 0 }, name: '라훈', role: '멈추지 않는 창', cls: 'hunter', color: '#5fc8ff',
    blurb: '배와 배 사이를 뛰어다니는 급하고 밝은 젊은 전령. 달릴수록 강하지만 몸이 약합니다. 「달리는 기세」: 90만큼 걸을 때마다 기세가 하나씩 여덟까지 쌓이고, 하나마다 공격력이 3% 오릅니다. 1.5초 넘게 멈추면 0.5초마다 하나씩 식고, 묶이거나 발이 묶이면 바로 식기 시작합니다. 가득 차면 다음 평타에서 번개가 반경 200 안의 다른 적 하나에게 튀어 공격력의 50%만큼 피해를 줍니다. 가득 찬 채로 90을 더 걸으면 다시 튑니다.',
    melee: true, hp: 1180, hpUp: 124, atk: 58, atkUp: 5.7, armor: 33, armorUp: 4, speed: 136, range: 98, atkCd: 0.72, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'javelin', icon: 'rh_javelin', name: '투창', desc: '번개를 두른 창을 던져 길 위의 적을 모두 꿰뚫고 2초 동안 30% 느리게 합니다. 영웅을 맞히면 기세가 가득 찹니다.', aim: 'dir', range: 420, size: 50, cd: 8, dmg: 118 },
      { id: 'boltstep', use: 'dash', icon: 'rh_step', name: '번개 걸음', desc: '고른 자리까지 한 걸음에 내달리며 길 위의 적에게 피해를 줍니다. 지나온 길에는 3초 동안 번개가 남아, 그 위의 적은 0.5초마다 처음 피해의 25%를 입고 25% 느려집니다. 발이 묶이면 쓸 수 없습니다.', aim: 'point', range: 330, size: 60, cd: 11, dmg: 88 },
      { id: 'galedash', use: 'buff', icon: 'mech_rahun', name: '질주', desc: '3.5초 동안 이동 속도가 55% 빨라지고 적에게 막히지 않습니다. 스친 적은 피해를 입고 번개가 하나 쌓입니다. 번개는 여덟까지 쌓이고, 같은 적은 0.8초에 한 번만 셉니다. 다시 누르거나 시간이 다 되면 멈추면서 벼락이 쳐, 반경 150 안의 적에게 스친 피해의 160%를 주고 0.6초 동안 묶습니다. 번개 하나마다 벼락이 스친 피해의 45%씩 세집니다. 달리는 동안에도 평타와 다른 스킬을 쓸 수 있습니다.', aim: 'self', range: 150, size: 150, cd: 15, dmg: 36 },
      { id: 'thunderbody', use: 'mass', icon: 'ult_rahun', name: '벼락이 되어', desc: '번개로 흩어져 고른 자리의 반경 300 안에 있는 적 사이를 0.16초마다 열두 번 가로지르며 피해를 줍니다. 그동안 공격받지 않습니다. 맞은 적은 잠깐씩 묶이며, 한 적이 묶이는 시간은 모두 더해 1초까지입니다. 같은 적이 네 번째부터 입는 피해는 절반입니다. 끝나면 고른 자리에 내려앉아 반경 170 안의 적에게 한 번 피해의 2.4배를 줍니다. 질주하다가 쓰면 떠나는 자리에 벼락이 먼저 칩니다.', aim: 'point', range: 420, size: 300, cd: 82, dmg: 42, hits: 13 },
    ],
  },
  irma: {
    key: 'irma', unitId: 'airm_hero', born: { style: 'tracer', speed: 1050, trail: 14 }, name: '이르마', role: '벼락 관측사', cls: 'marksman', color: '#8fd8ff',
    blurb: '사십 년 동안 벼락이 떨어진 자리와 시각을 적어 온 노학자. 피뢰침을 먼저 세우고, 그 곁의 적을 쳐서 벼락을 부릅니다. 멀리서 강하지만 달아나는 스킬이 없습니다. 「벼락 기록」: 이르마의 벼락(피뢰침, 벼락 예고, 방전, 궁극기)에 맞은 적은 6초 동안 이르마에게 입는 피해가 12% 늘어납니다.',
    melee: false, hp: 930, hpUp: 92, atk: 87, atkUp: 8, armor: 23, armorUp: 3, speed: 116, range: 250, atkCd: 1.25, lifesteal: 0, splash: 0, body: 10,
    skills: [
      { id: 'boltrod', icon: 'mech_irma', name: '피뢰침', desc: '고른 자리에 피뢰침을 세웁니다. 20초 동안 서 있고, 둘까지 세울 수 있으며, 더 세우면 오래된 것이 걷힙니다. 피뢰침의 반경 260 안에 있는 적을 이르마가 평타로 칠 때마다 번개가 하나씩 모이고, 벼락 예고와 궁극기의 벼락이 떨어지면 둘씩 모입니다. 여섯이 차면 그 안의 적 하나(영웅부터)에게 0.5초 뒤 벼락이 떨어져 반경 80 안의 적에게 피해를 주고 0.5초 동안 묶습니다. 피뢰침은 길을 막지 않고 부서지지 않습니다.', aim: 'point', range: 380, size: 260, cd: 10, dmg: 115 },
      { id: 'boltcall', icon: 'ir_bolt', name: '벼락 예고', desc: '고른 자리에 1초 뒤 벼락이 떨어져 반경 95 안의 적에게 피해를 주고 0.9초 동안 묶습니다. 떨어진 자리가 피뢰침의 반경 260에 닿으면 그 피뢰침에 번개가 둘 모입니다.', aim: 'point', range: 420, size: 95, cd: 10, dmg: 135 },
      { id: 'discharge', icon: 'ir_burst', name: '방전', desc: '세워 둔 피뢰침마다 0.2초 뒤 반경 180 안의 적에게 피해를 주고 0.5초 동안 묶습니다. 모인 번개 하나마다 그 피뢰침의 피해가 20%씩 늘고, 쓰고 나면 번개는 0부터 다시 모입니다. 두 피뢰침에 겹쳐 맞으면 두 번째 피해는 50%만 들어갑니다. 세워 둔 피뢰침이 없으면 쓸 수 없습니다.', aim: 'self', range: 180, size: 180, cd: 13, dmg: 80 },
      { id: 'skypick', use: 'mass', icon: 'ult_irma', name: '하늘이 고른 자리', desc: '하늘이 어두워지고, 이르마의 반경 620 안에 보이는 적 영웅 가운데 지금 체력이 많은 이부터 0.35초마다 벼락 10개가 떨어집니다. 벼락마다 0.45초 전에 땅에 표시가 뜨고(적이 선 자리와 걸어가는 앞자리에 번갈아), 반경 46 안에 몸이 들어 있는 적에게 피해를 주고 0.3초 동안 묶습니다. 한 영웅은 네 번까지만 맞고, 묶이는 시간은 모두 합쳐 1초를 넘지 않습니다. 고를 영웅이 없으면 남은 벼락은 병사에게 떨어집니다. 포탑과 본진에는 떨어지지 않습니다. 이르마가 쓰러지면 멈춥니다.', aim: 'self', range: 620, size: 620, cd: 95, dmg: 100, hits: 4 },
    ],
  },
};
export const HERO_KEYS = Object.keys(HEROES) as HeroKey[];
/** 앞에 서서 버티는 영웅인가. 컴퓨터의 싸움 방식이 갈리므로 체력 수치로 재지 않는다 (수치를 조금 다듬다가 움직임까지 바뀐다) */
const HOLDS: ReadonlySet<HeroKey> = new Set<HeroKey>(['bran', 'janu', 'oyeon', 'evan', 'maren']);
export const frontline = (k: HeroKey): boolean => HEROES[k].melee || HOLDS.has(k);
