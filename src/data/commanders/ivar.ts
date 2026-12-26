import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 이바르 — 서리 기원 (5.109). 칭호 「극야의 등대수」. 영웅형이 아닌 일반형.
 * 정체성: 해가 석 달 뜨지 않는 곳에서 등대를 지킨 사람. 말수가 적고 무뚝뚝한 반말. 차와 날씨 이야기로 마음을 전한다.
 *   "불은 켜 뒀다. 이제 집에 오면 된다."
 *  - 고유 장치 「오로라 드리우기」: 지도를 한 번 누르면 빛의 장막이 선다. 내 공격이 지나면 강해지고, 적의 공격이 지나면 약해지고, 건너는 적은 언다. (규칙은 engine/aurora.ts)
 *  - 패시브 「극야의 눈」: 장막 곁의 내 병력은 더 멀리 쏜다.
 *  - 궁극기 「하늘이 내려앉는 밤」: 여섯 장막이 둘러싼 뒤 하늘이 통째로 내려앉는다.
 * 병력은 등대 사람들: 방파제 파수꾼 · 신호 사수 · 썰매 등대.
 */
const IDS = ['iv_warden', 'iv_signal', 'iv_beacon'];
const MINE: UnitFilter = { unitIds: IDS };
const GREEN = '#7ff0c4';

