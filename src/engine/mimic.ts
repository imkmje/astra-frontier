/**
 * 6.2 아나포라 (망령, 대답하는 산울림).
 * - 고유 장치 「따라 하기」(mimic): 전장에서 마지막에 쓰인 스킬(내 것 · 부관 것 · AI 아군 것)을 듣고 기억했다가, 누른 곳에서 더 약하게 다시 일으킨다.
 *   아직 들은 것이 없으면 제 「외침」을 따라 한다. 따라 한 스킬은 다시 듣지 않는다.
 *   따라 하지 못하는 것: 궁극기 · 고유 장치 · 판 전체에 거는 스킬 · 영웅의 몸에서 나오는 스킬 · 그 사령관의 장치를 만지는 스킬(OWN). 병력을 부르는 스킬은 수를 절반으로.
 * - 패시브 「메아리 셈」: 스킬이 쓰일 때마다 병력의 공격이 빨라진다 (다섯 겹).
 * - 교리 (패시브 대신): 또렷한 메아리(clear) · 긴 메아리(long) · 제 목소리(own).
 * - 스킬: 외침(shoutOut) · 고요(stillness) · 맞받아치기(giveBack). 궁극기 「골짜기의 합창」(valleyChoir): 들은 스킬 넷이 차례로.
 * - 병력: 빈 종루는 맞으면 곁의 적을 울리고, 먼 골짜기의 소리는 떨어진 자리에서 한 번 더 울린다 (projectile.again).
 * 무작위를 쓰지 않는다.
 */
import { skillById, unitById } from '../data/roster';
import { planSkill } from './autoplay';
import { scaleEffect } from './areaScale';
import { damageArea, damageUnit, dist2, type BattleCtx } from './combat';
import { startEffect } from './effects';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import { ULT_BOSS_MUL } from './ultPower';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, HeardSkill, MechanicOwner, MimicFx, MimicState, ProjectileState, SkillDef, SkillTargeting, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type MimicMech = Extract<CommanderMechanic, { type: 'mimic' }>;
type ChoirRun = Extract<UltRun, { kind: 'valleyChoir' }>;
const OWNERS: readonly MechanicOwner[] = ['player', 'allyAI'];

/** 기억하는 서로 다른 스킬 수 (궁극기가 부르는 수) */
export const KEEP = 4;
/** 메아리 셈: 한 겹의 공격 속도 · 남는 시간 · 최대 겹 */
export const COUNT = { haste: 0.04, sec: 8, max: 5 };
/** 교리. power·recharge 는 기본 장치(60%, 22초)에 견준 값으로 쓰므로 숙련도 함께 붙는다 */
export const CLEAR = { power: 0.9, recharge: 34 };
export const LONG = { power: 0.4, gap: 1.6 };
export const OWN_VOICE = { power: 0.75, recharge: 18 };
const BASE = { power: 0.6, recharge: 22 };
/** 빈 종루가 맞았을 때의 울림 */
export const TOLL = { damage: 14, radius: 75, every: 1.2 };
const BELFRY = 'an_belfry', FALLBACK = 'an_shout', KEY = 'mimicCount';

/** 그 사령관의 장치나 몸을 만지는 효과라 남이 따라 할 수 없는 것 */
const OWN = new Set<Effect['kind']>(['grantResource', 'mechCharge', 'round', 'settle', 'tunnelRecall', 'maskReady', 'cardSlip', 'starMove', 'starShower', 'layerSwap', 'overlap', 'forgeShare', 'reread', 'windDial', 'ventStoke', 'warmSteam',
  'snowSplit', 'snowBurst', 'smokeRoll', 'boltStep', 'chop', 'axeRoar', 'whirl', 'comeHere', 'gatherUp', 'rescue', 'lure', 'rodBurst', 'goodNews', 'ruFertilize', 'ruTransplant', 'huskBurst', 'mirrorFlare', 'mirrorPolish', 'nerveSpur', 'cocoonWrap', 'tearDreams', 'maskToss', 'harpoon', 'cone', 'huskWall', 'shedArea', 'mirrorPlace', 'ruSeed', 'snowLaunch', 'evidence', 'quench']);
