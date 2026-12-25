/**
 * 5.101 리코 (고철 · 판돈 큰 노름꾼).
 * - 고유 장치 「패 돌리기」(hand): deal 초마다 여섯 종류 패 가운데 한 장이 저절로 들어온다.
 *   장치를 누르면 가진 패를 모두 편다. 패 한 장의 세기는 편 장수에 비례한다(세 장을 펴면 저마다 세 배).
 *   같은 종류가 겹쳐 들어오면 판이 깨져 가진 패가 모두 사라진다. 기본 패시브 「본전치기」는 깨질 때 절반 세기로 펴 준다.
 *   칼 공격력 · 방패 받는 피해 · 장화 이동과 공격 속도 · 심장 바로 회복 · 동전 자재 · 폭탄 내 병력 곁의 적에게 피해.
 * - 교리(플레이어 주력만): 큰판(깨지면 끝, 편 장수 +1) · 쌍패(겹쳐도 깨지지 않고 그 패 두 배, 네 장이면 저절로 폄) · 빠른 손(들어오는 대로 폄).
 * - 스킬: 밑장 빼기(겹치지 않는 패 한 장) · 주사위 폭탄(눈만큼 피해) · 판돈 걸기(더 아프게 맞고, 그동안 쓰러지면 자재).
 * - 궁극기 「올인」: 여섯 장을 한꺼번에 펴고, 큰 주사위가 적 위로 차례로 떨어진다.
 * 무작위는 전투 난수(rng.ts)만 쓴다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageArea, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { rand } from './rng';
import type { ActiveEffectState, BattleState, CardKind, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type HandMech = Extract<CommanderMechanic, { type: 'hand' }>;
type AllInRun = Extract<UltRun, { kind: 'allIn' }>;

export const CARD_KINDS: CardKind[] = ['sword', 'shield', 'boot', 'heart', 'coin', 'bomb'];
export const CARD_NAME: Record<CardKind, string> = { sword: '칼', shield: '방패', boot: '장화', heart: '심장', coin: '동전', bomb: '폭탄' };
export const CARD_COLOR: Record<CardKind, string> = { sword: '#ff6a5a', shield: '#7fb8ff', boot: '#ffd75a', heart: '#7be08a', coin: '#ffb347', bomb: '#c98bff' };
export const RIKO_GOLD = '#ffcf5a';
const FX_LIFE = 2.2;

export type RkDoc = 'high' | 'pair' | 'quick';
const DOC_OF: Record<string, RkDoc> = { rk_docHigh: 'high', rk_docPair: 'pair', rk_docQuick: 'quick' };
/** 지금 끼운 리코 교리 (AI 아군과 기본 패시브는 null) */
export const rkDocOf = (s: BattleState, who: MechanicOwner): RkDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'riko' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
/** 큰판: 편 장수에 더하는 수 */
export const HIGH_BONUS = 1;
/** 쌍패: 저절로 펴지는 장수 */
export const PAIR_MAX = 4;
/** 빠른 손: 한 장을 몇 장 세기로 펴나 */
export const QUICK_POWER = 2;

export function handMech(s: BattleState, who: MechanicOwner): HandMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'hand' ? m : null;
}
export const handOf = (s: BattleState, who: MechanicOwner = 'player'): CardKind[] => mstate(s, who).hand ?? [];
/** 다음 장에 판이 깨질 확률 (0~1) */
export const bustChance = (s: BattleState, who: MechanicOwner = 'player'): number =>
  rkDocOf(s, who) === 'pair' || rkDocOf(s, who) === 'quick' ? 0 : new Set(handOf(s, who)).size / CARD_KINDS.length;

const isStructure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');
const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !isStructure(u));

