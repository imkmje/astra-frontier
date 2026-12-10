import type { UnitDef } from '../../engine/types';

/**
 * 허기 무리 (4.13, 4장) — 성소 문 너머 얼어붙은 바다 밑에서 올라온 생물. 온기와 생명을 빨아먹는다.
 * 특징(새 적 행동): 흡혈 — 때린 만큼 제 체력을 채운다. 오래 붙어 싸울수록 안 죽는다.
 * → 한 놈씩 빠르게 끊어 내거나, 멀리서 쏘아 붙지 못하게 해야 한다. 냉기로 느리게 하면 덜 맞는다.
 * 3D 외형은 잔향(유령) 모델 틀을 검푸른 몸 + 보랏빛으로 빌려 쓴다 (visual.kit + tone 'void').
 */
const units: UnitDef[] = [
  {
    id: 'en_leech',
    name: '허기 유충',
    description: '바닥을 기어 와 달라붙는 작은 포식자. 빠르고 떼로 몰려오며, 물어뜯은 만큼 회복한다.',
    side: 'enemy',
    tags: ['infantry', 'bio', 'light'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 110, armor: 0, moveSpeed: 92, attackDamage: 10, attackCooldown: 0.6, attackRange: 40, sightRange: 260, lifesteal: 0.6 },
    projectile: { style: 'bullet', speed: 900, color: '#c58bff' },
    visual: { hull: 'diamond', size: 10, color: '#1e1a2e', locomotion: 'foot', kit: 'echo', tone: 'void' },
    bounty: { ether: 1 },
  },
  {
    id: 'en_maw',
    name: '아가리 포식자',
    description: '사람 셋 크기의 턱 달린 짐승. 앞장서 달려들어 크게 물고, 물 때마다 많이 회복한다. 멀리서 녹여라.',
    side: 'enemy',
    tags: ['bio', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 900, armor: 2, moveSpeed: 62, attackDamage: 34, attackCooldown: 1.1, attackRange: 60, sightRange: 280, lifesteal: 0.8 },
    projectile: { style: 'bullet', speed: 900, color: '#d9a8ff' },
    visual: { hull: 'hexagon', size: 18, color: '#1e1a2e', locomotion: 'legs', kit: 'echo', tone: 'void' },
    bounty: { ether: 4, alloy: 12 },
    role: 'front',
  },
  {
    id: 'en_siphon',
    name: '흡열 촉수',
    description: '떠다니며 멀리서 온기를 빨아들이는 촉수 덩어리. 맞은 쪽은 차갑게 식고(느려지고), 촉수는 그만큼 살아난다.',
    side: 'enemy',
    tags: ['bio', 'light'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 260, armor: 0, moveSpeed: 50, attackDamage: 16, attackCooldown: 1.0, attackRange: 240, sightRange: 300, lifesteal: 0.5, chill: 0.1 },
    projectile: { style: 'beam', speed: 2000, color: '#a77bff' },
    visual: { hull: 'capsule', size: 13, color: '#1e1a2e', turret: { length: 10, width: 3 }, locomotion: 'hover', kit: 'echo', tone: 'void' },
    bounty: { ether: 2 },
    role: 'back',
  },
  {
    id: 'en_brood',
    name: '알집 군주',
    description: '거대한 알집을 등에 진 느린 괴물. 싸우는 내내 유충을 낳고, 큰 촉수로 멀리 내려친다.',
    side: 'enemy',
    tags: ['bio', 'heavy', 'armored'],
    cost: { alloy: 0, ether: 0 },
    buildTime: 0,
    unlockLevel: 1,
    stats: { maxHp: 1800, armor: 3, moveSpeed: 30, attackDamage: 40, attackCooldown: 2.2, attackRange: 200, sightRange: 300, lifesteal: 0.4 },
    projectile: { style: 'shell', speed: 420, color: '#b46cff', splashRadius: 40, arc: true, trailLength: 10 },
    visual: { hull: 'hexagon', size: 24, color: '#1a1626', turret: { length: 14, width: 6 }, locomotion: 'legs', kit: 'echo', tone: 'void' },
    bounty: { ether: 6, alloy: 30 },
    spawner: { unitId: 'en_leech', count: 2, interval: 14, maxAlive: 6 },
    role: 'back',
  },
];

export default units;
