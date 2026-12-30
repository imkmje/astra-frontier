import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 누비 — 공생 기원 (5.110). 칭호 「홀씨 배달부」. 영웅형이 아닌 일반형.
 * 정체성: 길이 끊긴 정착지마다 편지와 약을 나르던 우편배달부. 눈밭에서 서로를 살린 어린 군체(홀씨 떼)와 함께 다닌다. 말이 빠르고 밝은 존댓말, 배달 말투.
 *   “받는 분 성함이… 아, 적군이시네요. 착불입니다.”
 *  - 고유 장치 「홀씨 떼」: 떼를 적 위로 보내 꽃가루를 모으고, 아군에게 불러 나눠 준다. (규칙은 engine/flock.ts)
 *  - 패시브 「받는 이 표시」: 홀씨가 묻은 적은 받는 피해가 는다.
 *  - 궁극기 「하늘 가득한 답장」: 온 하늘에서 홀씨가 내리고, 끝에 커다란 홀씨 송이가 핀다.
 * 병력은 우편국 사람들: 우편 방패꾼 · 홀씨 사수 · 홀씨 마차.
 */
const IDS = ['nb_porter', 'nb_blower', 'nb_wagon'];
const MINE: UnitFilter = { unitIds: IDS };
const PEACH = '#ffb59a';