function pushFx(s: BattleState, f: NonNullable<BattleState['cardFx']>[number]): void {
  const list = (s.cardFx ??= []);
  list.push(f);
  if (list.length > 64) list.shift();
}
function pay(s: BattleState, who: MechanicOwner, alloy: number): void {
  if (who === 'player') s.resources.alloy += alloy; else if (s.ally) s.ally.alloy += alloy;
}
/** 패를 보여 줄 자리: 병력이 가장 많이 모인 곳 (흩어져 있을 때 한가운데를 쓰면 아무도 없는 빈 땅에 뜬다). 없으면 null */
function middle(us: UnitState[]): Vec2 | null {
  let best: Vec2 | null = null, most = 0;
  for (const u of us) {
    const near = us.filter((v) => dist2(u.pos, v.pos) < 180 * 180);
    if (near.length > most) { most = near.length; best = { x: near.reduce((a, v) => a + v.pos.x, 0) / near.length, y: near.reduce((a, v) => a + v.pos.y, 0) / near.length }; }
  }
  return best;
}

/* ───────────── 패 펴기 ───────────── */

/** 강화 패 하나가 거는 것 (n 장 세기) */
export function cardMods(m: HandMech, k: CardKind, n: number): StatModifier[] {
  if (k === 'sword') return [{ stat: 'attackDamage', op: 'mul', value: m.attack * n }];
  if (k === 'shield') return [{ stat: 'damageTaken', op: 'mul', value: -Math.min(0.6, m.guard * n) }];
  if (k === 'boot') return [{ stat: 'moveSpeed', op: 'mul', value: m.haste * n }, { stat: 'attackCooldown', op: 'mul', value: -(1 - 1 / (1 + m.haste * n)) }];
  return [];
}

/** 패들을 power 장 세기로 편다. 같은 종류가 둘이면 그 패는 두 배 (쌍패 교리) */
export function playCards(s: BattleState, ctx: BattleCtx, m: HandMech, who: MechanicOwner, cards: CardKind[], power: number, sec = m.duration): void {
  const mine = troops(s, who);
  const side = 'player' as const;
  for (const k of new Set(cards)) {
    const n = power * cards.filter((c) => c === k).length;
    const mods = cardMods(m, k, n);
    if (mods.length) for (const u of mine) {
      // 새 패가 앞 패를 갈아 낸다 (세기가 다르므로 시간만 늘리지 않는다)
      u.buffs = u.buffs.filter((b) => b.key !== `card_${k}`);
      keyedBuff(s, u, `card_${k}`, sec, mods);
    }
    if (k === 'heart') for (const u of mine) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.heal * n);
    if (k === 'coin') pay(s, who, Math.round(m.coin * n));
    if (k === 'bomb') {
      // 내 병력 곁의 적마다 한 번씩
      const r = m.bombRadius;
      for (const e of [...s.units]) {
        if (e.side === side || e.hp <= 0 || e.riftHeld || !mine.some((u) => dist2(u.pos, e.pos) <= (r + e.radius) ** 2)) continue;
        damageUnit(s, ctx, e, m.bomb * n, null, 4);
        emit(s, 'spark', e.pos, CARD_COLOR.bomb, { count: 5, speed: 130, life: 0.4, size: 2.4 });
      }
    }
  }
  const at = middle(mine);
  if (at) pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'play', r: 60 + 18 * cards.length, cards: [...cards], n: power });
  // 병력마다 발밑 고리: 편 패 가운데 첫 강화 패 색
  const tint = CARD_COLOR[cards.find((c) => c === 'sword' || c === 'shield' || c === 'boot') ?? cards[0] ?? 'coin'];
  for (const u of mine.slice(0, 24)) emit(s, 'ring', u.pos, tint, { life: 0.55, size: u.radius * 3.4 });
}

