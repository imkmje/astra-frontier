import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 아우레아 — 천인 기원 두 번째 사령관 (5.15). 칭호 「저울지기」. 영웅형이 아닌 일반형.
 * 정체성: 하늘 너머 성소에서 천칭을 맡은 천인. 엑스마키나가 판결을 집행한다면, 아우레아는 그 판결의 무게를 단다.
 *   흰 도자기 몸에 가는 금 테두리, 눈을 가린 매끈한 가면, 등 뒤에 떠 있는 두 접시의 금빛 천칭.
 *   고요하고 정확하다. 늘 빚과 갚음, 기울기와 평형을 말한다.
 *  - 고유 장치 「천칭」: 내 병력이 받은 피해는 왼쪽 접시, 내 편이 준 피해는 오른쪽 접시에 쌓인다.
 *    가득 찬 접시를 비우면 왼쪽은 아군 회복·보호막, 오른쪽은 가장 무거운 적 셋에게 빛.
 *  - 궁극기 「최후의 저울」: 6초 동안 내 병력이 받은 피해를 모았다가 1.5배로 돌려준다.
 * 병력은 성소에서 함께 내려온 천칭의 종들: 저울추 수호기 · 빛의 서기 · 날개 창기병.
 */
const IDS = ['au_weight', 'au_scribe', 'au_lancer'];
const MINE: UnitFilter = { unitIds: IDS };
const GOLD = '#f0dfa8';
const LIGHT = '#dff1ff';

