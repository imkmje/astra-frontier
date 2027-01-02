/**
 * 5.136 설명 카드에 적는 지금 수치.
 * 정의에 적힌 기본값이 아니라 레벨·연구·업그레이드가 모두 붙은 값을 보여 주고, 달라졌으면 기본값을 곁에 적는다.
 */
import { commanderById, unitById, skillById } from '../data/registry';
import { scaleEffect, scaleSpecialArea } from '../engine/areaScale';
import { heroDefOf, heroState, heroUnit } from '../engine/hero';
import { resolveForUnit, resolveGlobal, resolveUnitStats } from '../engine/stats';
import { skillTweakOf } from '../engine/perks';
import { mechanicOf, rechargeSeconds } from '../engine/mechanics';
import { ultDefOf } from '../engine/ultimate';
import { isDamageUlt, scaleUltEffect, scaleUltSpecial, ultMulOf, ultPowerOf } from '../engine/ultPower';
import type { BattleState, CommanderDef, Effect, SkillDef } from '../engine/types';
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

/** 효과 하나의 피해와 크기. scale 은 레벨 보상으로 오른 세기 */
function effectFacts(e: Effect, scale: number): Array<[label: string, value: string]> {
  const k = (v: number) => n0(v * scale);
  switch (e.kind) {
    case 'damageArea': return [...(e.damage > 0 ? [['피해', k(e.damage)] as [string, string]] : []), ['반경', n0(e.radius)]];
    case 'bombardment': return [['피해', `${k(e.damagePerShell)} × ${e.shells}발`], ['반경', n0(e.spread)]];
    // 짧게 스치는 줄은 다 맞았을 때의 피해, 오래 태우는 줄은 초당 피해
    case 'beam': return [e.duration <= 0.6 ? ['피해', k(e.damagePerSecond * e.duration)] : ['초당 피해', k(e.damagePerSecond)], ['길이 · 폭', `${n0(e.length)} · ${n0(e.width)}`]];
    case 'zone': return [...(e.damagePerTick > 0 ? [['초당 피해', k(e.damagePerTick / e.tickInterval)] as [string, string]] : []), ['반경', n0(e.radius)]];
    case 'barrier': return [['방벽 체력', k(e.hp)], ['반경', n0(e.radius)]];
    case 'heal': return [['회복', k(e.amount)], ...(e.radius ? [['반경', n0(e.radius)] as [string, string]] : [])];
    case 'harpoon': return [['피해', k(e.damage)], ['길이 · 폭', `${n0(e.length)} · ${n0(e.width)}`]];
    case 'cone': return [['피해', k(e.damage)], ['길이', n0(e.range)], ['각도', `좌우 ${n0(e.arc)}도`]];
    case 'whirl': return [['초당 피해', k(e.dps)], ['반경', n0(e.radius)]];
    case 'treeFall': return [['피해', k(e.damage)], ['길이 · 폭', `${n0(e.length)} · ${n0(e.width)}`]];
    case 'tearDreams': return [['피해', k(e.damage)]];
    case 'sneeze': return [['피해', `${k(e.damage)} × ${e.times}번`], ['반경', n0(e.radius)]];
    case 'javelin': return [['피해', k(e.damage)], ['길이', n0(e.length)]];
    case 'boltStep': return [['피해', k(e.damage)], ['거리', n0(e.reach)]];
    case 'goodNews': return [['공격 속도', `+${Math.round(e.haste * 100)}%`], ['반경', n0(e.radius)]];
    case 'comeHere': return [['반경', n0(e.radius)], ['지속', `${e.sec}초`]];
    case 'boulder': return [['피해', k(e.damage)], ['반경', n0(e.radius)]];
    case 'gatherUp': return [['회복', `${Math.round(e.heal * 100)}%`], ['반경', n0(e.radius)]];
    case 'waterFall': return [['피해', n0(e.damage)], ['반경', n0(e.radius)]];
    case 'shallows': return [['느려짐', `${Math.round(e.slow * 100)}%`], ['지속', `${e.sec}초`]];
    case 'brimming': return [['보호막', `${Math.round(e.shield * 100)}%`], ['공격 속도', `+${Math.round(e.speed * 100)}%`]];
    case 'presentArms': return [['피해', n0(e.damage)], ['길이', n0(e.length)]];
    case 'relief': return [['받는 피해', `-${Math.round(e.cut * 100)}%`], ['지속', `${e.sec}초`]];
    case 'blindLight': return [['빗나감', '50%'], ['지속', `${e.sec}초`]];
    case 'coolant': return [['피해', n0(e.damage)], ['느려짐', `${Math.round(e.slow * 100)}% ${e.sec}초`]];
    case 'hatch': return [['벽 체력', n0(e.hp)], ['지속', `${e.sec}초`]];
    case 'callName': return [['회복', `${Math.round(e.heal * 100)}%`], ['인원', `${e.count}기`]];
    case 'shoutOut': return [['피해', `${n0(e.damage)}+${n0(e.echo)}`], ['반경', n0(e.radius)]];
    case 'stillness': return [['공격 못 함', `${e.sec}초`], ['반경', n0(e.radius)]];
    case 'giveBack': return [['돌려주는 피해', `${Math.round(e.share * 100)}%`], ['지속', `${e.sec}초`]];
    case 'underline': return [['받는 피해', `+${Math.round(e.vuln * 100)}%`], ['지속', `${e.sec}초`]];
    case 'exempt': return [['피해 없음', `${e.sec}초`], ['반경', n0(e.radius)]];
    case 'reread': return [['명령문 효과', `${e.mul}배`], ['지속', `${e.sec}초`]];
    case 'rubbing': return [['피해', `${k(e.damage)} · 익힌 적 ${k(e.known)}`], ['반경', n0(e.radius)]];
    case 'notate': return [['받는 피해', `+${Math.round(e.vuln * 100)}%`], ['같은 종류', n0(e.spread)]];
    case 'slabs': return [['보호막', `${Math.round(e.shield * 100)}%`], ['반경', n0(e.radius)]];
    case 'stomp': return [['피해', `${k(e.damage)} + 겹칠 때 ${k(e.per)}`], ['반경', n0(e.radius)]];
    case 'furrow': return [['피해', k(e.damage)], ['길이', n0(e.length)]];
    case 'snack': return [['회복', `${Math.round(e.heal * 100)}%`], ['반경', n0(e.radius)]];
    case 'boltCall': return [['피해', k(e.damage)], ['반경', n0(e.radius)]];
    case 'boltWard': return [['받는 피해', `-${Math.round(e.guard * 100)}%`], ['반경', n0(e.radius)]];
    case 'rodBurst': return [['피해', `${k(e.base)} + 번개당 ${k(e.per)}`], ['반경', n0(e.radius)]];
    case 'harpoonRain': return [['피해', `${k(e.damage)} × ${e.count}개`], ['반경', n0(e.radius)]];
    case 'twister': return [['초당 피해', k(e.dps)], ['반경', n0(e.radius)]];
    case 'icicleFall': return [['피해', `${k(e.damage)} × ${e.count}개`], ['반경', n0(e.radius)]];
    case 'chop': case 'maskToss': case 'lasso': case 'longShot': case 'podDrop': case 'staffFall': case 'volleyFire': case 'gravPress': case 'gravPull':
    case 'noonFlare': case 'whisper': case 'skyFall': case 'starHammer': case 'snowBurst': case 'mirrorFlare': return [['피해', k(e.damage)], ['반경', n0(e.radius)]];
    default: return 'radius' in e && typeof e.radius === 'number' && e.radius > 0 ? [['반경', n0(e.radius)]] : [];
  }
}