/** 장치: 가진 패를 편다 */
export function layHand(s: BattleState, ctx: BattleCtx, who: MechanicOwner = 'player'): { ok: true; n: number } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = handMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  const cards = st.hand ?? [];
  if (!cards.length) return { ok: false, reason: 'charge' };
  if (!troops(s, who).length) return { ok: false, reason: 'noTarget' };
  playCards(s, ctx, m, who, cards, cards.length + (rkDocOf(s, who) === 'high' ? HIGH_BONUS : 0));
  st.hand = [];
  st.handBest = Math.max(st.handBest ?? 0, cards.length);
  if (who === 'player') { st.uses = (st.uses ?? 0) + 1; sound(s, 'skill'); }
  return { ok: true, n: cards.length };
}

/** 패 한 장이 들어온다. safe: 겹치지 않는 패만 */
export function dealCard(s: BattleState, ctx: BattleCtx, m: HandMech, who: MechanicOwner, safe = false): CardKind | null {
  const st = mstate(s, who);
  const hand = (st.hand ??= []);
  const doc = rkDocOf(s, who);
  const pool = safe ? CARD_KINDS.filter((k) => !hand.includes(k)) : CARD_KINDS;
  if (!pool.length) return null;
  const k = pool[Math.min(pool.length - 1, Math.floor(rand(s) * pool.length))];
  st.dealtAt = s.time;
  if (doc === 'quick') { playCards(s, ctx, m, who, [k], QUICK_POWER); return k; }
  if (hand.includes(k) && doc !== 'pair') {
    // 판이 깨진다: 기본 패시브는 절반 세기로라도 편다. 큰판 교리는 아무것도 없다
    const at = middle(troops(s, who));
    if (doc !== 'high' && m.bustKeep > 0) playCards(s, ctx, m, who, hand, hand.length * m.bustKeep);
    if (at) pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'bust', r: 90, cards: [...hand, k] });
    st.hand = []; st.bustAt = s.time; st.bustCard = k;
    if (who === 'player') sound(s, 'warn');
    return k;
  }
  hand.push(k);
  if (doc === 'pair' && hand.length >= PAIR_MAX) layHand(s, ctx, who);
  return k;
}

/** 매 틱: 충전이 차면 한 장. 여섯 장이면(더 들어올 것이 없으면) 멈춘다 */
export function updateHand(s: BattleState, ctx: BattleCtx, m: HandMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  const doc = rkDocOf(s, who);
  if (doc !== 'pair' && doc !== 'quick' && (st.hand?.length ?? 0) >= CARD_KINDS.length) { st.charge = 0; return; }
  // 빠른 손은 펼 병력이 있을 때만 (헛펴지 않게)
  if (doc === 'quick' && st.charge >= 1 && !troops(s, who).length) return;
  if (st.charge >= 1) { st.charge = 0; dealCard(s, ctx, m, who); }
}

/** 그림 기록 지우기 (엔진 계산과 무관) */
export function pruneCardFx(s: BattleState): void {
  if (s.cardFx?.length) { s.cardFx = s.cardFx.filter((f) => s.time - f.at < FX_LIFE); if (!s.cardFx.length) s.cardFx = undefined; }
}

/** 컴퓨터가 지금 펼까: 맞붙어 있고, 넉 장이거나 석 장(다음이 반반)이거나, 병력이 많이 다쳤을 때 심장·방패를 쥐고 있으면 */
export function shouldLay(s: BattleState, who: MechanicOwner): boolean {
  const hand = handOf(s, who);
  if (!hand.length) return false;
  const mine = troops(s, who);
  const near = mine.filter((u) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, u.pos) <= 320 * 320));
  if (near.length < Math.min(3, Math.max(1, mine.length))) return hand.length >= 5;
  if (hand.length >= 3) return true;
  const hurt = near.reduce((a, u) => a + u.hp / Math.max(1, u.stats.maxHp), 0) / near.length;
  return hurt < 0.55 && hand.some((k) => k === 'heart' || k === 'shield');
}

/* ───────────── 스킬 ───────────── */

