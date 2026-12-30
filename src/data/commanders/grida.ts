import type { CommanderDef, UnitFilter } from '../../engine/types';

/**
 * 그리다 — 서리족 여섯째 사령관 (5.35). 칭호 「눈사태 장군」. 영웅형이 아닌 일반형.
 * 정체성: 설산 꼭대기 마을의 노장(50대 여성). 하얀 판금 갑옷에 푸른 표시등, 붉은 갈색 땋은 머리.
 *   목소리가 크고 호탕하다. 평생 눈사태와 함께 살아서, 눈이 어디로 구르는지 누구보다 잘 안다. "산이 나 대신 싸운다."
 *  - 고유 장치 「눈사태」: 25초마다 하나, 둘까지 모아 둔다. 누른 쪽으로 아군 무리 앞에서 눈덩이가 굴러간다(최대 1100).
 *    반지름 40에서 25 굴러갈 때마다 +1(최대 90), 닿은 적 피해 40 → 160. 일반·경량 적은 말려 들어가(최대 6기) 초당 20 피해를 받고,
 *    눈덩이가 멈추거나 부서지면 풀려나며 2초 얼어붙는다. 정예·중장갑은 밀리고, 보스는 눈덩이를 멈춘다. 바위에 부딪히면 냉기 폭발.
 *  - 궁극기 「대눈사태」: 아군 뒤쪽에서 폭 600 눈 벽이 6초 동안 쓸고 나간다(200 피해, 밀려나며 3초 얼어붙음). 끝나면 눈사태 충전 가득.
 * 병력은 설산 마을의 산사람들: 산악 보병 · 서리 투석병 · 설산 거인.
 */
const IDS = ['gd_infantry', 'gd_slinger', 'gd_giant'];
const MINE: UnitFilter = { unitIds: IDS };
const SNOW = '#e8f2ff';
const ICE = '#9fd8ff';
const BLUE = '#5fb8ff';

