import type { UnitDef } from '../../engine/types';

/**
 * 5.11 15~16장 보스 연전용 뿌리 짐승 다섯.
 * 「붙잡은 손」(holdingHand): 뿌리에 먹힌 큰 심층 짐승 셋이 차례로 우르샤의 촉수를 노린다.
 * 「뿌리 심장」(rootHeart): ① 뿌리 군락의 핵 ② 뿌리에 먹힌 굴의 거수 → ③ 굶주림의 뿌리 심장(cd_rootHeart, corruptedDeep.ts).
 * 모양은 render3d/deepModels.ts 의 미친 무리 모양을 키워 쓰고 등에 뿌리 가시를 단다.
 * 땅 밑 장치(creep·sprout·submerge)는 engine/phase3Rules.ts 가 움직인다.
 */
const BLOOD = '#ff3a2a';
const ROOT = '#2a0c10';
const DEEP = '#4a1418';
const BOSS = ['boss', 'bio', 'heavy', 'armored', 'corrupted'] as const;

const units: UnitDef[] = [
  /* ───────────── 15장 「붙잡은 손」 ───────────── */
  {
    id: 'cd15_maw',
    name: '뿌리 짐승 「턱」',
    description: '뿌리에 먹힌 대턱 거수가 집채보다 커졌습니다. 큰 병기 하나를 물어 장갑째 씹고 잠깐 묶으며, 문 만큼 상처를 메웁니다. 우르샤의 촉수를 향해 곧장 걸어옵니다. 체력 50% 아래에서 더 빨리 씹습니다.',
    side: 'enemy', tags: [...BOSS], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 8200, armor: 5, moveSpeed: 46, attackDamage: 92, attackCooldown: 1.5, attackRange: 130, sightRange: 300, lifesteal: 0.12, targets: ['ground', 'structure'] },
    projectile: { style: 'bullet', speed: 800, color: BLOOD, trailLength: 8, splashRadius: 0, armorPierce: 3, stun: 0.6 },
    visual: { hull: 'hexagon', size: 40, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 90, alloy: 260 },
    phases: [
      { belowHp: 0.5, radio: '「턱」이 미쳐 날뜁니다! 씹는 속도가 빨라졌습니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.25 }] },
    ],
    role: 'front',
  },
  {
    id: 'cd15_bog',
    name: '뿌리 짐승 「진창」',
    description: '썩은 진흙과 뿌리를 몸에 두른 늪 거수. 내리치는 자리 둘레를 진창으로 만들어 병력을 느리게 하고, 몸에서 미친 촉수 유생을 떨궈 냅니다. 체력 66%·33% 아래에서 유생이 더 쏟아집니다.',
    side: 'enemy', tags: [...BOSS], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 9200, armor: 5, moveSpeed: 40, attackDamage: 48, attackCooldown: 1.4, attackRange: 200, sightRange: 300, targets: ['ground', 'structure'] },
    projectile: { style: 'grenade', speed: 520, color: '#5a2a2a', trailLength: 10, splashRadius: 90, slow: { factor: 0.6, duration: 2.5 } },
    visual: { hull: 'hexagon', size: 42, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 100, alloy: 280 },
    spawner: { unitId: 'cd_tendril', count: 2, interval: 12, maxAlive: 8 },
    phases: [
      { belowHp: 0.66, spawnerMul: 1.4, radio: '「진창」의 몸에서 유생이 더 떨어집니다!', modifiers: [] },
      { belowHp: 0.33, spawnerMul: 1.3, radio: '「진창」이 무너지기 직전입니다! 진창 밖에서 쏘십시오.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] },
    ],
    role: 'front',
  },
  {
    id: 'cd15_digger',
    name: '뿌리 짐승 「뚫개」',
    description: '뿌리에 먹힌 굴착 거수. 바위에 막히지 않고, 14초마다 땅속으로 잠겼다가(그동안은 노릴 수 없다) 솟을 때 둘레를 무너뜨립니다. 촉수 바로 곁에서 솟으면 촉수도 다칩니다. 체력 50% 아래에서 더 단단해집니다.',
    side: 'enemy', tags: [...BOSS], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    tunneler: true,
    stats: { maxHp: 10000, armor: 6, moveSpeed: 48, attackDamage: 64, attackCooldown: 1.3, attackRange: 130, sightRange: 280, targets: ['ground', 'structure'] },
    projectile: { style: 'tracer', speed: 0, color: '#ff6a5a', cleave: { radius: 140, arc: 150, delay: 0.3, slam: true } },
    visual: { hull: 'hexagon', size: 40, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 110, alloy: 300 },
    submerge: { every: 14, under: 4, collapse: { radius: 150, damage: 150, warn: 2.5, blockFor: 5 } },
    phases: [
      { belowHp: 0.5, radio: '「뚫개」의 껍질이 굳습니다! 솟은 순간을 노리십시오.', modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.15 }] },
    ],
    role: 'front',
  },

  /* ───────────── 16장 「뿌리 심장」 ───────────── */
  {
    id: 'cd15_core',
    name: '뿌리 군락의 핵',
    description: '심장으로 가는 굵은 뿌리들이 엉켜 굳은 핵. 움직이지 않고, 둘레(420)를 뿌리로 덮으며, 30초마다 그리고 체력 66%·33% 아래에서 뿌리 마디를 내뻗습니다. 다가오는 것을 뿌리 채찍으로 때려 느리게 합니다.',
    side: 'enemy', tags: [...BOSS, 'structure'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 9000, armor: 5, moveSpeed: 0, attackDamage: 40, attackCooldown: 1.3, attackRange: 300, sightRange: 340, lifesteal: 0.1 },
    projectile: { style: 'beam', speed: 2000, color: '#ff4a3a', slow: { factor: 0.7, duration: 1.5 } },
    visual: { hull: 'hexagon', size: 52, color: ROOT },
    bounty: { ether: 120, alloy: 340 },
    creep: { maxRadius: 420, grow: 20, drainPct: 0.02, healPct: 0.02, retract: 6 },
    sprout: { unitId: 'cd_rootNode', count: 2, every: 30, atHp: [0.66, 0.33], range: 480, maxAlive: 4 },
    phases: [
      { belowHp: 0.5, radio: '핵이 뿌리를 더 깊이 박습니다! 채찍이 빨라졌습니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.25 }] },
    ],
    role: 'front',
  },
  {
    id: 'cd15_colossus',
    name: '뿌리에 먹힌 굴의 거수',
    description: '심층족 가운데 가장 큰 굴의 거수였던 것. 몸 곳곳에 뿌리가 박혀 미쳐 버렸습니다. 둘레를 크게 내리쳐 모두 때리고, 몸에서 미친 굴벌레를 쏟아 냅니다. 체력 66%·33% 아래에서 더 사나워집니다.',
    side: 'enemy', tags: [...BOSS], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    tunneler: true,
    stats: { maxHp: 10500, armor: 6, moveSpeed: 40, attackDamage: 80, attackCooldown: 1.6, attackRange: 140, sightRange: 300, targets: ['ground', 'structure'] },
    projectile: { style: 'tracer', speed: 0, color: '#ff6a5a', cleave: { radius: 160, arc: 170, delay: 0.35, slam: true } },
    visual: { hull: 'hexagon', size: 50, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 140, alloy: 400 },
    spawner: { unitId: 'cd_worm', count: 3, interval: 14, maxAlive: 9 },
    phases: [
      { belowHp: 0.66, spawnerMul: 1.3, radio: '거수가 몸부림칩니다! 굴벌레가 더 쏟아집니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.15 }] },
      { belowHp: 0.33, radio: '거수가 쓰러지기 직전입니다! 내리치는 원 밖에서 쏘십시오.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] },
    ],
    role: 'front',
  },
];

export default units;