/** 밑장 빼기: 겹치지 않는 패 n 장 */
export function slipCards(s: BattleState, ctx: BattleCtx, who: MechanicOwner, n: number): number {
  const m = handMech(s, who);
  if (!m) return 0;
  const got: CardKind[] = [];
  for (let i = 0; i < n; i++) { const k = dealCard(s, ctx, m, who, true); if (k) got.push(k); }
  const at = got.length ? middle(troops(s, who)) : null;
  if (at) pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'slip', r: 70, cards: got });
  return got.length;
}
/** 밑장 빼기를 지금 쓸 수 있는가 */
export const canSlip = (s: BattleState, who: MechanicOwner = 'player'): boolean =>
  !!handMech(s, who) && (new Set(handOf(s, who)).size < CARD_KINDS.length);

const roll = (s: BattleState): number => 1 + Math.min(5, Math.floor(rand(s) * 6));

/** 주사위 폭탄: delay 초 동안 날아가 떨어진 눈만큼 터진다. 눈이 모두 같으면 allSame 배 */
export function diceTick(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, e: Extract<Effect, { kind: 'diceThrow' }>): void {
  if (!fx.dice) {
    fx.dice = Array.from({ length: e.dice }, () => roll(s));
    fx.dice.forEach((n, i) => {
      const a = (i / e.dice) * Math.PI * 2 + 0.6, r = e.dice > 1 ? e.spread : 0;
      pushFx(s, { x: fx.pos.x + Math.cos(a) * r, y: fx.pos.y + Math.sin(a) * r, at: s.time, kind: 'die', r: e.radius, n, land: e.delay });
    });
  }
  if (fx.elapsed < e.delay) return;
  const same = fx.dice.length > 1 && fx.dice.every((d) => d === fx.dice![0]);
  fx.dice.forEach((n, i) => {
    const a = (i / e.dice) * Math.PI * 2 + 0.6, r = e.dice > 1 ? e.spread : 0;
    const at = { x: fx.pos.x + Math.cos(a) * r, y: fx.pos.y + Math.sin(a) * r };
    damageArea(s, ctx, fx.side, at, e.radius, e.perPip * n * (same ? e.allSame : 1) * fx.scale, 1);
    emit(s, 'flash', at, RIKO_GOLD, { life: 0.2, size: e.radius * 1.1 });
    emit(s, 'debris', at, '#e8dcc0', { count: 5 + n, speed: 130, life: 0.6, size: 3 });
  });
  addShake(s, same ? 0.12 : 0.05);
  sound(s, same ? 'boomBig' : 'boomSmall', fx.pos);
  fx.done = true;
}

/** 판돈 걸기: 반지름 안 적이 duration 초 동안 더 아프게 맞고, 그동안 쓰러지면 자재를 준다 */
export function placeWager(s: BattleState, who: MechanicOwner, pos: Vec2, e: Extract<Effect, { kind: 'wager' }>, scale = 1): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || isStructure(u) || dist2(u.pos, pos) > (e.radius + u.radius) ** 2) continue;
    u.wager = { until: s.time + e.duration, alloy: Math.round(e.alloy * scale * (isBoss(u) ? 8 : unitById.get(u.defId)?.tags.includes('heavy') ? 2 : 1)), who };
    keyedBuff(s, u, 'wager', e.duration, [{ stat: 'damageTaken', op: 'mul', value: e.taken * scale }]);
    emit(s, 'ring', u.pos, RIKO_GOLD, { life: 0.6, size: u.radius * 3 });
    n++;
  }
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'wager', r: e.radius });
  return n;
}
/** combat 이 부른다: 판돈이 걸린 적이 쓰러졌다 */
export function wagerOnKill(s: BattleState, u: UnitState): void {
  const w = u.wager;
  u.wager = undefined;
  if (!w || s.time > w.until) return;
  pay(s, w.who, w.alloy);
  emit(s, 'spark', u.pos, RIKO_GOLD, { count: 7, speed: 110, life: 0.6, size: 2.6 });
}

