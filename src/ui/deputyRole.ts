/**
 * 5.193.1 부관 스킬을 쓰임새로 나눈다 (고르는 화면의 거르기 단추).
 * 스킬 하나가 두 갈래에 들 수 있다: 「피해 + 느리게」는 피해와 제압 양쪽.
 * 새 효과를 만들면 여기에 적는다. 빠지면 tests/squadBoard.test.ts 가 알려 준다.
 */
import type { Effect, SkillDef } from '../engine/types';

export type DeputyRole = 'hit' | 'hold' | 'guard' | 'boost';
export const DEPUTY_ROLES: Array<{ id: DeputyRole; label: string }> = [
  { id: 'hit', label: '피해' },
  { id: 'hold', label: '제압' },
  { id: 'guard', label: '보호' },
  { id: 'boost', label: '강화·증원' },
];

const BY_KIND: Partial<Record<Effect['kind'], DeputyRole[]>> = {
  damageArea: ['hit'], bombardment: ['hit'], beam: ['hit'], starHammer: ['hit'], diceThrow: ['hit'], skyFall: ['hit'],
  noonFlare: ['hit'], podDrop: ['hit'], longShot: ['hit'], evidence: ['hit'],
  whisper: ['hit', 'hold'], gravPress: ['hit', 'hold'], treeFall: ['hit', 'hold'], harpoonRain: ['hit', 'hold'],
  boltCall: ['hit', 'hold'], javelin: ['hit', 'hold'], furrow: ['hit', 'hold'], snowLaunch: ['hit', 'hold'],
  freeze: ['hold'], shove: ['hold'], fear: ['hold'], tremor: ['hold'], daze: ['hold'], web: ['hold'], hush: ['hold'],
  maskToss: ['hit', 'hold', 'guard'],
  heal: ['guard'], barrier: ['guard'], equalize: ['guard'], refuge: ['guard'], shedArea: ['guard'], spring: ['guard'],
  hotKettle: ['guard', 'boost'],
  notate: ['hit', 'boost'],
  boulder: ['hit', 'hold'],
  drillOrder: ['boost'], spawnUnits: ['boost'], grantResource: ['boost'], ruSeed: ['boost'], mirrorPlace: ['boost'], mark: ['boost'], underline: ['boost'], shoutOut: ['hit'], relief: ['guard'], waterFall: ['hit'], shallows: ['guard'], brimming: ['boost'], presentArms: ['hit'], blindLight: ['guard'], coolant: ['hit', 'hold'],
};

export function deputyRoles(skill: SkillDef): DeputyRole[] {
  const out = new Set<DeputyRole>();
  for (const e of skill.effects) {
    if (e.kind === 'zone') { if (e.slow) out.add('hold'); if (e.damagePerTick) out.add('hit'); }
    else if (e.kind === 'buff') out.add(e.modifiers.some((m) => m.stat === 'damageTaken' || m.stat === 'maxHp' || m.stat === 'armor') ? 'guard' : 'boost');
    else for (const r of BY_KIND[e.kind] ?? []) out.add(r);
  }
  return DEPUTY_ROLES.map((r) => r.id).filter((r) => out.has(r));
}