const commander: CommanderDef = {
  id: 'ivar',
  name: '이바르',
  title: '극야의 등대수',
  origin: '서리',
  description: '“불은 켜 뒀다. 이제 집에 오면 된다.” 해가 석 달 뜨지 않는 바닷가에서 사십 년 동안 등대를 지킨 사람. 지도를 한 번 누르면 오로라를 장막처럼 펼칩니다. 장막 너머로 쏘는 내 공격은 강해지고, 건너오는 적은 그 자리에 얼어붙습니다.',
  themeColor: '#7ff0c4',
  order: 59,
  startingSquad: [{ unitId: 'iv_warden', count: 3 }, { unitId: 'iv_signal', count: 2 }],
  ultimate: {
    name: '하늘이 내려앉는 밤',
    description: '누른 곳(반경 230)을 오로라 여섯 장이 10초 동안 둘러쌉니다. 안의 적은 1초마다 45 피해를 받고 이동 속도가 절반이 되며(보스는 25%), 빠져나가려고 장막을 건너면 1.4초 동안 얼어붙습니다. 장막을 지나는 아군의 공격은 피해가 40% 늘어납니다. 끝나면 하늘이 내려앉아 안의 적이 260 피해를 받고 얼어붙습니다.',
    targeting: { type: 'point', previewRadius: 230 },
    effects: [],
    special: { kind: 'lowSky', radius: 230, duration: 10, dps: 45, burst: 260, freeze: 1.4, boost: 0.4, guard: 0.35 },
    fx: { shake: 0.1, flash: false, particles: 'sparks', color: GREEN },
  },
  mechanic: {
    type: 'aurora',
    name: '오로라 드리우기',
    description: '오로라는 13초마다 1장씩 충전되며, 최대 2장까지 쌓입니다. 버튼을 누른 뒤 지도를 누르면(내 병력이나 거점에서 480 안) 그곳에 길이 280의 빛 장막을 16초 동안 펼칩니다. 장막의 방향은 내 병력과 적 사이를 가로막도록 자동으로 정해집니다. 장막을 지나는 아군의 공격은 피해가 30% 늘고 맞은 적이 느려지며, 장막을 지나는 적의 공격은 피해가 25% 줄어듭니다. 장막에 닿은 적은 40 피해를 받고 1.3초 동안 얼어붙습니다(같은 장막은 6초마다 한 번, 보스는 느려지기만 합니다). 장막은 동시에 3개까지 펼칠 수 있습니다.',
    recharge: 13, maxCharges: 2, maxDistance: 480, length: 280, duration: 16, boost: 0.3, guard: 0.25, damage: 40, freeze: 1.3,
  },
  passive: {
    id: 'iv_nightEye',
    name: '극야의 눈',
    description: '오로라 곁(130)에 있는 이바르의 병력은 사거리가 12% 늘어납니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 장막의 규칙이 바뀐다 (규칙은 engine/aurora.ts, id 로 갈라 넣는다)
    { id: 'iv_docLayer', name: '겹친 하늘 교리', unlockLevel: 6,
      description: '극야의 눈 대신: 공격이 장막을 여러 장 지나면 지난 수만큼 피해가 늘어납니다. 3장을 지나면 90% 늘어납니다.',
      modifiers: [] },
    { id: 'iv_docDrift', name: '밀려가는 빛 교리', unlockLevel: 10,
      description: '극야의 눈 대신: 장막이 적 쪽으로 1초에 20씩 밀려갑니다. 같은 적을 4초마다 다시 얼립니다.',
      modifiers: [] },
    { id: 'iv_docShatter', name: '깨지는 하늘 교리', unlockLevel: 15,
      description: '극야의 눈 대신: 장막이 사라질 때 얼음처럼 깨집니다. 장막 곁(90)의 적은 150 피해를 받고 1.4초 동안 얼어붙습니다. 네 번째 장막을 펼치면 가장 오래된 장막이 바로 깨집니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'iv_warden',
      name: '방파제 파수꾼',
      description: '한 손에 등불, 한 손에 긴 얼음 갈고리를 든 파수꾼. 앞의 적을 찍어 끌어당기듯 후려칩니다. 맷집이 좋습니다.',
      side: 'player',
      tags: ['infantry'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 4.8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 400, armor: 4, moveSpeed: 58, attackDamage: 18, attackCooldown: 0.95, attackRange: 42, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: GREEN, cleave: { radius: 42, arc: 75 } },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'iv_signal',
      name: '신호 사수',
      description: '등대 렌즈를 단 긴 신호총을 쏩니다. 멀리서(245) 한 발씩 무겁게 쏩니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 100, ether: 10 },
      buildTime: 5.2,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 180, armor: 0, moveSpeed: 60, attackDamage: 32, attackCooldown: 1.3, attackRange: 245, sightRange: 310 },
      projectile: { style: 'tracer', speed: 820, color: GREEN, trailLength: 18 },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'iv_beacon',
      name: '썰매 등대',
      description: '썰매 위에 얹은 작은 등대. 빛 덩이를 쏘아 주변(52)을 함께 치고, 곁(160)의 아군 사거리를 8% 늘립니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'armored'],
      cost: { alloy: 220, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 1060, armor: 5, moveSpeed: 48, attackDamage: 58, attackCooldown: 1.7, attackRange: 260, sightRange: 340 },
      projectile: { style: 'shell', speed: 480, color: GREEN, splashRadius: 52 },
      lampAura: { radius: 160, range: 0.08 },
      visual: { hull: 'square', size: 15, locomotion: 'wheels' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'iv_icicle',
      name: '고드름',
      description: '지정한 곳(반경 120)에 커다란 고드름 6개가 차례로 떨어집니다. 떨어질 때마다 주변(60)의 적에게 55 피해를 주고 0.8초 동안 얼립니다(보스는 느려지기만 합니다).',
      cooldown: 20,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 120 },
      effects: [{ kind: 'icicleFall', radius: 120, damage: 55, count: 6, freeze: 0.8 }],
      fx: { shake: 0.06, particles: 'debris', color: '#bfe8ff' },
      glyph: '▼',
    },
    {
      id: 'iv_white',
      name: '하얀 밤',
      description: '지정한 곳(반경 180)을 7초 동안 눈안개로 덮습니다. 안의 적은 앞이 보이지 않아 사거리가 45% 줄고 공격이 25% 느려집니다(보스는 절반만).',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'whiteNight', radius: 180, duration: 7, range: 0.45, slow: 0.25 }],
      fx: { shake: 0, particles: 'sparks', color: '#e8f4ff' },
      glyph: '☁',
    },
    {
      id: 'iv_kettle',
      name: '뜨거운 찻주전자',
      description: '지정한 곳(반경 180)의 아군이 최대 체력의 12%를 회복하고, 느려지거나 멈춘 몸이 바로 풀립니다. 7초 동안 공격 속도도 18% 빨라집니다.',
      cooldown: 24,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 180 },
      effects: [{ kind: 'hotKettle', radius: 180, heal: 0.12, haste: 0.18, duration: 7 }],
      fx: { shake: 0, particles: 'sparks', color: '#ffc58a' },
      glyph: '♨',
    },
  ],
  deputy: {
    passive: {
      id: 'iv_deputyLog',
      name: '사십 년 치 날씨 일지',
      description: '이바르가 바람과 빛을 읽어 줍니다. 모든 병력의 사거리가 5%, 최대 체력이 4% 오릅니다.',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.05 }, { stat: 'maxHp', op: 'mul', value: 0.04 }],
    },
    skill: {
      id: 'iv_deputyKettle',
      name: '뜨거운 찻주전자',
      description: '지정한 곳(반경 170)의 아군이 최대 체력의 10%를 회복하고, 느려지거나 멈춘 몸이 바로 풀립니다. 6초 동안 공격 속도도 14% 빨라집니다.',
      cooldown: 34,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 170 },
      effects: [{ kind: 'hotKettle', radius: 170, heal: 0.1, haste: 0.14, duration: 6 }],
      fx: { shake: 0, particles: 'sparks', color: '#ffc58a' },
      glyph: '♨',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_ivLens',
      name: '갈아 끼운 렌즈',
      description: '이바르의 병력 사거리가 랭크마다 5%, 공격력이 5% 늘어납니다. (이바르 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'attackRange', op: 'mul', value: 0.05, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'iv_signal' }, { type: 'unlockUnit', unitId: 'iv_warden' }, { type: 'unlockSkill', skillId: 'iv_icicle' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['iv_warden'] } }, label: '방파제 파수꾼 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'iv_beacon' }, { type: 'unlockSkill', skillId: 'iv_white' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'iv_kettle' },
      { type: 'skillTweak', skillId: 'iv_icicle', cooldownMul: 0.85, label: '고드름 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['iv_signal'] } }, label: '신호 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['iv_beacon'] } }, label: '썰매 등대 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'iv_white', cooldownMul: 0.8, label: '하얀 밤 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['iv_beacon'] } }, label: '썰매 등대 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '이바르의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'iv_kettle', cooldownMul: 0.8, label: '뜨거운 찻주전자 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['iv_signal'] } }, label: '신호 사수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '이바르의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 이바르의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'iv_white', cooldownMul: 0.75, label: '[극의] 하얀 밤 재사용 -25%' },
    ] },
  ],
};

export default commander;