const commander: CommanderDef = {
  id: 'nubi',
  name: '누비',
  title: '홀씨 배달부',
  origin: '공생',
  description: '“받는 분 성함이… 아, 적군이시네요. 착불입니다.” 길이 끊긴 정착지마다 편지와 약을 나르던 우편배달부. 눈밭에서 서로를 살린 어린 군체, 홀씨 떼와 늘 함께 다닙니다. 떼를 적 위로 보내면 꽃가루를 모으고, 아군 곁으로 부르면 모은 것을 나눠 줍니다. 가득 채워서 부르면 한꺼번에 쏟아집니다.',
  themeColor: '#ffb59a',
  order: 60,
  startingSquad: [{ unitId: 'nb_porter', count: 3 }, { unitId: 'nb_blower', count: 2 }],
  ultimate: {
    name: '하늘 가득한 답장',
    description: '누른 곳(반경 250)에 9초 동안 홀씨가 눈처럼 내립니다. 안의 적은 1초마다 42 피해를 받고 30% 느려지며(보스는 15%), 그동안 전장의 모든 아군이 1초마다 최대 체력의 2.4%를 회복합니다. 끝나면 커다란 홀씨 송이가 피어 안의 적이 240 피해를 받고, 홀씨 떼의 꽃가루가 가득 찹니다.',
    targeting: { type: 'point', previewRadius: 250 },
    effects: [],
    special: { kind: 'replySky', radius: 250, duration: 9, dps: 42, heal: 0.024, burst: 240 },
    fx: { shake: 0.08, flash: false, particles: 'sparks', color: PEACH },
  },
  mechanic: {
    type: 'sporeFlock',
    name: '홀씨 떼',
    description: '빛 홀씨 떼(반경 115)가 늘 전장에 떠 있습니다. 버튼을 누른 뒤 지도를 누르면(내 병력이나 거점에서 560 안) 그곳으로 날아갑니다. 적 위에서는 안의 적에게 1초마다 15 피해를 주고 15% 느리게 하며, 준 피해만큼 꽃가루를 모읍니다(600까지). 적이 없는 아군 곁에서는 1초마다 꽃가루 60을 풀어 다친 아군을 회복시킵니다. 가득 찬 떼를 110 넘게 떨어진 아군에게 부르면 한꺼번에 쏟아져, 안의 아군이 최대 체력의 16%를 회복하고 8초 동안 공격력이 20% 오릅니다.',
    maxDistance: 560, speed: 270, radius: 115, dps: 15, slow: 0.15, capacity: 600, heal: 60, burstHeal: 0.16, burstAttack: 0.2, burstSec: 8,
  },
  passive: {
    id: 'nb_mark',
    name: '받는 이 표시',
    description: '홀씨 떼가 지나간 적은 3초 동안 받는 피해가 8% 늘어납니다.',
    modifiers: [],
  },
  doctrines: [
    // 수치가 아니라 떼의 규칙이 바뀐다 (규칙은 engine/flock.ts, id 로 갈라 넣는다)
    { id: 'nb_docTwin', name: '두 갈래 배달 교리', unlockLevel: 6,
      description: '받는 이 표시 대신: 홀씨 떼가 둘로 나뉘어 번갈아 명령을 따릅니다. 한 떼의 피해와 배달 회복은 68%, 담는 꽃가루는 60%입니다.',
      modifiers: [] },
    { id: 'nb_docSeed', name: '남기고 가는 씨앗 교리', unlockLevel: 10,
      description: '받는 이 표시 대신: 홀씨 떼 안에서 쓰러진 적의 자리에 씨앗이 남습니다. 씨앗은 1.2초 뒤에 터져 주변(80)의 적에게 90 피해를 줍니다.',
      modifiers: [] },
    { id: 'nb_docExpress', name: '빠른 등기 교리', unlockLevel: 15,
      description: '받는 이 표시 대신: 홀씨 떼가 60% 빨리 날고, 날아가는 길에 스친 적마다 60 피해를 줍니다(한 번 날 때마다 적 하나에 한 번).',
      modifiers: [] },
  ],
  units: [
    {
      id: 'nb_porter',
      name: '우편 방패꾼',
      description: '왼팔에 군체를 감고 다니는 배달부. 겹겹이 펼친 갑각을 방패 삼아 맨 앞에서 버팁니다. 묵직한 도장 망치로 앞의 적을 내리찍습니다.',
      side: 'player',
      tags: ['infantry', 'bio'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 4.8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 400, armor: 3, moveSpeed: 60, attackDamage: 22, attackCooldown: 1, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: PEACH, cleave: { radius: 40, arc: 80 } },
      visual: { hull: 'circle', size: 9, locomotion: 'legs' },
      role: 'front',
    },
    {
      id: 'nb_blower',
      name: '홀씨 사수',
      description: '등에 업은 군체의 포자를 긴 관으로 불어 쏩니다. 맞은 자리 주변(26)에도 홀씨가 튀어 함께 피해를 줍니다.',
      side: 'player',
      tags: ['infantry', 'light', 'bio'],
      cost: { alloy: 100, ether: 10 },
      buildTime: 5.2,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 175, armor: 0, moveSpeed: 64, attackDamage: 25, attackCooldown: 1, attackRange: 220, sightRange: 300 },
      projectile: { style: 'bullet', speed: 560, color: PEACH, splashRadius: 26 },
      visual: { hull: 'triangle', size: 8, locomotion: 'legs' },
      role: 'back',
    },
    {
      id: 'nb_wagon',
      name: '홀씨 마차',
      description: '우편 가방을 메고 하늘을 떠다니는 커다란 군체. 소포를 멀리 던져 주변(60)을 함께 칩니다. 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['vehicle', 'heavy', 'bio'],
      cost: { alloy: 215, ether: 45 },
      buildTime: 10,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 990, armor: 4, moveSpeed: 54, attackDamage: 57, attackCooldown: 1.8, attackRange: 250, sightRange: 340 },
      projectile: { style: 'shell', speed: 420, color: PEACH, splashRadius: 60 },
      visual: { hull: 'square', size: 14, locomotion: 'hover' },
      role: 'back',
    },
  ],
  skills: [
    {
      id: 'nb_pod',
      name: '씨앗 소포',
      description: '하늘에서 커다란 씨앗 소포가 떨어집니다. 주변(105)의 적에게 150 피해를 주고, 그 자리에 싹이 돋아 5초 동안 1초마다 20 피해를 주며 30% 느리게 합니다(보스는 15%).',
      cooldown: 19,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 105 },
      effects: [{ kind: 'podDrop', radius: 105, damage: 150, duration: 5, dps: 20, slow: 0.3 }],
      fx: { shake: 0.06, particles: 'debris', color: PEACH },
      glyph: '▣',
    },
    {
      id: 'nb_wind',
      name: '순풍',
      description: '지정한 곳(반경 190)의 아군이 7초 동안 이동 속도가 35%, 공격 속도가 14% 오릅니다. 그동안 홀씨 떼는 어디에 있든 40% 빨리 날고 꽃가루를 두 배로 모읍니다.',
      cooldown: 24,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 190 },
      effects: [{ kind: 'tailwind', radius: 190, speed: 0.35, haste: 0.14, duration: 7 }],
      fx: { shake: 0, particles: 'sparks', color: '#cdf3e4' },
      glyph: '≋',
    },
    {
      id: 'nb_sneeze',
      name: '재채기 가루',
      description: '지정한 곳(반경 150)의 적이 가루를 들이마십니다. 1.4초마다 한 번씩 네 번 재채기하며, 할 때마다 16 피해를 받고 0.55초 동안 아무것도 하지 못합니다(보스는 느려지기만 합니다).',
      cooldown: 25,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'sneeze', radius: 150, times: 4, every: 1.4, stun: 0.55, damage: 16 }],
      fx: { shake: 0, particles: 'sparks', color: '#ffe08a' },
      glyph: '✻',
    },
  ],
  deputy: {
    passive: {
      id: 'nb_deputyRoute',
      name: '지름길을 아는 사람',
      description: '누비가 배달하던 길을 알려 줍니다. 모든 병력의 이동 속도가 6%, 최대 체력이 4% 오릅니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'maxHp', op: 'mul', value: 0.04 }],
    },
    skill: {
      id: 'nb_deputyPod',
      name: '씨앗 소포',
      description: '하늘에서 커다란 씨앗 소포가 떨어집니다. 주변(100)의 적에게 130 피해를 주고, 그 자리에 싹이 돋아 4초 동안 1초마다 18 피해를 주며 30% 느리게 합니다(보스는 15%).',
      cooldown: 34,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 100 },
      effects: [{ kind: 'podDrop', radius: 100, damage: 130, duration: 4, dps: 18, slow: 0.3 }],
      fx: { shake: 0.06, particles: 'debris', color: PEACH },
      glyph: '▣',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_nbBag',
      name: '이어 붙인 가방',
      description: '누비의 병력 최대 체력이 랭크마다 8%, 공격력이 5% 늘어납니다. (누비 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.08, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.05, filter: MINE }],
      glyph: '▲',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'nb_blower' }, { type: 'unlockUnit', unitId: 'nb_porter' }, { type: 'unlockSkill', skillId: 'nb_pod' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['nb_porter'] } }, label: '우편 방패꾼 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'nb_wagon' }, { type: 'unlockSkill', skillId: 'nb_wind' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'nb_sneeze' },
      { type: 'skillTweak', skillId: 'nb_pod', cooldownMul: 0.85, label: '씨앗 소포 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['nb_blower'] } }, label: '홀씨 사수 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.08, filter: { unitIds: ['nb_wagon'] } }, label: '홀씨 마차 최대 체력 +8%' },
      { type: 'skillTweak', skillId: 'nb_wind', cooldownMul: 0.8, label: '순풍 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['nb_wagon'] } }, label: '홀씨 마차 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, label: '누비의 병력 최대 체력 +6%' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'nb_sneeze', cooldownMul: 0.8, label: '재채기 가루 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.08, filter: { unitIds: ['nb_blower'] } }, label: '홀씨 사수 공격력 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '누비의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 누비의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'nb_wind', cooldownMul: 0.75, label: '[극의] 순풍 재사용 -25%' },
    ] },
  ],
};

export default commander;
