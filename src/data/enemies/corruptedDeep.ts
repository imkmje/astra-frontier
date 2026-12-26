import type { UnitDef } from '../../engine/types';

/**
 * 5.11 미친 심층 무리 · 굶주림의 뿌리 (13~16장, 페이즈 3 「땅 밑」).
 * 굶주림의 뿌리에 먹혀 미쳐 버린 심층족. 모양은 심층족 병력 모델을 그대로 쓰고 색만 핏빛 발광 + 검은 뿌리 줄기로 바꾼다
 * (render3d/deepModels.ts 의 corrupt). 모두 'corrupted' 꼬리표가 있어 뿌리 번짐 위에서 회복한다.
 * 수치는 추천 17~20 레벨 기준 (11~12장 친위대보다 조금 단단하게). 작전마다 enemyBoost 로 더 올린다.
 * 땅 밑 장치(creep·sprout·submerge·pulse)는 engine/phase3Rules.ts 가 움직인다.
 */
const BLOOD = '#ff3a2a';
const ROOT = '#2a0c10';
const DEEP = '#4a1418';

/** 미친 무리 공통: 생체 + 뿌리에 먹힘 */
const CD = ['bio', 'corrupted'] as const;
/** 뿌리 마디·군락이 내는 번짐 */
const NODE_CREEP = { maxRadius: 240, grow: 18, drainPct: 0.02, healPct: 0.025, retract: 4 };

