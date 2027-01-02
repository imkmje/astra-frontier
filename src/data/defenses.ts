import type { Origin, UnitDef } from '../engine/types';

/**
 * 방어 시설 (0.12.0) — 사령관과 상관없이 누구나 지을 수 있다.
 * 기지나 아군이 가진 지점 근처에만, 동시에 DEFENSE_LIMIT 개까지. 움직이지 않고 다가온 적을 쏜다.
 */
export const defenses: UnitDef[] = [
  {
    id: 'df_turret',
    name: '방어 포탑',
    description: '가까이 온 적을 빠르게 쏘는 기관포 포탑. 짓는 데 6초 걸립니다. 움직일 수 없고, 선택·이동 명령을 받지 않습니다.',
    side: 'player',
    tags: ['structure', 'armored'],
    cost: { alloy: 150, ether: 0 },
    buildTime: 6,
    unlockLevel: 1,
    stats: { maxHp: 900, armor: 4, moveSpeed: 0, attackDamage: 18, attackCooldown: 0.7, attackRange: 280, targets: ['ground', 'structure'], sightRange: 300 },
    projectile: { style: 'tracer', speed: 900, color: '#bfefff', trailLength: 14 },
    visual: { hull: 'hexagon', size: 16, turret: { length: 18, width: 4, barrels: 2 } },
    role: 'front',
  },
  {
    id: 'df_mortar',
    name: '박격 포대',
    description: '멀리서 포탄을 떨어뜨려 뭉친 적을 한꺼번에 때리는 포대. 가까운 적에게는 약하니 포탑과 함께 두세요. 짓는 데 9초 걸립니다.',
    side: 'player',
    tags: ['structure', 'armored'],
    cost: { alloy: 200, ether: 30 },
    buildTime: 9,
    unlockLevel: 1,
    stats: { maxHp: 600, armor: 2, moveSpeed: 0, attackDamage: 40, attackCooldown: 3, attackRange: 440, targets: ['ground', 'structure'], sightRange: 460 },
    projectile: { style: 'shell', speed: 420, color: '#ffd27a', trailLength: 8, splashRadius: 60, arc: true },
    visual: { hull: 'square', size: 15, turret: { length: 16, width: 6 } },
    role: 'back',
  },

  /* ───── 3.28 기원별 방어 시설: 사령관 기원에 따라 [건설] 목록이 바뀐다 ───── */
  // 공생: 스스로 아무는 생체 시설
  {
    id: 'df_thornSpine', name: '가시 촉수',
    description: '땅에서 솟은 촉수가 가까운 적을 찔러 장갑을 녹입니다. 상처를 스스로 메웁니다. 짓는 데 6초 걸립니다.',
    side: 'player', tags: ['structure', 'bio'], cost: { alloy: 140, ether: 0 }, buildTime: 6, unlockLevel: 1,
    stats: { maxHp: 1000, armor: 3, regen: 0.008, moveSpeed: 0, attackDamage: 26, attackCooldown: 0.9, attackRange: 220, targets: ['ground', 'structure'], sightRange: 260 },
    projectile: { style: 'bullet', speed: 700, color: '#b6f07a', trailLength: 6, armorPierce: 3 },
    visual: { hull: 'chevron', size: 16 }, role: 'front',
  },
  {
    id: 'df_sporePod', name: '포자 포대',
    description: '산성 포자 덩어리를 멀리 뱉어 뭉친 적의 장갑을 녹입니다. 스스로 회복합니다. 짓는 데 9초 걸립니다.',
    side: 'player', tags: ['structure', 'bio'], cost: { alloy: 190, ether: 30 }, buildTime: 9, unlockLevel: 1,
    stats: { maxHp: 650, armor: 1, regen: 0.006, moveSpeed: 0, attackDamage: 30, attackCooldown: 2.6, attackRange: 420, targets: ['ground', 'structure'], sightRange: 440 },
    projectile: { style: 'grenade', speed: 380, color: '#9be05a', trailLength: 8, splashRadius: 80, arc: true, armorPierce: 2 },
    visual: { hull: 'circle', size: 15 }, role: 'back',
  },
  // 위상: 맞기 직전 비켜 흘리는 시설
  {
    id: 'df_phasePrism', name: '위상 굴절탑',
    description: '굴절시킨 빛줄기로 적을 바로 꿰뚫습니다. 4초마다 공격 하나를 비켜 흘립니다. 짓는 데 6초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 160, ether: 0 }, buildTime: 6, unlockLevel: 1,
    stats: { maxHp: 750, armor: 3, phaseEvade: 4, moveSpeed: 0, attackDamage: 34, attackCooldown: 1.2, attackRange: 320, targets: ['ground', 'structure'], sightRange: 340 },
    projectile: { style: 'beam', speed: 0, color: '#7ff6ff' },
    visual: { hull: 'diamond', size: 15 }, role: 'front',
  },
  {
    id: 'df_phaseLance', name: '위상 투사기',
    description: '공간을 접어 아주 먼 적 하나에 강한 일격을 꽂습니다. 큰 적에 강하고 떼로 오는 적에 약합니다. 짓는 데 9초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 210, ether: 35 }, buildTime: 9, unlockLevel: 1,
    stats: { maxHp: 550, armor: 2, phaseEvade: 6, moveSpeed: 0, attackDamage: 120, attackCooldown: 3.4, attackRange: 480, targets: ['ground', 'structure'], sightRange: 500 },
    projectile: { style: 'rail', speed: 2400, color: '#a8fbff', trailLength: 30 },
    visual: { hull: 'triangle', size: 15 }, role: 'back',
  },
  // 항성: 빛의 막과 집광
  {
    id: 'df_solarFocus', name: '집광탑',
    description: '모은 햇빛을 굵은 광선으로 쏩니다. 두꺼운 빛의 막(보호막 200)이 먼저 맞아 줍니다. 짓는 데 7초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 170, ether: 0 }, buildTime: 7, unlockLevel: 1,
    stats: { maxHp: 700, armor: 2, maxShield: 200, shieldRegen: 10, moveSpeed: 0, attackDamage: 45, attackCooldown: 1.6, attackRange: 330, targets: ['ground', 'structure'], sightRange: 350 },
    projectile: { style: 'beam', speed: 0, color: '#ffd76a' },
    visual: { hull: 'hexagon', size: 16 }, role: 'front',
  },
  {
    id: 'df_beacon', name: '광휘 등대',
    description: '주변(반경 260) 아군의 공격력을 15% 올려 주는 빛의 등대. 스스로는 약하게만 쏩니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 180, ether: 40 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 800, armor: 2, maxShield: 150, shieldRegen: 8, moveSpeed: 0, attackDamage: 10, attackCooldown: 1, attackRange: 260, targets: ['ground', 'structure'], sightRange: 300 },
    projectile: { style: 'beam', speed: 0, color: '#fff1b8' },
    aura: { id: 'aura_beacon', radius: 260, modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.15 }] },
    visual: { hull: 'square', size: 15 }, role: 'back',
  },
  // 잔향: 쓰러져도 울림이 남는 시설
  {
    id: 'df_resonator', name: '공명 기둥',
    description: '가까운 적 무리에 울림을 터뜨려 한꺼번에 때립니다. 부서지면 큰 잔향 파동이 터집니다. 짓는 데 6초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 150, ether: 0 }, buildTime: 6, unlockLevel: 1,
    stats: { maxHp: 900, armor: 3, echoPulse: 0.6, moveSpeed: 0, attackDamage: 22, attackCooldown: 1.1, attackRange: 210, targets: ['ground', 'structure'], sightRange: 260 },
    projectile: { style: 'tracer', speed: 1000, color: '#c9a8ff', trailLength: 10, splashRadius: 70 },
    visual: { hull: 'capsule', size: 15 }, role: 'front',
  },
  {
    id: 'df_echoBattery', name: '잔향 포대',
    description: '포탄 하나를 쏘면 메아리처럼 세 발로 갈라져 떨어집니다. 부서지면 잔향 파동이 터집니다. 짓는 데 9초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 200, ether: 30 }, buildTime: 9, unlockLevel: 1,
    stats: { maxHp: 600, armor: 2, echoPulse: 0.5, moveSpeed: 0, attackDamage: 18, attackCooldown: 2.8, attackRange: 430, targets: ['ground', 'structure'], sightRange: 450 },
    projectile: { style: 'shell', speed: 420, color: '#d8b8ff', trailLength: 8, splashRadius: 55, arc: true, volley: 3 },
    visual: { hull: 'square', size: 15 }, role: 'back',
  },
  // 고철: 싸고 질기고, 부서지면 자재를 돌려받는 시설
  {
    id: 'df_scrapBulwark', name: '고철 방벽포',
    description: '잔해를 쌓아 만든 두꺼운 방벽에 기관총을 얹었습니다. 싸고 아주 질깁니다. 부서지면 자재 60%를 돌려받습니다. 짓는 데 5초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 110, ether: 0 }, buildTime: 5, unlockLevel: 1,
    stats: { maxHp: 1500, armor: 6, scrapRefund: 0.6, moveSpeed: 0, attackDamage: 14, attackCooldown: 0.8, attackRange: 240, targets: ['ground', 'structure'], sightRange: 280 },
    projectile: { style: 'bullet', speed: 900, color: '#ffb36a', trailLength: 8 },
    visual: { hull: 'square', size: 17 }, role: 'front',
  },
  {
    id: 'df_junkRack', name: '고물 다연장',
    description: '주워 온 로켓 다섯 발을 한꺼번에 퍼붓습니다. 부서지면 자재 50%를 돌려받습니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 170, ether: 20 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 600, armor: 2, scrapRefund: 0.5, moveSpeed: 0, attackDamage: 16, attackCooldown: 3, attackRange: 420, targets: ['ground', 'structure'], sightRange: 440 },
    projectile: { style: 'missile', speed: 520, color: '#ff9a4a', trailLength: 12, splashRadius: 40, volley: 5 },
    visual: { hull: 'chevron', size: 15 }, role: 'back',
  },
  // 서리 (4.9): 쏠 때마다 적을 얼려 묶는 시설
  {
    id: 'df_frostSpire', name: '서리 첨탑',
    description: '얼음 결정을 빠르게 쏘아 가까운 적을 묶습니다. 맞은 적은 냉기로 느려집니다(겹쳐 최대 30%). 짓는 데 6초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 150, ether: 0 }, buildTime: 6, unlockLevel: 1,
    stats: { maxHp: 950, armor: 4, chill: 0.15, moveSpeed: 0, attackDamage: 16, attackCooldown: 0.65, attackRange: 270, targets: ['ground', 'structure'], sightRange: 300 },
    projectile: { style: 'tracer', speed: 900, color: '#dff4ff', trailLength: 14 },
    visual: { hull: 'diamond', size: 16 }, role: 'front',
  },
  {
    id: 'df_hailMortar', name: '우박 포대',
    description: '얼음덩이를 멀리 떨어뜨려 뭉친 적을 한꺼번에 맞히고, 맞은 적 모두를 2.5초 동안 40% 느리게 합니다. 짓는 데 9초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 200, ether: 30 }, buildTime: 9, unlockLevel: 1,
    stats: { maxHp: 600, armor: 2, moveSpeed: 0, attackDamage: 36, attackCooldown: 3, attackRange: 430, targets: ['ground', 'structure'], sightRange: 450 },
    projectile: { style: 'shell', speed: 420, color: '#bfe8ff', trailLength: 8, splashRadius: 60, arc: true, slow: { factor: 0.6, duration: 2.5 } },
    visual: { hull: 'square', size: 15 }, role: 'back',
  },
  // 5.5 심층족: 땅속에 숨어 지나가는 적을 무는 구멍
  {
    id: 'df_burrowMaw', name: '땅굴 아가리',
    description: '땅속에 숨어 있는 커다란 입. 적이 140 안에 와야 보이고, 가까이 지나가는 적을 물어뜯어 잠깐 묶습니다. 짓는 데 6초 걸립니다.',
    side: 'player', tags: ['structure', 'bio'], cost: { alloy: 150, ether: 0 }, buildTime: 6, unlockLevel: 1, stealth: 140,
    stats: { maxHp: 1100, armor: 3, regen: 0.004, moveSpeed: 0, attackDamage: 34, attackCooldown: 1.2, attackRange: 150, targets: ['ground', 'structure'], sightRange: 220 },
    projectile: { style: 'tracer', speed: 0, color: '#d8c25a', cleave: { radius: 150, arc: 70 }, stun: 0.4 },
    visual: { hull: 'circle', size: 17 }, role: 'front',
  },
  {
    id: 'df_acidGeyser', name: '산성 분출구',
    description: '땅속 산성 웅덩이를 멀리 뿜어 올립니다. 맞은 자리 주변의 적이 장갑을 무시한 피해를 입고 2초 동안 25% 느려집니다. 짓는 데 9초 걸립니다.',
    side: 'player', tags: ['structure', 'bio'], cost: { alloy: 200, ether: 30 }, buildTime: 9, unlockLevel: 1,
    stats: { maxHp: 650, armor: 2, regen: 0.004, moveSpeed: 0, attackDamage: 34, attackCooldown: 2.8, attackRange: 420, targets: ['ground', 'structure'], sightRange: 440 },
    projectile: { style: 'shell', speed: 400, color: '#c8e04a', trailLength: 8, splashRadius: 60, arc: true, armorPierce: 2, slow: { factor: 0.75, duration: 2 } },
    visual: { hull: 'hexagon', size: 15 }, role: 'back',
  },
  // 5.9 천인: 흰 도자기와 금테, 푸른 흰빛. 한 적을 끝까지 꿰뚫고 곁의 아군을 지킨다
  {
    id: 'df_judgmentSpire', name: '심판의 첨탑',
    description: '하늘의 빛을 창처럼 모아 적 하나를 꿰뚫습니다. 같은 적을 잇달아 쏠수록 한 발마다 피해가 25%씩 늘어 최대 두 배가 되고, 다른 적으로 바꾸면 처음부터 다시 쌓습니다. 큰 적에 강합니다. 짓는 데 7초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 165, ether: 0 }, buildTime: 7, unlockLevel: 1,
    stats: { maxHp: 800, armor: 3, moveSpeed: 0, attackDamage: 26, attackCooldown: 1.15, attackRange: 320, targets: ['ground', 'structure'], sightRange: 340 },
    projectile: { style: 'beam', speed: 0, color: '#cfe4ff', focusRamp: { step: 0.25, max: 1 } },
    visual: { hull: 'diamond', size: 15 }, role: 'front',
  },
  {
    id: 'df_haloSanctum', name: '후광 성소',
    description: '떠 있는 후광이 주변(반경 240) 아군을 감싸, 받는 피해를 12% 줄이고 초당 최대 체력의 0.6%씩 회복시킵니다. 스스로는 약하게만 쏩니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 180, ether: 40 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 850, armor: 3, moveSpeed: 0, attackDamage: 10, attackCooldown: 1, attackRange: 240, targets: ['ground', 'structure'], sightRange: 280 },
    projectile: { style: 'beam', speed: 0, color: '#e8f2ff' },
    aura: { id: 'aura_haloSanctum', radius: 240, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.12 }, { stat: 'regen', op: 'add', value: 0.006 }] },
    visual: { hull: 'circle', size: 16 }, role: 'back',
  },
  // 5.190 폭풍족: 구리 기둥과 돛대. 번개가 옮겨붙고, 곁의 아군이 바람을 탄다
  {
    id: 'df_boltPillar', name: '번개 기둥',
    description: '구리 줄을 감은 기둥이 번개를 쏩니다. 싸우는 동안 3초마다 전기가 가득 차고, 그때 쏜 번개는 곁(140)의 적 둘에게 피해의 60%로 옮겨붙습니다. 몰려오는 작은 적에게 강합니다. 짓는 데 7초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 160, ether: 0 }, buildTime: 7, unlockLevel: 1,
    stats: { maxHp: 780, armor: 3, moveSpeed: 0, attackDamage: 34, attackCooldown: 1, attackRange: 290, targets: ['ground', 'structure'], sightRange: 330, static: 0.6 },
    projectile: { style: 'beam', speed: 0, color: '#9fdcff' },
    visual: { hull: 'diamond', size: 15 }, role: 'front',
  },
  {
    id: 'df_mastTower', name: '돛대 망루',
    description: '돛을 높이 단 망루입니다. 곁(240)의 아군이 바람을 타 이동 속도가 15%, 공격 속도가 9% 빨라집니다. 스스로는 작살을 쏘아 맞은 적을 1.5초 동안 25% 느리게 합니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 175, ether: 35 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 820, armor: 3, moveSpeed: 0, attackDamage: 18, attackCooldown: 1.2, attackRange: 260, targets: ['ground', 'structure'], sightRange: 320 },
    projectile: { style: 'tracer', speed: 760, color: '#e0a060', slow: { factor: 0.75, duration: 1.5 } },
    aura: { id: 'aura_mastTower', radius: 240, modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.15 }, { stat: 'attackCooldown', op: 'mul', value: -0.08 }] },
    visual: { hull: 'circle', size: 16 }, role: 'back',
  },
  // 5.193 파수대: 돌기둥. 곁에 병력이 모일수록 세진다
  {
    id: 'df_standStone', name: '선돌',
    description: '금빛 문양이 새겨진 돌기둥이 빛줄기를 쏩니다. 곁(110)에 있는 아군 하나마다 공격력이 6% 오르고 받는 피해가 6% 줄어듭니다(다섯까지). 병력과 함께 두면 강합니다. 짓는 데 7초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 160, ether: 0 }, buildTime: 7, unlockLevel: 1,
    stats: { maxHp: 900, armor: 5, moveSpeed: 0, attackDamage: 36, attackCooldown: 1.05, attackRange: 280, targets: ['ground', 'structure'], sightRange: 320, rank: 0.06 },
    projectile: { style: 'beam', speed: 0, color: '#ffd98a' },
    visual: { hull: 'square', size: 15 }, role: 'front',
  },
  {
    id: 'df_oldAltar', name: '옛 제단',
    description: '돌기둥 둘 사이에 금빛 원반이 도는 제단입니다. 곁(240)의 아군은 받는 피해가 8% 줄고 공격력이 6% 오릅니다. 스스로는 멀리(330)까지 돌덩이를 던져 떨어진 곳 주변(48)을 칩니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 185, ether: 35 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 860, armor: 4, moveSpeed: 0, attackDamage: 40, attackCooldown: 2.2, attackRange: 330, targets: ['ground', 'structure'], sightRange: 350 },
    projectile: { style: 'shell', speed: 460, color: '#d8c8a0', splashRadius: 48 },
    aura: { id: 'aura_oldAltar', radius: 240, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.08 }, { stat: 'attackDamage', op: 'mul', value: 0.06 }] },
    visual: { hull: 'circle', size: 16 }, role: 'back',
  },
  // 7.0 물결족: 물을 쏘는 항아리와 물이 넘치는 사발
  {
    id: 'df_tideJar', name: '물살 항아리',
    description: '비스듬히 눕힌 큰 항아리가 물줄기를 쏩니다. 맞은 적은 1.5초 동안 25% 느려집니다. 길목에 두면 적을 오래 붙듭니다. 짓는 데 7초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 160, ether: 0 }, buildTime: 7, unlockLevel: 1,
    stats: { maxHp: 860, armor: 4, moveSpeed: 0, attackDamage: 32, attackCooldown: 0.95, attackRange: 275, targets: ['ground', 'structure'], sightRange: 320 },
    projectile: { style: 'tracer', speed: 720, color: '#a9d9d2', slow: { factor: 0.75, duration: 1.5 } },
    visual: { hull: 'circle', size: 15 }, role: 'front',
  },
  {
    id: 'df_springBowl', name: '샘 사발',
    description: '물이 넘쳐흐르는 세 단 사발입니다. 곁(240)의 아군은 초당 최대 체력의 0.7%를 회복합니다. 스스로는 멀리(320)까지 물덩이를 던져 떨어진 곳 주변(45)을 칩니다. 짓는 데 8초 걸립니다.',
    side: 'player', tags: ['structure', 'armored'], cost: { alloy: 180, ether: 35 }, buildTime: 8, unlockLevel: 1,
    stats: { maxHp: 820, armor: 3, moveSpeed: 0, attackDamage: 38, attackCooldown: 2.1, attackRange: 320, targets: ['ground', 'structure'], sightRange: 340 },
    projectile: { style: 'shell', speed: 470, color: '#a9d9d2', splashRadius: 45 },
    aura: { id: 'aura_springBowl', radius: 240, modifiers: [{ stat: 'regen', op: 'add', value: 0.007 }] },
    visual: { hull: 'circle', size: 16 }, role: 'back',
  },
];

/** (3.28) 기원별 [건설] 목록. 적혀 있지 않은 기원은 강철(기본) 목록 */
export const DEFENSE_SETS: Partial<Record<Origin, string[]>> = {
  강철: ['df_turret', 'df_mortar'],
  공생: ['df_thornSpine', 'df_sporePod'],
  위상: ['df_phasePrism', 'df_phaseLance'],
  항성: ['df_solarFocus', 'df_beacon'],
  잔향: ['df_resonator', 'df_echoBattery'],
  고철: ['df_scrapBulwark', 'df_junkRack'],
  서리: ['df_frostSpire', 'df_hailMortar'],
  심층: ['df_burrowMaw', 'df_acidGeyser'],
  천인: ['df_judgmentSpire', 'df_haloSanctum'],
  폭풍: ['df_boltPillar', 'df_mastTower'],
  파수: ['df_standStone', 'df_oldAltar'],
  물결: ['df_tideJar', 'df_springBowl'],
};
export const defenseIdsFor = (origin: Origin | undefined): string[] => DEFENSE_SETS[origin ?? '강철'] ?? DEFENSE_SETS.강철!;