/** 스킬의 피해와 크기. 같은 이름은 먼저 나온 효과의 것만 적는다 */
export function skillFacts(sk: SkillDef, scale = 1, area = 1): Fact[] {
  const out = new Map<string, Fact>();
  for (const e of sk.effects) {
    const base = effectFacts(e, 1);
    effectFacts(scaleEffect(e, area), scale).forEach(([label, v], i) => { if (!out.has(label)) out.set(label, fact(label, v, base[i][1])); });
  }
  return [...out.values()];
}

/** 정보 창에 적는 한 줄 ("에테르 25 · 34초 · 피해 80"). 레벨 보상은 넣고, 숙련에 따라 달라지는 크기는 뺀다 */
export function skillLine(sk: SkillDef, c?: CommanderDef, level = 1): string {
  const { cooldownMul, effectScale } = c ? skillTweakOf(c, level, sk.id) : { cooldownMul: 1, effectScale: 1 };
  const power = skillFacts(sk, effectScale).filter(([label]) => /피해|회복|체력/.test(label)).map(([label, v]) => `${label} ${v}`);
  return [`에테르 ${sk.etherCost}`, `${n1(sk.cooldown * cooldownMul)}초`, ...power].join(' · ');
}

/** 지금 전투에서 이 칸의 스킬이 내는 피해와 크기 (레벨·숙련·보상이 붙은 값) */
export function slotFacts(s: BattleState, slot: number): Fact[] {
  const sl = s.skills[slot], sk = skillById.get(sl?.skillId ?? '');
  return sk ? skillFacts(sk, sl.effectScale ?? 1, s.areaMul?.player ?? 1) : [];
}

