/**
 * 짧게 눌렀을 때(자동 조준) 얼마나 앞을 내다보나. 스킬마다 누르고 나서 닿기까지 걸리는 시간이 달라, 걷는 적은 그때 서 있을 자리를 노려야 맞는다.
 * 값은 가만히 선 적에게 써서 처음 다친 때를 잰 것이다 (tests/arenaLead.test.ts 가 지금 규칙과 맞는지 본다). 0.9초보다 늦은 것은 0.9 로 자른다: 그 사이 방향을 바꾸기 쉽다.
 * 여기 없는 스킬은 USUAL 을 쓴다. 타마르의 폭풍 전선(stormfront)은 벽이 몇 초에 걸쳐 가므로 걷는 적의 자리를 내다볼 수 없어 적지 않는다. 폭 420 이 대신한다.
 */
export const USUAL = 0.25, MOST = 0.9;
/** 어디에 쓰든 걸리는 시간이 같은 것 */
export const SAME: Readonly<Record<string, number>> = {
  boltstep: 0, thunderbody: 0.23,
  boltcall: 0.9, rockthrow: 0.47, callwind: 0.3, groundstake: 0.25, haulall: 0.6, harpoonrain: 0.5, rubbing: 0.5, gatewalk: 0.9,
  charge: 0, phase: 0, scatter: 0, bloodhunt: 0, foldway: 0, slipcard: 0, unibeam: 0.03, furnace: 0.03, playhand: 0.13, swarmlings: 0.33, analyze: 0.33, fold: 0.37,
  round: 0.37, objection: 0.37, rewound: 0.37, web: 0.37, dirge: 0.37, cutrift: 0.37, chop: 0.37, liftup: 0.37, auroraveil: 0.37, doorbash: 0.4, echoburst: 0.4,
  staffdown: 0.4, pressdown: 0.4, hushword: 0.4, leap: 0.43, dive: 0.43, chains: 0.43, rest: 0.43, vinenet: 0.43, quake: 0.43, thawbreath: 0.43, verdict: 0.47, twinlance: 0.2,
  drag: 0.47, grenade: 0.47, lure: 0.47, evidence: 0.47, coal: 0.47, spore: 0.47, level: 0.47, glacierjail: 0.47, sprayspring: 0.47, lasso: 0.47, toss: 0.47, sun: 0.5,
  icefall: 0.5, overloadwave: 0.5, wail: 0.5, scrapdrop: 0.5, echoshroud: 0.5, endlessmarch: 0.5, cinderfall: 0.5, lullaby: 0.5, icehunt: 0.5, highnoon: 0.5,
  polestar: 0.5, bog: 0.53, drift: 0.53, stasis: 0.53, brood: 0.53, toll: 0.57, company: 0.57, swarm: 0.6, ashfall: 0.6, shards: 0.6, grasp: 0.6, starhammer: 0.6,
  sunflare: 0.6, lightrain: 0.6, volley: 0.6, barrage: 0.6, trap: 0.6, tunnel: 0.6, foldspace: 0.6, timber: 0.6, twelvenoons: 0.6, sunset: 0.6, seedparcel: 0.6, comet: 0.6,
  climb: 0.7, collapse: 0.7, sunray: 0.7, matriarch: 0.7, deadeye: 0.7, wakemount: 0.7, allin: 0.77, acidrain: 0.8, shipsalvo: 0.8, ironrain: 0.83, meteor: 0.9,
  abyss: 0.9, descent: 0.9, orbital: 0.9, podraid: 0.9, citadel: 0.9, sporenade: 0.9, junkfall: 0.9, shockshell: 0.9, twilightguns: 0.9, skyfall: 0.9, skyreply: 0.9, sporecloud: 0.9, scraptitan: 0.9, greattree: 0.9,
};
/** 날아가는 것: 사거리의 40% 와 90% 에 선 적에게 닿기까지 */
export const FLIES: Readonly<Record<string, readonly [number, number]>> = {
  javelin: [0.23, 0.4], plowground: [0.45, 0.63], wave: [0.17, 0.37], throw: [0.13, 0.33], slash: [0.13, 0.33], palm: [0.13, 0.27], icevolley: [0.13, 0.27], flare: [0.1, 0.23], avalanche: [0.37, 0.9], snowwall: [0.67, 0.9], rend: [0.13, 0.27], runaway: [0.5, 0.9], spear: [0.1, 0.23], strafe: [0.5, 0.73], soulcall: [0.67, 0.9], bigwave: [0.23, 0.47], focusfire: [0.2, 0.8], lampsweep: [0.63, 0.7], mirrorcharge: [0.07, 0.23], annotate: [0.33, 0.6],
};
/** 스킬 id 를 사거리의 k 만큼 떨어진 적에게 쓸 때 내다볼 시간(초) */
export function leadOf(id: string, k: number): number {
  const f = FLIES[id]; if (!f) return SAME[id] ?? USUAL;
  return Math.max(0, Math.min(MOST, f[0] + (f[1] - f[0]) * (Math.min(1, k) - 0.4) / 0.5));
}