const commander: CommanderDef = {
  id: 'grida',
  name: '그리다',
  title: '눈사태 장군',
  origin: '서리',
  description: '“산이 나 대신 싸운다!” 설산 꼭대기 마을의 노장. 하얀 판금 갑옷에 붉은 갈색 땋은 머리를 늘어뜨린, 목소리 큰 여장군입니다. 평생 눈사태 곁에서 살아 눈이 어디로 구르는지 누구보다 잘 압니다. 눈덩이를 굴려 적을 말아 넣고, 크게 키울수록 더 세게 부딪힙니다. 산악 보병은 작은 눈덩이를, 설산 거인은 지나가는 눈덩이를 걷어차 더 키웁니다.',
  themeColor: ICE,
  order: 46,
  startingSquad: [{ unitId: 'gd_infantry', count: 4 }, { unitId: 'gd_slinger', count: 1 }],
  ultimate: {
    name: '대눈사태',
    description: '산 하나가 통째로 무너져 내립니다. 지도를 누르면 아군 뒤쪽에서 폭 600의 눈 벽이 그쪽으로 6초 동안 쓸고 나갑니다(약 1000 거리). 닿은 적은 200 피해를 받고(장갑 무시, 보스 절반) 앞으로 밀려나며 3초 얼어붙습니다(보스는 냉기만). 눈 벽이 다 지나가면 눈사태 충전이 바로 가득 찹니다.',
    targeting: { type: 'point', previewRadius: 300, fixed: true },
    effects: [],
    special: { kind: 'avalancheWall', duration: 6, width: 600, dist: 1000, damage: 200, bossMul: 0.5, freeze: 3, push: 120 },
    fx: { shake: 0.35, flash: true, particles: 'smoke', color: SNOW },
  },
  mechanic: {
    type: 'avalanche',
    name: '눈사태',
    description: '눈덩이는 25초마다 1개씩 충전되며, 최대 2개까지 쌓입니다. 버튼을 누른 뒤 지도를 누르면 그쪽에 가장 가까운 내 병력 앞에서 눈덩이가 굴러갑니다(최대 1100, 초당 220). 반경 40에서 시작해 25 굴러갈 때마다 1씩 커지고(최대 90), 닿은 적은 크기에 비례해 40~160 피해를 받습니다. 일반·경량 적은 눈덩이 안에 말려 들어갑니다(6기까지). 말린 적은 움직이지도 공격하지도 못하고 초당 20 피해를 받으며 함께 굴러가다가, 눈덩이가 멈추거나 부서지면 풀려나며 2초 얼어붙습니다. 정예·중장갑은 뒤로 밀리고 냉기에 걸립니다. 보스는 눈덩이를 멈추고 250 × (크기/90) 피해를 받습니다. 바위나 지형에 부딪히면 부서지며 주변(150)에 냉기가 터져 피해 60을 줍니다. 이미 얼어붙은 적을 말면 그 적이 받는 눈덩이 피해가 1.5배입니다.',
    recharge: 25,
    maxCharges: 2,
    reach: 1100,
    speed: 220,
    startRadius: 40,
    growEvery: 25,
    maxRadius: 90,
    damage: 40,
    maxDamage: 160,
    maxHeld: 6,
    heldDps: 20,
    release: 2,
    push: 90,
    bossDamage: 250,
    crashRadius: 150,
    crashDamage: 60,
    frozenMul: 1.5,
  },
  passive: {
    id: 'gd_iceBreak',
    name: '얼음 깨기',
    description: '산사람은 언 땅을 깨는 법을 압니다. 그리다의 병력이 느려지거나 얼어붙은 적을 칠 때 피해가 8% 늘어납니다.',
    modifiers: [{ stat: 'shatter', op: 'add', value: 0.08, filter: MINE }],
  },
  doctrines: [
    // 수정자는 거인 눈덩이의 충전 느려짐뿐: 규칙은 엔진이 눈덩이에 붙인다 (src/engine/gridaDoc.ts)
    { id: 'gd_docMountain', name: '눈 둔덕 교리', unlockLevel: 6,
      description: '얼음 깨기 대신: 눈사태 눈덩이가 멈추거나 부서진 자리에 눈 둔덕이 16초 동안 남습니다(동시에 4개까지, 반경은 눈덩이 크기 + 70). 안의 적은 이동 속도가 45% 느려지고, 안의 내 병력은 받는 피해가 35% 줄어듭니다. 지나가는 눈덩이는 둔덕에서 더 커집니다. 그 대신 눈덩이가 800까지만 굴러갑니다. 가까이 굴려 진지를 쌓으세요.',
      modifiers: [] },
    { id: 'gd_docSling', name: '연쇄 눈사태 교리', unlockLevel: 10,
      description: '얼음 깨기 대신: 눈사태 눈덩이가 150 넘게 굴러간 뒤 멈추거나 부서지면 작은 눈덩이 둘(최대 반경 65, 거리 560, 3기까지 말아 넣음)로 갈라져 계속 굴러갑니다. 바위에 부서지면 양옆으로 튑니다. 그 대신 말렸던 적이 풀려날 때 얼어붙지 않습니다. 쉬지 않고 굴려 몰아붙이세요.',
      modifiers: [] },
    { id: 'gd_docGiant', name: '거인 눈덩이 교리', unlockLevel: 15,
      description: '얼음 깨기 대신: 설산 거인이 7초마다 앞(600 안)의 적 무리 쪽으로 눈덩이를 직접 굴립니다(반경 40 → 80, 거리 700, 4기까지 말아 넣음). 그 대신 산악 보병은 작은 눈덩이를 굴리지 않고, 눈사태 충전이 10% 느립니다. 거인을 앞세우세요.',
      modifiers: [{ stat: 'mechCharge', op: 'mul', value: -0.1 }] },
  ],
  units: [
    {
      id: 'gd_infantry',
      name: '산악 보병',
      description: '눈 덮인 비탈을 오르내리며 자란 마을 청년들. 하얀 판금에 털 깃을 세우고, 얼음 도끼로 앞의 적을 찍습니다. 12초마다 앞의 적 쪽으로 작은 눈덩이(반경 20, 피해 40, 거리 400)를 굴립니다.',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 75, ether: 0 },
      buildTime: 4,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 535, armor: 2, moveSpeed: 66, attackDamage: 25, attackCooldown: 0.85, attackRange: 40, sightRange: 260 },
      projectile: { style: 'tracer', speed: 0, color: ICE },
      snowRoll: { every: 12, radius: 20, damage: 40, range: 400 },
      visual: { hull: 'circle', size: 9, locomotion: 'foot' },
      role: 'front',
    },
    {
      id: 'gd_slinger',
      name: '서리 투석병',
      description: '얼음 덩이를 가죽 끈에 걸어 멀리 던지는 사냥꾼. 맞은 적은 크게 느려집니다(냉기를 남보다 많이 쌓습니다).',
      side: 'player',
      tags: ['infantry', 'light'],
      cost: { alloy: 80, ether: 10 },
      buildTime: 5,
      unlockLevel: 1,
      deployMode: 'factory',
      stats: { maxHp: 330, armor: 0, moveSpeed: 62, attackDamage: 34, attackCooldown: 1.1, attackRange: 240, sightRange: 300, chill: 0.15 },
      projectile: { style: 'shell', speed: 420, color: ICE, arc: true, trailLength: 8 },
      visual: { hull: 'triangle', size: 9, locomotion: 'foot' },
      role: 'back',
    },
    {
      id: 'gd_giant',
      name: '설산 거인',
      description: '하얀 판금과 기계 보조 장비로 몸을 키운 마을의 큰 장사. 큰 망치로 앞의 적들을 한꺼번에 쓸어 칩니다. 곁(150)을 지나는 내 눈덩이를 걷어차 가장 가까운 적 무리 쪽으로 방향을 틀고 크기를 20% 키웁니다(눈덩이마다 한 번). 동시에 3기까지 둘 수 있습니다.',
      side: 'player',
      tags: ['mech', 'heavy', 'armored'],
      cost: { alloy: 210, ether: 40 },
      buildTime: 9,
      unlockLevel: 3,
      deployMode: 'factory',
      maxActive: 3,
      stats: { maxHp: 2635, armor: 4, moveSpeed: 44, attackDamage: 104, attackCooldown: 1.4, attackRange: 60, sightRange: 280 },
      projectile: { style: 'tracer', speed: 0, color: SNOW, cleave: { radius: 70, arc: 70 } },
      snowKick: { radius: 150, grow: 0.2 },
      visual: { hull: 'square', size: 15, locomotion: 'foot' },
      role: 'front',
    },
  ],
  skills: [
    {
      id: 'gd_drift',
      name: '눈더미 쌓기',
      description: '지정한 곳(반경 200)에 15초 동안 눈더미를 쌓습니다. 안의 적은 이동 속도가 20% 느려집니다. 내 눈덩이가 지나가면 반경이 15 커집니다(더미마다 한 번).',
      cooldown: 25,
      etherCost: 20,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 200 },
      effects: [{ kind: 'snowDrift', radius: 200, duration: 15, grow: 15, slow: 0.2 }],
      fx: { shake: 0.04, particles: 'smoke', color: SNOW },
      glyph: '⛰',
    },
    {
      id: 'gd_alarm',
      name: '눈사태 경보',
      description: '“다들 비켜!” 다음에 굴리는 눈덩이가 3개로 갈라져 부채꼴(±20°)로 굴러갑니다. 갈래마다 반경은 최대 60입니다.',
      cooldown: 30,
      etherCost: 20,
      unlockLevel: 3,
      targeting: { type: 'global' },
      effects: [{ kind: 'snowSplit', count: 3, spread: 20, maxRadius: 60 }],
      fx: { shake: 0.03, particles: 'energy', color: BLUE },
      glyph: '⁂',
    },
    {
      id: 'gd_flash',
      name: '급속 동결',
      description: '지금 굴러가는 내 눈덩이가 모두 그 자리에서 터집니다. 주변(180)의 적에게 120 × (크기/90) 피해, 말려 있던 적은 풀려나며 3초 얼어붙습니다.',
      cooldown: 28,
      etherCost: 25,
      unlockLevel: 4,
      targeting: { type: 'global' },
      effects: [{ kind: 'snowBurst', radius: 180, damage: 120, freeze: 3 }],
      fx: { shake: 0.08, flash: true, particles: 'smoke', color: ICE },
      glyph: '❄',
    },
  ],
  deputy: {
    passive: {
      id: 'gd_deputyMarch',
      name: '눈길 행군',
      description: '그리다가 눈길 걷는 법을 일러 줍니다. 모든 병력의 이동 속도가 5%, 최대 체력이 3% 늘어나고, 공격이 맞힌 적을 2초 동안 3% 느리게 합니다.',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.05 }, { stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'chill', op: 'add', value: 0.03 }],
    },
    skill: {
      id: 'gd_deputyRoll',
      name: '작은 눈사태',
      description: '누른 쪽으로, 그곳에 가장 가까운 내 병력 앞에서 눈덩이 하나를 굴립니다(최대 반경 60, 거리 800). 일반·경량 적은 3기까지 말려 들어갔다가 풀려나며 얼어붙습니다.',
      cooldown: 30,
      etherCost: 25,
      unlockLevel: 1,
      targeting: { type: 'point', previewRadius: 60 },
      effects: [{ kind: 'snowLaunch', radius: 60, maxRadius: 60, reach: 800, maxHeld: 3 }],
      fx: { shake: 0.04, particles: 'smoke', color: SNOW },
      glyph: '◎',
    },
  },
  battleUpgrades: [
    {
      id: 'bu_gdFur',
      name: '털 안감',
      description: '그리다의 병력 최대 체력이 단계마다 6%, 공격력이 4% 늘어납니다. (그리다 전용)',
      maxRank: 2,
      costPerRank: [{ alloy: 150, ether: 15 }, { alloy: 250, ether: 30 }],
      researchTime: 12,
      modifiersPerRank: [{ stat: 'maxHp', op: 'mul', value: 0.06, filter: MINE }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: MINE }],
      glyph: '✻',
    },
  ],
  levels: [
    { level: 1, perks: [
      { type: 'unlockUnit', unitId: 'gd_infantry' }, { type: 'unlockUnit', unitId: 'gd_slinger' }, { type: 'unlockSkill', skillId: 'gd_drift' },
    ] },
    { level: 2, perks: [
      { type: 'modifier', modifier: { stat: 'startAlloy', op: 'add', value: 40 }, label: '시작 자재 +40' },
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['gd_infantry'] } }, label: '산악 보병 최대 체력 +10%' },
    ] },
    { level: 3, perks: [
      { type: 'unlockUnit', unitId: 'gd_giant' }, { type: 'unlockSkill', skillId: 'gd_alarm' },
    ] },
    { level: 4, perks: [
      { type: 'unlockSkill', skillId: 'gd_flash' },
      { type: 'skillTweak', skillId: 'gd_drift', cooldownMul: 0.85, label: '눈더미 쌓기 재사용 -15%' },
    ] },
    { level: 5, perks: [
      { type: 'modifier', modifier: { stat: 'startEther', op: 'add', value: 25 }, label: '시작 에테르 +25' },
      { type: 'modifier', modifier: { stat: 'attackRange', op: 'mul', value: 0.08, filter: { unitIds: ['gd_slinger'] } }, label: '서리 투석병 사거리 +8%' },
    ] },
    { level: 6, perks: [
      { type: 'modifier', modifier: { stat: 'maxHp', op: 'mul', value: 0.1, filter: { unitIds: ['gd_giant'] } }, label: '설산 거인 최대 체력 +10%' },
      { type: 'skillTweak', skillId: 'gd_alarm', cooldownMul: 0.8, label: '눈사태 경보 재사용 -20%' },
    ] },
    { level: 7, perks: [
      { type: 'modifier', modifier: { stat: 'unitCost', op: 'mul', value: -0.1, filter: { unitIds: ['gd_giant'] } }, label: '설산 거인 비용 -10%' },
      { type: 'modifier', modifier: { stat: 'armor', op: 'add', value: 1, filter: MINE }, label: '그리다의 병력 장갑 +1' },
    ] },
    { level: 8, perks: [
      { type: 'skillTweak', skillId: 'gd_flash', cooldownMul: 0.8, label: '급속 동결 재사용 -20%' },
      { type: 'modifier', modifier: { stat: 'attackCooldown', op: 'mul', value: -0.07, filter: { unitIds: ['gd_infantry'] } }, label: '산악 보병 공격 속도 +8%' },
    ] },
    { level: 9, perks: [
      { type: 'modifier', modifier: { stat: 'skillCooldown', op: 'mul', value: -0.1 }, label: '모든 스킬 재사용 -10%' },
      { type: 'modifier', modifier: { stat: 'moveSpeed', op: 'mul', value: 0.06, filter: MINE }, label: '그리다의 병력 이동 속도 +6%' },
    ] },
    { level: 10, perks: [
      { type: 'modifier', modifier: { stat: 'attackDamage', op: 'mul', value: 0.06, filter: MINE }, label: '[극의] 그리다의 병력 공격력 +6%' },
      { type: 'skillTweak', skillId: 'gd_drift', cooldownMul: 0.75, label: '[극의] 눈더미 쌓기 재사용 -25%' },
    ] },
  ],
};

export default commander;