/** 세기(scale)를 스스로 읽지 않는 효과: 피해와 시간을 직접 줄여서 부른다 */
const STIFF = new Set<Effect['kind']>(['freeze', 'shove', 'crescendo', 'skyFall', 'diceThrow', 'starHammer', 'snowDrift', 'glare', 'ruSnare', 'refuge', 'banish', 'tremor']);
const SOFT_KEYS = ['damage', 'seconds', 'sec', 'duration', 'stun', 'hp', 'heal', 'bossSec', 'distance', 'perPip', 'allSame', 'per'];
function soften(e: Effect, k: number): Effect {
  if (!STIFF.has(e.kind)) return e;
  const o = { ...e } as Record<string, unknown>; for (const q of SOFT_KEYS) if (typeof o[q] === 'number') o[q] = (o[q] as number) * k;
  return o as unknown as Effect;
}

export type AnDoc = 'clear' | 'long' | 'own';
const DOC_OF: Record<string, AnDoc> = { an_docClear: 'clear', an_docLong: 'long', an_docOwn: 'own' };
export const anDocOf = (s: BattleState, who: MechanicOwner): AnDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'anaphora' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function mimicMech(s: BattleState, who: MechanicOwner): MimicMech | null { const m = mechanicOf(s, who); return m?.type === 'mimic' ? m : null; }
export function mimicOf(s: BattleState, who: MechanicOwner = 'player'): MimicState { return ((s.mimic ??= {})[who] ??= { heard: [], n: 0, until: 0 }); }
function push(s: BattleState, f: MimicFx): void { const l = (s.mimicFx ??= []); l.push(f); if (l.length > 90) l.shift(); }
const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure'));

/* ───────────── 듣기 ───────────── */

/** 따라 할 수 있는 스킬인가 */
export const mimicable = (sk: SkillDef): boolean => sk.targeting.type !== 'global' && !sk.fromHero && !sk.heroLeap && !sk.effects.some((e) => OWN.has(e.kind));
const halved = (e: Effect): Effect => e.kind === 'spawnUnits' ? { ...e, count: Math.max(1, Math.ceil(e.count / 2)) } : e;
const note = (sk: SkillDef, effects: Effect[], scale: number, by: MechanicOwner, k: number): HeardSkill => {
  const t = sk.targeting;
  return { skillId: sk.id, effects: effects.map(halved), scale, by, shape: t.type === 'point' ? { type: 'point', previewRadius: t.previewRadius * (t.fixed ? 1 : k), ...(t.fixed ? { fixed: true as const } : {}) } : t.type === 'line' ? { ...t, width: t.width * k } : { type: 'point', previewRadius: 120 } };
};
/** 스킬이 쓰인 직후 (simulation.castSkill · allyAI.castOne): 아나포라가 있는 쪽은 모두 듣는다 */
export function hearSkill(s: BattleState, by: MechanicOwner, sk: SkillDef, effects: Effect[], at: Vec2, scale: number): void {
  for (const who of OWNERS) {
    const m = mimicMech(s, who); if (!m) continue;
    count(s, who);
    const d = anDocOf(s, who);
    if (!mimicable(sk) || (d === 'own' && (by !== who || !OWN_SKILLS.has(sk.id)))) continue;
    const st = mimicOf(s, who);
    st.heard = [...st.heard.filter((h) => h.skillId !== sk.id), note(sk, effects, scale, by, s.areaMul?.[by] ?? 1)].slice(-KEEP);
    push(s, { kind: 'hear', x: at.x, y: at.y, at: s.time, r: 70, who });
  }
}
const OWN_SKILLS = new Set(['an_shout', 'an_still', 'an_return']);
/** 지금 따라 할 스킬. 들은 것이 없으면 제 외침 */
export function lastHeard(s: BattleState, who: MechanicOwner = 'player'): HeardSkill | null {
  const h = s.mimic?.[who]?.heard; if (h?.length) return h[h.length - 1];
  const sk = skillById.get(FALLBACK); if (!sk) return null;
  const k = s.areaMul?.[who] ?? 1; return note(sk, sk.effects.map((e) => scaleEffect(e, k)), 1, who, k);
}
export const heardName = (h: HeardSkill | null): string => (h && skillById.get(h.skillId)?.name) || '외침';
/** 겨눌 때 그릴 모양 */
export const mimicShape = (s: BattleState, who: MechanicOwner = 'player'): SkillTargeting => lastHeard(s, who)?.shape ?? { type: 'point', previewRadius: 120 };

