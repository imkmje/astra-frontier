/**
 * 5.136 설명 카드에 적는 지금 수치.
 * 정의에 적힌 기본값이 아니라 레벨·연구·업그레이드가 모두 붙은 값을 보여 주고, 달라졌으면 기본값을 곁에 적는다.
 */
import { unitById, skillById } from '../data/registry';
import { heroDefOf, heroState, heroUnit } from '../engine/hero';
import { resolveForUnit, resolveGlobal, resolveUnitStats } from '../engine/stats';
import type { BattleState } from '../engine/types';
import { modText } from './effectSummary';

export type Fact = [label: string, value: string, base?: string];

const n0 = (v: number) => `${Math.round(v)}`;
const n1 = (v: number) => `${Math.round(v * 10) / 10}`;
const n2 = (v: number) => `${Math.round(v * 100) / 100}`;
/** 지금 값과 기본값의 글이 다를 때만 기본값을 곁에 둔다 */
const fact = (label: string, now: string, base: string): Fact => (now === base ? [label, now] : [label, now, base]);

export function unitFacts(s: BattleState, id: string): Fact[] {
  const u = unitById.get(id);
  if (!u) return [];
  const b = u.stats, st = resolveUnitStats(u, s.modifiers.player, 0).stats;
  const shield = (x: typeof b) => (x.maxShield ? ` + 보호막 ${n0(x.maxShield)}` : '');
  const build = u.buildTime * resolveForUnit('buildTime', 1, s.modifiers.player, u);
  return [
    fact('체력', n0(st.maxHp) + shield(st), n0(b.maxHp) + shield(b)),
    fact('방어', n1(st.armor), n1(b.armor)),
    st.healPerSecond
      ? fact('회복', `초당 ${n1(st.healPerSecond)}`, `초당 ${n1(b.healPerSecond ?? 0)}`)
      : fact('공격', `${n1(st.attackDamage)} / ${n2(st.attackCooldown)}초`, `${n1(b.attackDamage)} / ${n2(b.attackCooldown)}초`),
    fact('사거리', n0(st.attackRange), n0(b.attackRange)),
    fact('생산', `${n1(build)}초`, `${n1(u.buildTime)}초`),
  ];
}

/** 스킬을 다시 쓰기까지 걸리는 시간 (연구·교리로 줄어든 값) */
export function skillCooldownFact(s: BattleState, slot: number): Fact {
  const sl = s.skills[slot], sk = skillById.get(sl?.skillId ?? '');
  const base = sk?.cooldown ?? 0;
  return fact('재사용', `${n1(base * (sl?.cooldownMul ?? 1) * resolveGlobal('skillCooldown', 1, s.modifiers.player))}초`, `${n1(base)}초`);
}

/** 전장에 직접 나온 사령관의 설명 카드 */
export function heroInfo(s: BattleState): { title: string; body: string; how: string; facts: Fact[] } | null {
  const def = heroDefOf(s), st = heroState(s);
  if (!def || !st) return null;
  const h = heroUnit(s), nm = def.callName ?? '거신', next = def.rankKills[st.rank];
  const facts: Fact[] = h ? [
    ['체력', `${n0(h.hp)} / ${n0(h.stats.maxHp)}`],
    ['공격', `${n1(h.stats.attackDamage)} / ${n2(h.stats.attackCooldown)}초`],
    ['방어', n1(h.stats.armor)],
    ['사거리', n0(h.stats.attackRange)],
  ] : [];
  facts.push(['단계', `${st.rank}단계`]);
  facts.push(['전과', next !== undefined ? `${n1(Math.floor(st.xp * 10) / 10)} / ${next}점` : `${Math.floor(st.xp)}점 (최고 단계)`]);
  const grow = (def.evolve ?? []).map((e) => `「${e.name}」(${e.atTier === 2 ? 3 : 5}단계): ${e.description}`).join('\n');
  return {
    title: def.unit.name,
    body: `전장에서 직접 싸우는 사령관입니다. 주력 스킬은 ${nm} 곁에서만 쓸 수 있습니다. 쓰러지면 잠시 뒤 기지에서 다시 나옵니다.\n`
      + `적을 직접 잡으면 전과를 1점(정예 3점, 보스 8점) 얻고, 곁에서 아군이 잡으면 그 3분의 1을 얻습니다. 전과가 차면 단계가 오릅니다. 한 단계마다 ${def.perRank.map(modText).join(', ')}.`
      + (grow ? `\n${grow}` : ''),
    how: `단추를 누르면 화면이 ${nm}에게로 옮겨 가고, ${nm}만 골라집니다.`,
    facts,
  };
}