const units: UnitDef[] = [
  /* ───────────── 미친 굴의 무리 (오드라 쪽) ───────────── */
  {
    id: 'cd_worm',
    name: '미친 굴벌레',
    description: '뿌리에 먹혀 미쳐 버린 굴벌레. 떼로 몰려와 물어뜯습니다. 뿌리 번짐 위에서는 상처가 아뭅니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 240, armor: 1, moveSpeed: 88, attackDamage: 14, attackCooldown: 0.5, attackRange: 100, sightRange: 240 },
    projectile: { style: 'bullet', speed: 700, color: BLOOD, trailLength: 6, splashRadius: 0 },
    visual: { hull: 'chevron', size: 8, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 2 },
    role: 'front',
  },
  {
    id: 'cd_spitter',
    name: '미친 산낭 포격충',
    description: '산주머니가 핏빛으로 부푼 포격충. 뒤에서 썩은 산을 뿜어 장갑을 녹이고 곁의 병력에도 튀깁니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 300, armor: 1, moveSpeed: 62, attackDamage: 26, attackCooldown: 1.1, attackRange: 230, sightRange: 280 },
    projectile: { style: 'tracer', speed: 700, color: '#ff5a3a', trailLength: 14, splashRadius: 30, armorPierce: 1 },
    visual: { hull: 'diamond', size: 10, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 3 },
    role: 'back',
  },
  {
    id: 'cd_digger',
    name: '미친 굴착 거수',
    description: '바위를 파고 곧장 밀고 드는 굴착 거수. 단단하고, 바위·절벽에 막히지 않습니다.',
    side: 'enemy', tags: [...CD, 'heavy', 'armored'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    tunneler: true,
    stats: { maxHp: 1400, armor: 4, moveSpeed: 54, attackDamage: 32, attackCooldown: 1.2, attackRange: 120, sightRange: 260, targets: ['ground', 'structure'] },
    projectile: { style: 'grenade', speed: 520, color: BLOOD, trailLength: 8, splashRadius: 40 },
    visual: { hull: 'hexagon', size: 17, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 3, alloy: 10 },
    role: 'front',
  },
  {
    id: 'cd_eggsac',
    name: '미친 알집 운반자',
    description: '핏빛 알집을 잔뜩 진 느린 거구. 싸우지 않지만, 쓰러지면 알집이 터지며 미친 굴벌레 4마리가 쏟아집니다. 멀리서 터뜨리십시오.',
    side: 'enemy', tags: [...CD, 'heavy'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    deathSpawn: { unitId: 'cd_worm', count: 4 },
    stats: { maxHp: 950, armor: 2, moveSpeed: 52, attackDamage: 0, attackCooldown: 1, attackRange: 0, sightRange: 220 },
    projectile: { style: 'bullet', speed: 600, color: BLOOD, trailLength: 0, splashRadius: 0 },
    visual: { hull: 'capsule', size: 15, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 2, alloy: 6 },
    role: 'front',
  },
  {
    id: 'cd_mouth',
    name: '먹힌 굴 입구',
    description: '뿌리가 차지한 심층족의 굴 입구. 미친 굴벌레를 끝없이 토해 냅니다. 부수면 그 길이 막힙니다.',
    side: 'enemy', tags: [...CD, 'structure'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 1600, armor: 3, moveSpeed: 0, attackDamage: 0, attackCooldown: 1, attackRange: 0, sightRange: 260 },
    projectile: { style: 'bullet', speed: 600, color: BLOOD, trailLength: 0 },
    visual: { hull: 'circle', size: 18, color: ROOT },
    bounty: { ether: 4, alloy: 12 },
    spawner: { unitId: 'cd_worm', count: 2, interval: 14, maxAlive: 6 },
    role: 'front',
  },

  /* ───────────── 미친 사냥 무리 (크쉬르 쪽) ───────────── */
  {
    id: 'cd_jaw',
    name: '미친 송곳턱',
    description: '허기를 참지 못하게 된 심층 사냥꾼. 아주 빠르게 달려들어 물어뜯고, 문 만큼 제 상처를 메웁니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 260, armor: 0, moveSpeed: 96, attackDamage: 18, attackCooldown: 0.6, attackRange: 100, sightRange: 260, lifesteal: 0.15 },
    projectile: { style: 'bullet', speed: 760, color: BLOOD, trailLength: 6, splashRadius: 0 },
    visual: { hull: 'chevron', size: 9, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 3 },
    role: 'front',
  },
  {
    id: 'cd_thrower',
    name: '미친 가시 투척꾼',
    description: '검은 뿌리가 등가시 사이로 돋은 투척꾼. 멀리서 터지는 가시를 던집니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 260, armor: 1, moveSpeed: 64, attackDamage: 32, attackCooldown: 1.1, attackRange: 250, sightRange: 290 },
    projectile: { style: 'tracer', speed: 780, color: '#ff6a4a', trailLength: 16, splashRadius: 30 },
    visual: { hull: 'diamond', size: 10, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 3 },
    role: 'back',
  },
  {
    id: 'cd_trapper',
    name: '미친 덫거미',
    description: '끈끈한 실을 쏘아 병력을 0.6초 묶는 납작한 심층 생물. 묶인 사이 무리가 몰려듭니다.',
    side: 'enemy', tags: [...CD, 'heavy'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 560, armor: 2, moveSpeed: 46, attackDamage: 22, attackCooldown: 2.2, attackRange: 160, sightRange: 260 },
    projectile: { style: 'tracer', speed: 700, color: '#ffb0a0', trailLength: 12, splashRadius: 0, stun: 0.6 },
    visual: { hull: 'circle', size: 12, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 2, alloy: 5 },
    role: 'front',
  },
  {
    id: 'cd_maw',
    name: '미친 대턱 거수',
    description: '집채만 한 턱으로 큰 병기 하나를 물어 장갑째 씹고 잠깐 묶습니다. 무리의 앞줄을 이끕니다.',
    side: 'enemy', tags: [...CD, 'heavy', 'armored'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 1800, armor: 4, moveSpeed: 58, attackDamage: 64, attackCooldown: 1.4, attackRange: 120, sightRange: 280, targets: ['ground', 'structure'] },
    projectile: { style: 'bullet', speed: 800, color: BLOOD, trailLength: 8, splashRadius: 0, armorPierce: 2, stun: 0.4 },
    visual: { hull: 'hexagon', size: 20, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 4, alloy: 12 },
    role: 'front',
  },

  /* ───────────── 미친 심해 무리 (우르샤 쪽) ───────────── */
  {
    id: 'cd_tendril',
    name: '미친 촉수 유생',
    description: '휘감듯 때려 맞은 병력을 잠깐 느리게 하는 작은 생물. 무리 지어 다리를 붙잡습니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 210, armor: 0, moveSpeed: 80, attackDamage: 13, attackCooldown: 0.6, attackRange: 110, sightRange: 240 },
    projectile: { style: 'bullet', speed: 700, color: BLOOD, trailLength: 6, splashRadius: 0, slow: { factor: 0.75, duration: 1 } },
    visual: { hull: 'chevron', size: 8, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 2 },
    role: 'front',
  },
  {
    id: 'cd_inker',
    name: '미친 묵액 사출충',
    description: '핏빛이 섞인 먹물을 멀리 뿜습니다. 맞은 자리 주변이 2초 동안 느려집니다.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 270, armor: 1, moveSpeed: 62, attackDamage: 22, attackCooldown: 1.1, attackRange: 240, sightRange: 280 },
    projectile: { style: 'grenade', speed: 560, color: '#6a1a2a', trailLength: 10, splashRadius: 30, slow: { factor: 0.8, duration: 2 } },
    visual: { hull: 'diamond', size: 10, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 1, alloy: 3 },
    role: 'back',
  },
  {
    id: 'cd_bog',
    name: '미친 늪 거수',
    description: '썩은 진흙을 두른 거수. 내리치는 자리 주변이 진창이 되어 병력이 느려집니다.',
    side: 'enemy', tags: [...CD, 'heavy', 'armored'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 1600, armor: 4, moveSpeed: 50, attackDamage: 26, attackCooldown: 1.3, attackRange: 120, sightRange: 260 },
    projectile: { style: 'grenade', speed: 520, color: '#5a2a2a', trailLength: 8, splashRadius: 70, slow: { factor: 0.6, duration: 2 } },
    visual: { hull: 'hexagon', size: 18, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 3, alloy: 10 },
    role: 'front',
  },
  {
    id: 'cd_eye',
    name: '미친 감시안',
    description: '핏발 선 큰 눈 하나가 떠다닙니다. 싸우지 않지만 곁(220)의 미친 무리가 15% 더 세게 칩니다. 먼저 떨어뜨리십시오.',
    side: 'enemy', tags: [...CD, 'light'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    aura: { id: 'cd_eyeAura', radius: 220, modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.15, filter: { tagsAny: ['corrupted'] } }] },
    stats: { maxHp: 340, armor: 1, moveSpeed: 68, attackDamage: 0, attackCooldown: 1, attackRange: 0, sightRange: 420 },
    projectile: { style: 'bullet', speed: 600, color: BLOOD, trailLength: 0, splashRadius: 0 },
    visual: { hull: 'circle', size: 10, color: DEEP, locomotion: 'hover' },
    bounty: { ether: 2, alloy: 4 },
    role: 'back',
  },
  {
    id: 'cd_tentacle',
    name: '먹힌 심연 촉수',
    description: '뿌리가 감아 올린 심연 촉수. 움직이지 않지만 주변을 크게 내리쳐 모두 때리고, 때린 만큼 회복합니다. 멀리서 쏘십시오.',
    side: 'enemy', tags: [...CD, 'heavy'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 1500, armor: 3, moveSpeed: 0, attackDamage: 40, attackCooldown: 1.6, attackRange: 125, sightRange: 230, lifesteal: 0.25 },
    projectile: { style: 'tracer', speed: 0, color: '#ff6a5a', cleave: { radius: 125, arc: 160, delay: 0.25, slam: true } },
    visual: { hull: 'circle', size: 18, color: ROOT, locomotion: 'legs' },
    bounty: { ether: 3, alloy: 9 },
    role: 'front',
  },

  /* ───────────── 뿌리 구조물 ───────────── */
  {
    id: 'cd_rootNode',
    name: '뿌리 마디',
    description: '굶주림의 뿌리가 땅 위로 내민 마디. 주변(240)에 검붉은 뿌리를 번지게 합니다. 그 위의 우리 병력은 초당 최대 체력의 2%를 잃고, 미친 무리는 회복합니다. 부수면 번짐이 서서히 걷힙니다.',
    side: 'enemy', tags: ['corrupted', 'structure', 'bio'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 1100, armor: 3, moveSpeed: 0, attackDamage: 0, attackCooldown: 1, attackRange: 0, sightRange: 200 },
    projectile: { style: 'bullet', speed: 600, color: BLOOD, trailLength: 0 },
    visual: { hull: 'circle', size: 16, color: ROOT },
    bounty: { ether: 3, alloy: 8 },
    creep: NODE_CREEP,
    role: 'front',
  },
  {
    id: 'cd_rootCluster',
    name: '뿌리 군락',
    description: '굵은 뿌리가 엉켜 솟은 큰 마디. 주변(340)을 넓게 덮고, 25초마다 곁에 뿌리 마디를 새로 내뻗습니다(최대 3). 단단합니다.',
    side: 'enemy', tags: ['corrupted', 'structure', 'bio', 'heavy'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 3400, armor: 4, moveSpeed: 0, attackDamage: 0, attackCooldown: 1, attackRange: 0, sightRange: 260 },
    projectile: { style: 'bullet', speed: 600, color: BLOOD, trailLength: 0 },
    visual: { hull: 'hexagon', size: 28, color: ROOT },
    bounty: { ether: 8, alloy: 24 },
    creep: { ...NODE_CREEP, maxRadius: 340, grow: 24 },
    sprout: { unitId: 'cd_rootNode', count: 1, every: 25, range: 360, maxAlive: 3 },
    role: 'front',
  },

  /* ───────────── 보스 넷 ───────────── */
  {
    id: 'cd_swallower',
    name: '뿌리 먹은 굴벌레 「삼킴」',
    description: '굶주림의 뿌리에 먹힌 거대한 굴벌레. 마을 광맥을 갉아먹고 굴 깊은 곳으로 달아납니다. 몇 초마다 땅속으로 잠겨(그동안은 노릴 수 없다) 나아가다, 솟을 때 주변을 무너뜨립니다. 솟은 뒤에는 6초 동안 제자리에서 숨을 고릅니다 — 붉은 원에서 떨어져 있다가 그때 치십시오. 체력 50% 아래에서 더 자주 잠깁니다.',
    side: 'enemy', tags: ['boss', 'bio', 'heavy', 'armored', 'corrupted'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    tunneler: true,
    stats: { maxHp: 9000, armor: 4, moveSpeed: 50, attackDamage: 42, attackCooldown: 1.5, attackRange: 130, sightRange: 260 },
    projectile: { style: 'tracer', speed: 0, color: '#ff6a5a', cleave: { radius: 130, arc: 140, delay: 0.3, slam: true } },
    visual: { hull: 'capsule', size: 46, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 120, alloy: 360 },
    // 5.12: 솟은 뒤 6초 숨 고르기 (느린 공성 병력이 따라잡지 못해 아이언클레드로는 못 깨던 것을 고쳤다)
    submerge: { every: 16, under: 5, rest: 6, collapse: { radius: 150, damage: 160, warn: 2.5, blockFor: 5 } },
    phases: [
      { belowHp: 0.5, radio: '「삼킴」이 몸부림칩니다! 더 깊이, 더 자주 파고듭니다.', modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.1 }] },
    ],
    role: 'front',
  },
  {
    id: 'cd_blackMother',
    name: '미친 굴의 어미 「검은 젖줄」',
    description: '오드라의 자매였던 굴의 어미. 뿌리에 먹혀 핏빛 알집을 낳고 미친 굴벌레를 끝없이 뿜습니다. 체력이 66%·33% 아래로 떨어질 때마다 주변에 뿌리 번짐이 넓어집니다. 새끼를 끊으며 번짐 밖에서 싸우십시오.',
    side: 'enemy', tags: ['boss', 'bio', 'heavy', 'armored', 'corrupted'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 9500, armor: 4, moveSpeed: 26, attackDamage: 40, attackCooldown: 1.6, attackRange: 260, sightRange: 320, targets: ['ground', 'structure'] },
    projectile: { style: 'grenade', speed: 540, color: BLOOD, trailLength: 10, splashRadius: 50, armorPierce: 1 },
    visual: { hull: 'capsule', size: 44, color: DEEP, locomotion: 'legs' },
    bounty: { ether: 130, alloy: 380 },
    spawner: { unitId: 'cd_worm', count: 3, interval: 14, maxAlive: 9 },
    // 14장 조정: 어미 자신도 번짐 위에서 아물어 봇·사람 모두 끝없이 버티던 것을 줄였다 (회복 0.01 → 0.003)
    creep: { maxRadius: 380, grow: 6, drainPct: 0.025, healPct: 0.003, retract: 5, steps: [0.66, 0.33] },
    phases: [
      { belowHp: 0.66, spawnerMul: 1.4, radio: '「검은 젖줄」 둘레로 뿌리가 번집니다! 새끼가 더 쏟아집니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.15 }] },
      { belowHp: 0.33, spawnerMul: 1.3, radio: '어미가 울부짖습니다! 번짐이 넓어졌습니다. 뿌리 밖으로 끌어내십시오.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] },
    ],
    role: 'back',
  },
  {
    id: 'cd_tangle',
    name: '뿌리 군락 「얽힘」',
    description: '움직이지 않는 거대한 뿌리 덤불. 주변(520)을 넓게 뿌리로 덮고, 다가오는 것을 뿌리 채찍으로 때려 느리게 합니다. 30초마다, 그리고 체력이 80·60·40·20% 아래로 떨어질 때마다 뿌리 마디를 사방에 내뻗습니다. 마디를 끊어 번짐을 줄이며 본체를 부수십시오.',
    side: 'enemy', tags: ['boss', 'bio', 'structure', 'heavy', 'armored', 'corrupted'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 12000, armor: 5, moveSpeed: 0, attackDamage: 38, attackCooldown: 1.3, attackRange: 300, sightRange: 340, lifesteal: 0.1 },
    projectile: { style: 'beam', speed: 2000, color: '#ff4a3a', slow: { factor: 0.7, duration: 1.5 } },
    visual: { hull: 'hexagon', size: 60, color: ROOT },
    bounty: { ether: 150, alloy: 420 },
    creep: { maxRadius: 520, grow: 30, drainPct: 0.02, healPct: 0.02, retract: 6 },
    sprout: { unitId: 'cd_rootNode', count: 2, every: 30, atHp: [0.8, 0.6, 0.4, 0.2], range: 560, maxAlive: 8 },
    phases: [
      { belowHp: 0.5, radio: '「얽힘」이 뿌리를 더 깊이 박습니다! 채찍이 빨라졌습니다.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.25 }] },
    ],
    role: 'front',
  },
  {
    id: 'cd_rootHeart',
    name: '굶주림의 뿌리 심장',
    description: '선주의 방을 향해 뻗던 굶주림의 뿌리가 모이는 심장. 움직이지 않고, 주변(500)을 뿌리로 덮으며, 11초마다 크게 부풀어 2.2초 뒤 주변(420)의 병력을 맥동으로 칩니다. 체력 66%·33% 아래에서 뿌리 마디를 내뻗고 맥동이 빨라집니다. 맥동 전에 원 밖으로 물러났다가 다시 붙으십시오.',
    side: 'enemy', tags: ['boss', 'bio', 'structure', 'heavy', 'armored', 'corrupted'], cost: { alloy: 0, ether: 0 }, buildTime: 0, unlockLevel: 1,
    stats: { maxHp: 12000, armor: 6, moveSpeed: 0, attackDamage: 60, attackCooldown: 2.2, attackRange: 380, sightRange: 420, targets: ['ground', 'structure'] },
    projectile: { style: 'shell', speed: 620, color: BLOOD, splashRadius: 60, arc: true, trailLength: 12 },
    visual: { hull: 'circle', size: 70, color: ROOT },
    bounty: { ether: 200, alloy: 600 },
    creep: { maxRadius: 500, grow: 30, drainPct: 0.015, healPct: 0.02, retract: 8 },
    pulse: { every: 11, warn: 2.2, radius: 420, damage: 160 },
    sprout: { unitId: 'cd_rootNode', count: 2, atHp: [0.66, 0.33], range: 640, maxAlive: 6 },
    phases: [
      { belowHp: 0.66, radio: '심장이 뿌리를 사방으로 내뻗습니다! 마디를 끊으십시오.', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.15 }] },
      { belowHp: 0.33, radio: '심장 박동이 빨라집니다! 맥동 사이가 짧아졌습니다. 조금만 더!', modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.2 }] },
    ],
    role: 'front',
  },
];

export default units;