/* ───────────── 따라 하기 ───────────── */

export function mimicPower(s: BattleState, m: MimicMech, who: MechanicOwner): number {
  const d = anDocOf(s, who), k = m.power / BASE.power;
  return (d === 'clear' ? CLEAR.power : d === 'long' ? LONG.power : d === 'own' ? OWN_VOICE.power : BASE.power) * k;
}
export function mimicRecharge(s: BattleState, m: MimicMech, who: MechanicOwner): number {
  const d = anDocOf(s, who), k = m.recharge / BASE.recharge;
  return (d === 'clear' ? CLEAR.recharge : d === 'own' ? OWN_VOICE.recharge : BASE.recharge) * k;
}
/** 줄 모양 스킬의 방향: 가장 가까운 내 편에게서 누른 곳으로 */
export function mimicDir(s: BattleState, at: Vec2): number {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) { if (u.side !== 'player' || u.hp <= 0) continue; const d = dist2(u.pos, at); if (d < bd) { bd = d; best = u; } }
  return best && bd > 25 ? Math.atan2(at.y - best.pos.y, at.x - best.pos.x) : 0;
}
/** 줄 모양이면 누른 곳이 한가운데가 되게 뒤로 물린 시작점 */
export const mimicFrom = (shape: SkillTargeting, at: Vec2, dir: number): Vec2 => shape.type === 'line' ? { x: at.x - Math.cos(dir) * shape.length / 2, y: at.y - Math.sin(dir) * shape.length / 2 } : at;

function sing(s: BattleState, h: HeardSkill, at: Vec2, power: number, who: MechanicOwner, ult = false): void {
  const dir = h.shape.type === 'line' ? mimicDir(s, at) : 0, from = mimicFrom(h.shape, at, dir);
  for (const e of h.effects) { const fx = startEffect(s, soften(e, power), 'player', from, dir, h.scale * power, h.skillId); fx.owner = ult ? who : h.by; if (ult) fx.ult = true; }
  const r = h.shape.type === 'point' ? h.shape.previewRadius : h.shape.type === 'line' ? h.shape.length / 2 : 120;
  push(s, { kind: ult ? 'choir' : 'sing', x: at.x, y: at.y, at: s.time, r, who });
  sound(s, 'skill', at);
}
export function useMimic(s: BattleState, at: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' } {
  const m = mimicMech(s, who), h = m && lastHeard(s, who); if (!m || !h) return { ok: false, reason: 'none' };
  const st = mstate(s, who); if (st.charge < 1) return { ok: false, reason: 'charge' };
  st.charge = 0; if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  const p = mimicPower(s, m, who); sing(s, h, at, p, who); count(s, who);
  if (anDocOf(s, who) === 'long') (s.mimicQueue ??= []).push({ at: s.time + LONG.gap, who, heard: h, x: at.x, y: at.y, power: p });
  return { ok: true };
}

/* ───────────── 메아리 셈 ───────────── */