const commander: CommanderDef = {
  id: 'aurea',
  name: '아우레아',
  title: '저울지기',
  origin: '천인',
  description: '“모든 빚은 갚아진다. 나는 그 무게를 달 뿐.” 하늘 너머 성소에서 천칭을 맡은 천인. 내 병력이 받은 피해와 아군이 준 피해를 두 접시에 달아 두었다가, 접시가 차면 그 무게를 돌려줍니다. 받은 만큼 아군을 고치고, 준 만큼 가장 무거운 적을 칩니다.',
  themeColor: '#d9c8ff',
  order: 36,
  startingSquad: [{ unitId: 'au_scribe', count: 4 }, { unitId: 'au_weight', count: 1 }],
  ultimate: {
    name: '최후의 저울',
    description: '천칭이 하늘 가득 펼쳐집니다. 6초 동안 내 병력이 받는 피해를 모두 접시에 담습니다(피해는 그대로 받습니다). 끝나는 순간 담은 피해의 1.5배를 빛으로 바꿔, 내 병력 곁(280)의 적에게 고르게 나눠 내립니다. 담을 수 있는 피해는 8000까지, 보스에게는 70%만 들어갑니다.',
    targeting: { type: 'global' },
    effects: [],
    special: { kind: 'lastScales', duration: 6, mul: 1.5, reach: 280, cap: 8000, bossMul: 0.7 },
    fx: { shake: 0.25, flash: true, particles: 'energy', color: GOLD },
  },
  mechanic: {
    type: 'scales',
    name: '천칭',
    description: '내 병력이 받은 피해는 왼쪽 접시에, 아군이 준 피해는 오른쪽 접시에 쌓입니다(각각 2600까지). 가득 찬 접시는 버튼을 눌러 비웁니다. 왼쪽: 내 병력 모두 최대 체력의 25%를 회복하고 10% 보호막을 10초 두릅니다. 오른쪽: 최대 체력이 가장 큰 적 셋에게 빛을 내려 각각 피해 600을 줍니다(보스는 70%). 비운 접시는 8초 동안 흔들려 쌓이지 않습니다.',
    capacity: 2600,
    heal: 0.25,
    shield: 0.1,
    shieldSec: 10,
    strike: 600,
    targets: 3,
    bossMul: 0.7,
    rest: 8,
  },
  passive: {
    id: 'au_equity',
    name: '공정한 무게',
    description: '아우레아의 병력의 최대 체력이 6% 늘어납니다.',
    modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }],
  },
  doctrines: [
    // 교리 개편: 수치 대신 천칭을 굴리는 방식이 바뀐다 (규칙은 engine/aurea.ts · aureaDoc.ts, id 로 갈라 넣는다)
    { id: 'au_docLedger', name: '짐 나눠 지기', unlockLevel: 6,
      description: '공정한 무게 대신: 내 병력이 받는 피해의 30%를 곁(170)의 가장 가까운 저울추 수호기가 대신 받습니다(그 수호기 체력이 40% 넘을 때). 대신 진 피해는 왼쪽 접시에 한 번 더 쌓이고, 저울추 수호기의 최대 체력이 25% 늘어납니다. 그 대신 수호기가 다 쓰러지면 아무도 짐을 받아 주지 않습니다.',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.25, filter: { unitIds: ['au_weight'] } }] },
    { id: 'au_docMercy', name: '빚 받아 내기', unlockLevel: 10,
      description: '공정한 무게 대신: 왼쪽 접시를 비우면 회복·보호막 대신, 접시가 차는 동안 내 병력을 친 적들에게 접시 무게의 1.1배를 친 만큼 나눠 빛으로 돌려줍니다(그 적이 준 피해의 1.75배까지, 보스 70%). 많이 친 적일수록 크게 맞습니다.',
      modifiers: [] },
    { id: 'au_docVerdict', name: '무게 싣기', unlockLevel: 15,
      description: '공정한 무게 대신: 천칭 접시를 비울 수 없고(정산만 됩니다), 찬 만큼 내 병력에 실립니다. 오른쪽이 가득 차면 공격력이 30% 늘고, 왼쪽이 가득 차면 받는 피해가 25% 줄어듭니다. 접시는 초마다 4%씩 빠지니 쉬지 않고 싸워야 합니다.',
      modifiers: [] },
  ],
  units: [
    {
      id: 'au_weight',
      name: '저울추 수호기',
      description: '저울추 모양의 무거운 도자기 몸을 앞세운 수호 기계. 앞줄을 막아섭니다. 곁(170)의 아군이 다칠수록(체력이 60% 아래인 아군 1기마다) 받는 피해가 6%씩, 최대 30%까지 줄어듭니다.',
      side: 'player',
      tags: ['mech', 'armored'],
      cost: { alloy: 170, ether: 20 },
      buildTime: 8,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 1250, armor: 3, moveSpeed: 58, attackDamage: 31, attackCooldown: 1.2, attackRange: 50, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 50, arc: 40 } },
      weightGuard: { radius: 170, hurt: 0.6, per: 0.06, max: 0.3 },
      visual: { hull: 'square', size: 11, locomotion: 'hover' },
      role: 'front',
    },
    {
      id: 'au_scribe',
      name: '빛의 서기',
      description: '빛의 깃펜으로 장부를 적는 천인 서기. 멀리서 빛줄기를 쏘고, 쏠 때마다 곁(150)에서 가장 많이 다친 아군 1기의 체력을 8 회복시킵니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 90, ether: 0 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 290, armor: 0, moveSpeed: 64, attackDamage: 20, attackCooldown: 0.9, attackRange: 190, sightRange: 280 },
      projectile: { style: 'beam', speed: 0, color: LIGHT, mend: { amount: 8, radius: 150 } },
      visual: { hull: 'chevron', size: 9, locomotion: 'hover' },
      role: 'back',
    },
    {
      id: 'au_lancer',
      name: '날개 창기병',
      description: '칼날 같은 도자기 날개를 펼친 비행 창기병. 하늘에서 내리꽂혀 긴 창으로 앞을 꿰뚫습니다(창끝 앞의 적 여럿이 함께 맞음).',
      side: 'player',
      tags: ['air', 'mech'],
      cost: { alloy: 190, ether: 50 },
      buildTime: 9,
      unlockLevel: 2,
      deployMode: 'factory',
      stats: { maxHp: 590, armor: 2, moveSpeed: 92, attackDamage: 36, attackCooldown: 1.1, attackRange: 70, sightRange: 300 },
      projectile: { style: 'tracer', speed: 0, color: GOLD, cleave: { radius: 85, arc: 16 } },
      visual: { hull: 'diamond', size: 11, locomotion: 'hover' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'au_shift',
      name: '무게 옮기기',
      description: '지정 구역(160) 안 내 병력의 체력을 고르게 나눕니다. 많이 다친 병력은 멀쩡한 병력에게서 체력을 나눠 받고, 모두가 최대 체력의 6%를 더 회복합니다.',
      cooldown: 26,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 160 },
      effects: [{ kind: 'equalize', radius: 160, bonus: 0.06 }],
      fx: { shake: 0.05, particles: 'energy', color: GOLD },
      glyph: '⚖',
    },
    {
      id: 'au_level',
      name: '공평한 판',
      description: '지정 구역(150) 안 적의 보호막과 이로운 강화를 모두 걷어 냅니다. 8초 동안 그 적들은 보호막이 다시 차지 않고, 받는 피해가 12% 늘며 이동 속도가 30% 느려집니다.',
      cooldown: 30,
      etherCost: 30,
      unlockLevel: 3,
      targeting: { type: 'point', previewRadius: 150 },
      effects: [{ kind: 'strip', radius: 150, duration: 8, damageTaken: 0.12, slow: 0.3 }],
      fx: { shake: 0.1, particles: 'energy', color: LIGHT },
      glyph: '═',
    },
    {
      id: 'au_settle',
      name: '정산',
      description: '천칭에서 더 찬 접시를 가득 차기 전에 미리 비웁니다(30% 이상 찼을 때). 효과는 찬 만큼의 70%입니다. 정산한 접시는 4초만 흔들립니다.',
      cooldown: 40,
      etherCost: 30,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'settle', ratio: 0.7, min: 0.3 }],
      fx: { shake: 0.08, particles: 'energy', color: GOLD },
      glyph: '⚖',
    },
  ],
  deputy: {
    passive: {
      id: 'au_deputyBalance',
      name: '먼 저울',
      description: '모든 아군 병력의 받는 피해가 3% 줄고 공격력이 4% 늘어납니다.',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.03 }, { stat: 'attackDamage', op: 'mul', value: 0.04 }],
    },
    skill: {
      id: 'au_deputyShift',
      name: '무게 옮기기',
      description: '지정 구역(130) 안 내 병력의 체력을 고르게 나누고, 모두 최대 체력의 4%를 더 회복합니다.',
      cooldown: 40,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 130 },
      effects: [{ kind: 'equalize', radius: 130, bonus: 0.04 }],
      fx: { shake: 0.05, particles: 'energy', color: GOLD },
      glyph: '⚖',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_auGilt',
      name: '접시에 금박을',
      description: '아우레아의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (아우레아 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '⚖',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'au_weight' }, { type: 'unlockUnit', unitId: 'au_scribe' }, { type: 'unlockSkill', skillId: 'au_shift' },
    ] },
    { level: 2, perks: [
      { type: 'unlockUnit', unitId: 'au_lancer' },
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
    ] },
    { level: 3, perks: [
      { type: 'unlockSkill', skillId: 'au_level' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['au_weight'] } }, label: '저울추 수호기 최대 체력 +10%' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'au_settle' },
      { type: 'skillTweak', skillId: 'au_shift', effectScale: 1.3, label: '무게 옮기기 추가 회복 +30%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['au_scribe'] } }, label: '빛의 서기 최대 체력 +10%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.1, filter: { unitIds: ['au_lancer'] } }, label: '날개 창기병 공격력 +10%' },
      { type: 'skillTweak', skillId: 'au_level', cooldownMul: 0.8, label: '공평한 판 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['au_weight'] } }, label: '저울추 수호기 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '아우레아의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'au_settle', cooldownMul: 0.8, label: '정산 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'damageTaken', op: 'mul', value: -0.05 }, label: '모든 아군 받는 피해 -5%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '아우레아의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 아우레아의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'au_shift', cooldownMul: 0.75, label: '[극의] 무게 옮기기 재사용 -25%' },
    ] },
  ],
};

export default commander;