/** 당첨 전차: 쏠 때마다 굴림판이 돈다. 당첨이면 mul 배 (combat 이 부른다) */
export function slotSpin(s: BattleState, u: UnitState, j: { chance: number; mul: number; alloy: number }): number {
  if (rand(s) >= j.chance) return 1;
  if (u.controller === 'player' || u.controller === 'allyAI') pay(s, u.controller, j.alloy);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'jackpot', r: 40, uid: u.uid });
  emit(s, 'spark', u.pos, RIKO_GOLD, { count: 9, speed: 120, life: 0.6, size: 2.6 });
  return j.mul;
}

/* ───────────── 궁극기 올인 ───────────── */

export function startAllIn(s: BattleState, ctx: BattleCtx, sp: Extract<UltSpecial, { kind: 'allIn' }>, who: MechanicOwner): void {
  const m = handMech(s, who) ?? FALLBACK;
  playCards(s, ctx, m, who, [...CARD_KINDS], CARD_KINDS.length, sp.duration);
  (s.ultRuns ??= []).push({ kind: 'allIn', who, start: s.time, until: s.time + 0.8 + sp.dice * sp.interval + 1, left: sp.dice, next: s.time + 0.8, interval: sp.interval, radius: sp.radius, perPip: sp.perPip, bossMul: sp.bossMul, falling: [] });
  sound(s, 'skill');
}
const FALLBACK: HandMech = { type: 'hand', name: '', description: '', deal: 7, duration: 12, attack: 0.06, guard: 0.04, haste: 0.05, heal: 0.04, coin: 10, bomb: 30, bombRadius: 160, bustKeep: 0.5 };
/** 주사위가 떨어지는 데 걸리는 시간 */
export const DIE_FALL = 0.75;

/** 한 틱 (ultRun.step). 적이 가장 몰린 곳을 하나씩 노려 주사위를 떨군다. 계속 돌면 true */
export function stepAllIn(s: BattleState, ctx: BattleCtx, r: AllInRun): boolean {
  if (r.left > 0 && s.time >= r.next) {
    const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
    const weight = (e: UnitState) => (isBoss(e) ? 6 : isStructure(e) ? 1 : 1 + Math.min(3, e.stats.maxHp / 800));
    let best: UnitState | null = null, bw = 0;
    for (const c of foes) {
      // 방금 노린 자리는 덜 고른다 (한곳에만 쏟아지지 않게)
      const used = r.falling.filter((f) => dist2(f, c.pos) < r.radius * r.radius).length;
      const w = foes.reduce((a, f) => a + (dist2(f.pos, c.pos) <= r.radius * r.radius ? weight(f) : 0), 0) / (1 + used * 0.7);
      if (w > bw) { bw = w; best = c; }
    }
    r.next += r.interval;
    if (best) {
      const n = roll(s);
      r.left--;
      r.falling.push({ x: best.pos.x, y: best.pos.y, n, at: s.time + DIE_FALL, done: false });
      pushFx(s, { x: best.pos.x, y: best.pos.y, at: s.time, kind: 'bigDie', r: r.radius, n, land: DIE_FALL });
    } else r.left--;
  }
  for (const f of r.falling) {
    if (f.done || s.time < f.at) continue;
    f.done = true;
    for (const e of [...s.units]) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || dist2(e.pos, f) > (r.radius + e.radius) ** 2) continue;
      damageUnit(s, ctx, e, r.perPip * f.n * (isBoss(e) ? r.bossMul : 1), null, 4);
    }
    emit(s, 'flash', f, RIKO_GOLD, { life: 0.25, size: r.radius * 1.4 });
    emit(s, 'ring', f, RIKO_GOLD, { life: 0.6, size: r.radius * 2 });
    emit(s, 'debris', f, '#e8dcc0', { count: 12, speed: 180, life: 0.8, size: 4 });
    addShake(s, 0.06 + 0.02 * f.n);
    sound(s, f.n >= 5 ? 'boomBig' : 'boomSmall', f);
  }
  return s.time < r.until;
}