type Nums = Record<string, unknown>;
const numOf = (o: unknown, k: string): number | undefined => { const v = (o as Nums | undefined)?.[k]; return typeof v === 'number' && v > 0 ? v : undefined; };
const first = <T,>(list: readonly T[], f: (x: T) => number | undefined): number | undefined => { for (const x of list) { const v = f(x); if (v !== undefined) return v; } return undefined; };
/** 숙련으로 반경이 넓어지는 궁극기 규칙 (나머지 규칙의 반경은 늘 같다) */
const GROWS = new Set(['firestorm', 'maelstrom', 'heartbeat']);

/** radius 가 구역이 아니라 떨어지는 한 발의 크기인 규칙: 구역 반경처럼 읽히지 않게 적지 않는다 */
const SHOT_SIZE = new Set(['genesis', 'allIn', 'poleStar', 'wokenPeak']);

/** 5.159 궁극기의 지금 수치: 게이지, 그리고 레벨·장·숙련으로 달라지는 것 (피해는 설명에 적힌 그대로라 다시 적지 않는다) */
export function ultFacts(s: BattleState): Fact[] {
  const ult = ultDefOf(s, 'player'), st = s.ult?.player;
  if (!ult || !st) return [];
  const mul = ultMulOf(s, 'player'), power = ultPowerOf(s, 'player'), area = s.areaMul?.player ?? 1, grow = !isDamageUlt(ult);
  const now = ult.effects.map((e) => scaleEffect(grow ? scaleUltEffect(e, mul, power) : e, area));
  const sp = ult.special, spNow = sp && scaleSpecialArea(grow ? scaleUltSpecial(sp, mul) : sp, area);
  const out: Fact[] = [['게이지', `${Math.floor(Math.min(1, st.charge) * 100)}%`]];
  const add = (label: string, b: number | undefined, n: number | undefined, unit = '') => { if (b !== undefined && n !== undefined) out.push(fact(label, `${unit ? n1(n) : n0(n)}${unit}`, `${unit ? n1(b) : n0(b)}${unit}`)); };
  const size = (e: Effect) => (e.kind === 'bombardment' ? e.spread : e.kind === 'buff' || (e.kind === 'fear' && e.global) ? undefined : numOf(e, 'radius'));
  const wide = (o: typeof sp) => (o?.kind === 'rampage' ? undefined : numOf(o, 'reach')) ?? (o && SHOT_SIZE.has(o.kind) ? undefined : numOf(o, 'radius'));
  const spSize = wide(sp);
  if (spSize !== undefined) add('반경', spSize, sp && GROWS.has(sp.kind) ? spSize * area : wide(spNow));
  else add('반경', first(ult.effects, size), first(now, size));
  const last = (e: Effect) => (e.kind === 'spawnUnits' ? numOf(e, 'life') : numOf(e, 'duration') ?? numOf(e, 'seconds'));
  const spLast = (o: typeof sp) => numOf(o, 'duration') ?? numOf(o, 'seconds') ?? numOf(o, 'life');
  add('지속', spLast(sp) ?? first(ult.effects, last), spLast(spNow) ?? first(now, last), '초');
  const wall = (e: Effect) => (e.kind === 'barrier' ? e.hp : undefined), mend = (e: Effect) => (e.kind === 'heal' ? e.amount : undefined);
  add('방벽 체력', first(ult.effects, wall), first(now, wall));
  add('회복', first(ult.effects, mend), first(now, mend));
  if (ult.effects.some((e) => e.kind === 'spawnUnits')) out.push(fact('부른 병력 세기', `${n2(power)}배`, '1배'));
  return out;
}

/** 5.159 고유 장치의 지금 수치: 연구·숙련·레벨·교리로 달라지는 반경, 충전, 지속 */
export function mechanicFacts(s: BattleState): Fact[] {
  const m = mechanicOf(s), b = commanderById.get(s.loadout.mainCommanderId)?.mechanic;
  if (!m || !b) return [];
  const out: Fact[] = [];
  for (const [label, key, unit] of [['반경', 'radius', ''], ['충전', 'recharge', '초'], ['지속', 'duration', '초']] as const) {
    const n = key === 'recharge' ? rechargeSeconds(s) ?? undefined : numOf(m, key), o = numOf(b, key);
    if (n !== undefined && o !== undefined) out.push(fact(label, `${unit ? n1(n) : n0(n)}${unit}`, `${unit ? n1(o) : n0(o)}${unit}`));
  }
  return out;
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

/** 설명 카드에 지금 수치를 붙인다 */
export const withFacts = <T extends object>(info: T | null, facts: Fact[]): (T & { facts: Fact[] }) | null => (info ? { ...info, facts } : null);