function count(s: BattleState, who: MechanicOwner): void {
  if (anDocOf(s, who)) return; // 교리를 고르면 패시브 대신이다
  const st = mimicOf(s, who); st.n = Math.min(COUNT.max, (st.until > s.time ? st.n : 0) + 1); st.until = s.time + COUNT.sec; st.mods = undefined;
  push(s, { kind: 'count', x: 0, y: 0, at: s.time, r: st.n, who });
}
export function updateMimic(s: BattleState, who: MechanicOwner): void {
  const st = mimicOf(s, who); if (st.until <= s.time) { st.n = 0; st.mods = undefined; return; }
  const mods: StatModifier[] = st.mods ??= [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + COUNT.haste * st.n) - 1 }];
  for (const u of troops(s, who)) {
    const have = u.buffs.find((b) => b.key === KEY);
    if (have && have.modifiers === mods) { have.until = st.until; continue; }
    if (have) u.buffs.splice(u.buffs.indexOf(have), 1);
    u.buffs.push({ key: KEY, until: st.until, modifiers: mods });
    const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/* ───────────── 스킬 ───────────── */

export function shoutTick(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'shoutOut' }>): void {
  const blow = (dmg: number, kind: 'shout' | 'echo') => {
    damageArea(s, ctx, fx.side, fx.pos, e.radius, dmg * fx.scale, 1, null, 0, fx.ult ? ULT_BOSS_MUL : 1);
    push(s, { kind, x: fx.pos.x, y: fx.pos.y, at: s.time, r: e.radius }); sound(s, 'boomSmall', fx.pos); addShake(s, kind === 'shout' ? 0.1 : 0.05);
  };
  if (fx.ticks === 0) { fx.ticks = 1; blow(e.damage, 'shout'); }
  if (fx.elapsed >= e.delay) { blow(e.echo, 'echo'); fx.done = true; }
}
/** 고요: 안의 적이 공격하지 못한다. 보스는 대신 느려진다 */
export function stillness(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'stillness' }>, scale = 1): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue; n++;
    const sec = e.sec * Math.min(1.5, scale);
    if (isBoss(u)) { u.slowFactor = Math.min(u.slowUntil > s.time ? u.slowFactor : 1, 1 - e.bossSlow); u.slowUntil = Math.max(u.slowUntil, s.time + sec); }
    else { u.hushUntil = Math.max(u.hushUntil ?? 0, s.time + sec); u.pendingCleave = undefined; }
  }
  push(s, { kind: 'still', x: at.x, y: at.y, at: s.time, r: e.radius, sec: e.sec * Math.min(1.5, scale) }); sound(s, 'skill', at);
  return n;
}
/** 맞받아치기: 안의 아군이 받은 피해의 몫을 때린 적에게 돌려준다 */
export function giveBack(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'giveBack' }>, scale = 1): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue; n++;
    const share = e.share * scale; if ((u.giveBack?.until ?? 0) > s.time && u.giveBack!.share > share) continue;
    u.giveBack = { until: s.time + e.sec, share };
  }
  push(s, { kind: 'guard', x: at.x, y: at.y, at: s.time, r: e.radius }); sound(s, 'upgrade', at);
  return n;
}
/** combat.damageUnit 이 부른다: 깎인 만큼 돌려주고, 빈 종루는 울린다 */
export function answerHit(s: BattleState, ctx: BattleCtx, u: UnitState, taken: number, by: number | null): void {
  if (u.defId === BELFRY && s.time >= (u.tollAt ?? 0)) {
    u.tollAt = s.time + TOLL.every; damageArea(s, ctx, u.side, u.pos, TOLL.radius, TOLL.damage, 0, u.uid);
    push(s, { kind: 'toll', x: u.pos.x, y: u.pos.y, at: s.time, r: TOLL.radius, uid: u.uid });
  }
  const g = u.giveBack; if (!g) return; if (g.until <= s.time) { u.giveBack = undefined; return; }
  if (by === null || by < 0 || taken <= 0) return;
  const foe = s.units.find((e) => e.uid === by); if (!foe || foe.hp <= 0 || foe.side === u.side) return;
  if (s.time >= (u.answerFxAt ?? 0)) { u.answerFxAt = s.time + 0.25; push(s, { kind: 'answer', x: u.pos.x, y: u.pos.y, tx: foe.pos.x, ty: foe.pos.y, at: s.time, r: 0 }); }
  damageUnit(s, ctx, foe, taken * g.share, null, 999);
}
/** 먼 골짜기: 떨어진 자리가 조금 뒤 한 번 더 울린다 (combat.impact) */
export function ringAgain(s: BattleState, p: ProjectileState): void {
  const a = p.def.again; if (!a) return;
  (s.ringQueue ??= []).push({ at: s.time + a.delay, side: p.side, x: p.target.x, y: p.target.y, r: p.def.splashRadius ?? 50, damage: p.damage * a.share, siege: p.siegeMultiplier, uid: p.ownerUid });
}

