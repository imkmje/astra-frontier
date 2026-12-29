import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 리코 — 고철 기원 여섯째 사령관 (5.101). 칭호 「유랑단 노름꾼」. 영웅형이 아닌 일반형.
 * 정체성: 유랑단의 놀이 마차를 끄는 노름꾼. 제5개척단이 무너지던 날, 리코의 할머니는 피난차 제비뽑기에서 빈 제비를 뽑았고
 *   모르는 사람이 제 제비와 바꿔 주었다. 그래서 리코는 운을 믿지 않는다. 운 나쁜 사람 곁에 누가 서 있느냐를 믿는다. 딴 것은 늘 나눠 준다.
 *  - 고유 장치 「패 돌리기」: 7초마다 여섯 종류 패 가운데 한 장이 저절로 들어온다. 누르면 모두 편다. 많이 모아 펼수록 패마다 세진다.
 *    같은 패가 겹치면 판이 깨진다. (규칙은 engine/cards.ts)
 *  - 궁극기 「올인」: 여섯 패를 한꺼번에 펴고, 큰 주사위 여섯 개가 적 위로 떨어진다.
 * 병력은 놀이 마차 식구: 문지기 덩치 · 패 던지기꾼 · 당첨 전차.
 */
const IDS = ['rk_bouncer', 'rk_dealer', 'rk_slot'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#ffcf5a';
const RED = '#e0523a';
const BONE = '#f0e6cc';

const commander: CommanderDef = {
  id: 'riko',
  name: '리코',
  title: '유랑단 노름꾼',
  origin: '고철',
  description: '“한 장 더? 아니면 지금 펼까? 그게 인생이지.” 유랑단의 놀이 마차를 끄는 노름꾼. 자동으로 들어오는 패를 모았다가 한꺼번에 폅니다. 많이 모을수록 강해지지만, 같은 패가 겹치면 판이 깨집니다. 언제 멈출지 고르는 눈이 곧 실력입니다.',
  themeColor: '#4fd39a',
  order: 51,
  startingSquad: [{ unitId: 'rk_bouncer', count: 3 }, { unitId: 'rk_dealer', count: 2 }],
  ultimate: {
    name: '올인',
    description: '가진 것을 모두 겁니다. 여섯 가지 패를 한꺼번에 펴서(각각 여섯 장 세기) 15초 동안 내 병력 모두를 강하게 하고, 큰 주사위 여섯 개를 적이 몰린 곳에 차례로 떨굽니다. 주사위는 나온 눈 × 55만큼 주변(130)의 적에게 피해를 줍니다(장갑 무시, 보스 절반).',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'allIn', duration: 15, dice: 6, interval: 0.55, radius: 130, perPip: 55, bossMul: 0.5 },
    fx: { shake: 0.25, flash: true, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'hand',
    name: '패 돌리기',
    description: '7초마다 여섯 가지 패(칼·방패·장화·심장·동전·폭탄) 가운데 한 장이 자동으로 들어옵니다. 버튼을 누르면 쥔 패를 모두 폅니다. 패의 효과는 함께 편 장수만큼 커집니다. 세 장을 펴면 각각 세 배가 됩니다. 그러나 같은 패가 겹쳐 들어오면 판이 깨져 쥔 패가 모두 사라집니다. 욕심을 낼지 지금 펼지가 승부입니다. 한 장마다 칼은 공격력을 6% 올리고, 방패는 받는 피해를 4% 줄이고, 장화는 이동·공격 속도를 5% 올립니다(모두 12초). 심장은 체력을 바로 4% 회복시키고, 동전은 자재를 10 주며, 폭탄은 내 병력 곁(160)의 적에게 피해 30을 줍니다.',
    deal: 7, duration: 12, attack: 0.06, guard: 0.04, haste: 0.05, heal: 0.04, coin: 10, bomb: 30, bombRadius: 160, bustKeep: 0.5,
  },
  passive: {
    id: 'rk_breakEven',
    name: '본전치기',
    description: '같은 패가 겹쳐 판이 깨져도 빈손은 아닙니다. 쥐고 있던 패가 절반 세기로 펴집니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 판의 규칙이 바뀐다 (규칙은 engine/cards.ts, id 로 갈라 넣는다)
    { id: 'rk_docHigh', name: '큰판 교리', unlockLevel: 6,
      description: '본전치기 대신: 판돈을 키웁니다. 패를 펼 때 한 장을 더 편 것으로 칩니다(세 장을 펴면 네 장 세기). 그 대신 같은 패가 겹치면 쥔 패가 아무 효과 없이 모두 사라집니다.',
      modifiers: [] },
    { id: 'rk_docPair', name: '쌍패 교리', unlockLevel: 10,
      description: '본전치기 대신: 같은 패가 겹쳐도 판이 깨지지 않고, 겹친 패는 효과가 두 배가 됩니다. 그 대신 네 장이 모이면 자동으로 펴져서 그보다 더 모을 수 없습니다.',
      modifiers: [] },
    { id: 'rk_docQuick', name: '빠른 손 교리', unlockLevel: 15,
      description: '본전치기 대신: 패를 쥐지 않습니다. 한 장 들어올 때마다 두 장 세기로 바로 폅니다. 누를 것도 깨질 것도 없지만, 크게 터지는 판도 없습니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'rk_bouncer',
      name: '문지기 덩치',
      description: '놀이 마차 문을 지키던 덩치. 쇠 장갑 낀 주먹으로 앞의 적을 후려칩니다. 튼튼한 앞줄입니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 70, ether: 0 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 375, armor: 1, moveSpeed: 66, attackDamage: 17, attackCooldown: 0.9, attackRange: 40, sightRange: 250 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 32, arc: 40 } },
      visual: { hull: 'hexagon', size: 10, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'rk_dealer',
      name: '패 던지기꾼',
      description: '날을 세운 쇠 패를 던지는 솜씨꾼. 뒤에서 멀리(230) 빠르게 던집니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 75, ether: 5 },
      buildTime: 4.5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 180, armor: 0, moveSpeed: 64, attackDamage: 15, attackCooldown: 0.65, attackRange: 230, sightRange: 290 },
      projectile: { style: 'tracer', speed: 560, color: BONE, trailLength: 10 },
      visual: { hull: 'triangle', size: 8, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'rk_slot',
      name: '당첨 전차',
      description: '놀이 마차에서 떼어 낸 커다란 당첨 기계에 바퀴와 포를 달았습니다. 쏠 때마다 굴림판이 돌아, 여섯 번에 한 번꼴로 당첨이 나옵니다. 당첨된 포탄은 피해가 세 배이고 자재 4를 돌려줍니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 185, ether: 35 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      stats: { maxHp: 845, armor: 3, moveSpeed: 48, attackDamage: 39, attackCooldown: 1.35, attackRange: 210, sightRange: 280 },
      projectile: { style: 'shell', speed: 480, color: GOLD, splashRadius: 45 },
      jackpot: { chance: 1 / 6, mul: 3, alloy: 4 },
      visual: { hull: 'square', size: 14, locomotion: 'wheels' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'rk_slip',
      name: '밑장 빼기',
      description: '눈속임으로 패를 한 장 더 가져옵니다. 이미 쥔 패와 절대 겹치지 않습니다. 여섯 장을 다 쥐고 있으면 쓸 수 없습니다.',
      cooldown: 24,
      etherCost: 15,
      unlockLevel: 1,
      targeting: { type: 'global' },
      effects: [{ kind: 'cardSlip', count: 1 }],
      fx: { shake: 0.02, particles: 'energy', color: GOLD },
      glyph: '♠',
    },
    {
      id: 'rk_dice',
      name: '주사위 폭탄',
      description: '화약을 채운 주사위 세 개를 던집니다. 각각 떨어진 곳(반경 80)의 적에게 나온 눈 × 32만큼 피해를 줍니다. 세 눈이 모두 같으면 피해가 세 배입니다.',
      cooldown: 22,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 130 },
      effects: [{ kind: 'diceThrow', radius: 80, dice: 3, perPip: 32, allSame: 3, spread: 50, delay: 0.7 }],
      fx: { shake: 0.06, particles: 'debris', color: RED },
      glyph: '⚄',
    },
    {
      id: 'rk_wager',
      name: '판돈 걸기',
      description: '지정한 곳(반경 170)의 적에게 판돈을 겁니다. 10초 동안 받는 피해가 20% 늘고, 그동안 쓰러지면 자재 6을 얻습니다(중장갑 12, 보스 48).',
      cooldown: 32,
      etherCost: 20,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'wager', radius: 170, duration: 10, taken: 0.2, alloy: 6 }],
      fx: { shake: 0.02, particles: 'energy', color: GOLD },
      glyph: '◎',
    },
  ],
  deputy: {
    passive: {
      id: 'rk_deputyShare',
      name: '딴 돈 나누기',
      description: '리코가 딴 것을 나눠 줍니다. 시작 자재가 60 늘어나고, 병력 비용이 2% 쌉니다.',
      modifiers: [{ stat: 'startAlloy', op: 'add', value: 60 }, { stat: 'unitCost', op: 'mul', value: -0.02 }],
    },
    skill: {
      id: 'rk_deputyDice',
      name: '주사위 폭탄',
      description: '화약을 채운 주사위 두 개를 던집니다. 각각 떨어진 곳(반경 75)의 적에게 나온 눈 × 26만큼 피해를 줍니다. 두 눈이 같으면 피해가 두 배입니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 115 },
      effects: [{ kind: 'diceThrow', radius: 75, dice: 2, perPip: 26, allSame: 2, spread: 40, delay: 0.7 }],
      fx: { shake: 0.05, particles: 'debris', color: RED },
      glyph: '⚄',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_rkMarked',
      name: '손때 묻은 패',
      description: '리코의 병력 공격력이 랭크마다 6%, 최대 체력이 4% 늘어납니다. (리코 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, { stat: 'maxHp', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '♣',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'rk_bouncer' }, { type: 'unlockUnit', unitId: 'rk_dealer' }, { type: 'unlockSkill', skillId: 'rk_slip' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['rk_bouncer'] } }, label: '문지기 덩치 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'rk_slot' }, { type: 'unlockSkill', skillId: 'rk_dice' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'rk_wager' },
      { type: 'skillTweak', skillId: 'rk_slip', cooldownMul: 0.85, label: '밑장 빼기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['rk_dealer'] } }, label: '패 던지기꾼 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['rk_slot'] } }, label: '당첨 전차 공격력 +8%' },
      { type: 'skillTweak', skillId: 'rk_dice', cooldownMul: 0.8, label: '주사위 폭탄 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['rk_slot'] } }, label: '당첨 전차 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '리코의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'rk_wager', cooldownMul: 0.8, label: '판돈 걸기 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['rk_bouncer'] } }, label: '문지기 덩치 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '리코의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 리코의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'rk_slip', cooldownMul: 0.75, label: '[극의] 밑장 빼기 재사용 -25%' },
    ] },
  ],
};

export default commander;