/* ───────────── 궁극기 골짜기의 합창 ───────────── */

export function startChoir(s: BattleState, sp: Extract<UltSpecial, { kind: 'valleyChoir' }>, at: Vec2, who: MechanicOwner): void {
  const heard = [...(s.mimic?.[who]?.heard ?? [])].reverse().slice(0, sp.count), own = lastOwn(s, who);
  while (heard.length < sp.count && own) heard.push(own);
  (s.ultRuns ??= []).push({ kind: 'valleyChoir', who, x: at.x, y: at.y, start: s.time, until: s.time + 0.5 + sp.gap * sp.count + 1.4, next: 0, gap: sp.gap, power: sp.power, spread: sp.spread, heard });
  addShake(s, 0.15); sound(s, 'ult', at);
}
/** 모자란 자리는 제 외침으로 채운다 */
const lastOwn = (s: BattleState, who: MechanicOwner): HeardSkill | null => { const sk = skillById.get(FALLBACK), k = s.areaMul?.[who] ?? 1; return sk ? note(sk, sk.effects.map((e) => scaleEffect(e, k)), 1, who, k) : null; };
/** 노래가 일어나는 네 자리 */
export const choirSpot = (r: { x: number; y: number; spread: number }, i: number, n: number): Vec2 => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return { x: r.x + Math.cos(a) * r.spread, y: r.y + Math.sin(a) * r.spread }; };
export function stepChoir(s: BattleState, r: ChoirRun): boolean {
  while (r.next < r.heard.length && s.time >= r.start + 0.5 + r.gap * r.next) { sing(s, r.heard[r.next], choirSpot(r, r.next, r.heard.length), r.power, r.who, true); count(s, r.who); r.next++; addShake(s, 0.1); }
  return s.time < r.until;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

export function pruneMimic(s: BattleState, ctx: BattleCtx): void {
  if (s.ringQueue) { for (const q of s.ringQueue) if (s.time >= q.at) { damageArea(s, ctx, q.side, q, q.r, q.damage, q.siege, q.uid); push(s, { kind: 'again', x: q.x, y: q.y, at: s.time, r: q.r }); sound(s, 'boomSmall', q); } s.ringQueue = s.ringQueue.filter((q) => s.time < q.at); if (!s.ringQueue.length) s.ringQueue = undefined; }
  if (s.mimicQueue) { for (const q of s.mimicQueue) if (s.time >= q.at) sing(s, q.heard, q, q.power, q.who); s.mimicQueue = s.mimicQueue.filter((q) => s.time < q.at); if (!s.mimicQueue.length) s.mimicQueue = undefined; }
  if (s.mimicFx) { s.mimicFx = s.mimicFx.filter((f) => s.time - f.at < (f.sec ?? 0) + 2.5); if (!s.mimicFx.length) s.mimicFx = undefined; }
}
/** 들은 스킬을 컴퓨터가 제 스킬 쓰듯 겨눈다 */
export function planMimic(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = mimicMech(s, who), h = m && mstate(s, who).charge >= 1 ? lastHeard(s, who) : null, sk = h && skillById.get(h.skillId); if (!h || !sk) return false;
  const mine = troops(s, who); if (!mine.length) return false;
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0), base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? mine[0].pos;
  const plan = planSkill(sk, mine, foes, [base, ...mine.map((u) => u.pos)], s, who); if (!plan) return false;
  return useMimic(s, plan.pos, who).ok;
}
