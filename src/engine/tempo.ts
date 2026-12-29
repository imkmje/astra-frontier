/**
 * 5.32 토니카 (잔향 · 합창 지휘자).
 * - 박자: 전투 내내 박이 흐른다. 한 박 BEAT_SEC 초, 네 박이 한 마디(3초). 마디의 첫 박이 강박.
 *   박 번호는 전투 시간만으로 정해진다 (beatIndex). 누를 것은 없다.
 * - 고유 장치 「박자」(tempo): 강박마다 장치 주인의 병력 모두가 다음 공격 × accent.
 *   토니카 병력(UnitDef.tempo)은 강박 공격이 달라진다: 합창 망령은 음파가 일직선으로 꿰뚫고, 현의 기사는 앞쪽 반원을 휩쓸고,
 *   팀파니 거상은 강박에만 친다.
 *   「악장 바꾸기」: recharge 초마다 알레그로(공격 속도 + · 받는 피해 +) ↔ 아다지오(받는 피해 - · 이동 속도 - · 회복)를 고른다.
 *   「포르티시모」: 따로 차는 막대(charge 초). 다 차면 beats 박 동안 박마다 토니카 병력 곁(radius)의 적에게 damage (적마다 한 번).
 * - 스킬: 크레셴도(박마다 받는 피해가 쌓이는 구역) · 쉼표(공격 못 함, 보스 절반) · 돌림노래(다음 스킬이 두 마디 뒤 한 번 더).
 * - 궁극기 「레퀴엠」: 모든 박이 강박. 박마다 지도 위 적 모두에게 피해, 쓰러진 적은 음표가 되어 곁의 내 병력에 보호막.
 */
import { skillById, unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { startEffect } from './effects';
import { refreshUnitStats, resolveGlobal } from './stats';
import { CLAP_BEATS, LULL_ACCENT, applyPace, clapAuto, lullabyBeat, paceBeat, tnDocOf } from './tonicaDoc';
import type { ActiveEffectState, BattleState, CommanderMechanic, Effect, MechanicOwner, SkillDef, StatModifier, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type TempoMech = Extract<CommanderMechanic, { type: 'tempo' }>;
type RequiemRun = Extract<UltRun, { kind: 'requiem' }>;
export type Movement = 'allegro' | 'adagio';

/** 한 박(초) · 한 마디 박 수 */
export const BEAT_SEC = 0.75;
export const BAR = 4;
/** 잿빛 청록 (잔향) · 음표 금빛 */
export const TEMPO_TEAL = '#7fe0d0';
export const TEMPO_PALE = '#e6fff8';
export const NOTE_GOLD = '#ffe6a0';
/** 팀파니가 강박 뒤 칠 수 있는 틈(초) */
export const DRUM_WINDOW = 0.5;
/** 돌림노래가 다시 울리기까지(초) = 두 마디 */
export const ROUND_DELAY = BEAT_SEC * BAR * 2;
/** 크레셴도: 구역을 벗어난 뒤 겹이 남아 있는 시간 */
const CRESC_LINGER = 1.6;
const MOVE_KEY: Record<Movement, string> = { allegro: 'tnAllegro', adagio: 'tnAdagio' };
const NOTE_KEY = 'tnNote';
const FX_LIFE = 1.6;

export const MOVEMENT_LABEL: Record<Movement, string> = { allegro: '알레그로', adagio: '아다지오' };

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');

/** 지금(또는 t 때) 박 번호 */
export const beatIndex = (t: number): number => Math.floor(t / BEAT_SEC + 1e-6);
/** 마디 안에서 몇째 박인가 (0 = 강박) */
export const beatInBar = (t: number): number => ((beatIndex(t) % BAR) + BAR) % BAR;

export function tempoMech(s: BattleState, who: MechanicOwner): TempoMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'tempo' ? m : null;
}

/** 이 쪽 레퀴엠이 울리는 중인가 (모든 박이 강박) */
export const requiemOf = (s: BattleState, who: MechanicOwner): RequiemRun | undefined =>
  s.ultRuns?.find((r): r is RequiemRun => r.kind === 'requiem' && r.who === who && s.time < r.until);

/** 이 박이 이 쪽에게 강박인가 */
export const strongBeat = (s: BattleState, who: MechanicOwner, beat: number): boolean => beat % BAR === 0 || !!requiemOf(s, who);

export const movementOf = (s: BattleState, who: MechanicOwner = 'player'): Movement => mstate(s, who).tempoMove ?? 'allegro';

function pushFx(s: BattleState, f: NonNullable<BattleState['tempoFx']>[number]): void {
  const list = (s.tempoFx ??= []);
  list.push(f);
  if (list.length > 96) list.shift();
}

/* ───────────── 악장 ───────────── */

function movementMods(m: TempoMech, k: Movement): StatModifier[] {
  if (k === 'allegro') return [
    { stat: 'attackCooldown', op: 'mul', value: -(1 - 1 / (1 + m.allegro.attackSpeed)) },
    { stat: 'damageTaken', op: 'mul', value: m.allegro.taken },
  ];
  return [
    { stat: 'damageTaken', op: 'mul', value: -m.adagio.taken },
    { stat: 'moveSpeed', op: 'mul', value: -m.adagio.slow },
    { stat: 'regen', op: 'add', value: m.adagio.regen },
  ];
}

/** 악장 강화를 건다 (다른 악장 것은 걷어 낸다). 박마다 다시 걸어 늘 이어진다 */
function applyMovement(s: BattleState, m: TempoMech, who: MechanicOwner): void {
  const k = movementOf(s, who), key = MOVE_KEY[k], other = MOVE_KEY[k === 'allegro' ? 'adagio' : 'allegro'];
  const until = s.time + BEAT_SEC + 0.35;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || isStructure(u)) continue;
    const had = u.buffs.find((b) => b.key === key);
    const stale = u.buffs.some((b) => b.key === other);
    if (had && !stale) { had.until = Math.max(had.until, until); continue; }
    if (stale) u.buffs = u.buffs.filter((b) => b.key !== other);
    if (!had) u.buffs.push({ key, until, modifiers: movementMods(m, k) });
    else had.until = Math.max(had.until, until);
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/** 악장 바꾸기: 충전이 다 찼고 지금과 다른 악장일 때 */
export function switchMovement(s: BattleState, k: Movement, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'same' } {
  const m = tempoMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (movementOf(s, who) === k) return { ok: false, reason: 'same' };
  if (k === 'adagio' && tnDocOf(s, who) === 'pace') return { ok: false, reason: 'same' }; // 토니카 「점점 빠르게」 교리: 알레그로 고정
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  st.charge = 0;
  st.tempoMove = k;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  applyMovement(s, m, who);
  for (const u of tonicaUnits(s, who).slice(0, 12)) emit(s, 'ring', u.pos, k === 'allegro' ? NOTE_GOLD : TEMPO_TEAL, { life: 0.5, size: u.radius * 3.2 });
  sound(s, 'skill');
  return { ok: true };
}

/** 포르티시모를 울릴 수 있는가 */
export const fortissimoReady = (s: BattleState, who: MechanicOwner = 'player'): boolean =>
  (mstate(s, who).tempoFf ?? 0) >= 1 - 1e-9 && !(mstate(s, who).tempoFfLeft ?? 0);

/** 포르티시모: 막대가 다 찼을 때. 다음 박부터 beats 박 동안 */
export function playFortissimo(s: BattleState, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' } {
  const m = tempoMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (!fortissimoReady(s, who)) return { ok: false, reason: 'charge' };
  const st = mstate(s, who);
  st.tempoFf = 0;
  st.tempoFfLeft = tnDocOf(s, who) === 'clap' ? CLAP_BEATS : m.fortissimo.beats; // 토니카 「박수갈채」 교리: 더 오래 울린다
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  sound(s, 'skill');
  return { ok: true };
}

/** 토니카 병력 (박자 공격이 있는 병력) */
export function tonicaUnits(s: BattleState, who: MechanicOwner): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && !!unitById.get(u.defId)?.tempo);
}

/* ───────────── 박 ───────────── */

/** 매 틱 (mechanics.updateMechanicsTick): 포르티시모 막대, 지나간 박마다 onBeat */
export function updateTempo(s: BattleState, ctx: BattleCtx, m: TempoMech, who: MechanicOwner, dt: number): void {
  const st = mstate(s, who);
  const doc = tnDocOf(s, who);
  if (doc === 'clap') clapAuto(s, who); // 토니카 「박수갈채」 교리: 처치로만 차고, 다 차면 저절로 울린다
  else if (!(st.tempoFfLeft ?? 0)) st.tempoFf = Math.min(1, (st.tempoFf ?? 0) + (dt / m.fortissimo.charge) * resolveGlobal('tempoFf', 1, s.modifiers[who] ?? []));
  const now = beatIndex(s.time);
  if (st.tempoBeat === undefined || st.tempoBeat > now) { st.tempoBeat = now - 1; }
  // 오래 멈췄다 이어 하는 경우에도 한 틱에 두 박까지만 (밀린 박을 한꺼번에 치지 않는다)
  if (now - st.tempoBeat > 2) st.tempoBeat = now - 1;
  while (st.tempoBeat < now) { st.tempoBeat++; onBeat(s, ctx, m, who, st.tempoBeat); }
}

function onBeat(s: BattleState, ctx: BattleCtx, m: TempoMech, who: MechanicOwner, beat: number): void {
  const st = mstate(s, who);
  const strong = strongBeat(s, who, beat);
  st.tempoLast = { at: s.time, strong, beat };
  applyMovement(s, m, who);
  const doc = tnDocOf(s, who);
  if (doc === 'pace') { if (strong) paceBeat(s, who); applyPace(s, who); } // 토니카 「점점 빠르게」 교리
  if (strong && doc === 'lull') lullabyBeat(s, who); // 토니카 「자장가」 교리
  if (strong) {
    const acc = accentOf(s, m, who);
    for (const u of s.units) {
      if (u.controller !== who || u.hp <= 0) continue;
      u.accent = acc;
      if (unitById.get(u.defId)?.tempo?.kind === 'drum') u.drumUntil = s.time + DRUM_WINDOW;
    }
  }
  if ((st.tempoFfLeft ?? 0) > 0) {
    st.tempoFfLeft = (st.tempoFfLeft ?? 0) - 1;
    fortissimoPulse(s, ctx, m, who);
  }
}

/** 포르티시모 한 박: 토니카 병력 곁의 적마다 한 번 */
function fortissimoPulse(s: BattleState, ctx: BattleCtx, m: TempoMech, who: MechanicOwner): number {
  const mine = tonicaUnits(s, who);
  const R = m.fortissimo.radius;
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
    if (!mine.some((u) => dist2(u.pos, e.pos) <= (R + e.radius) ** 2)) continue;
    damageUnit(s, ctx, e, m.fortissimo.damage, null, 999); // 울림은 장갑을 지난다
    n++;
  }
  // 그림: 무리마다 고리 하나 (서로 가까운 병력은 한 고리로)
  const shown: Vec2[] = [];
  for (const u of mine) {
    if (shown.some((p) => dist2(p, u.pos) < (R * 0.5) ** 2)) continue;
    shown.push(u.pos);
    pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'ff', r: R });
    emit(s, 'ring', u.pos, TEMPO_PALE, { life: 0.45, size: R * 2 });
    if (shown.length >= 8) break;
  }
  if (shown.length) sound(s, 'boomSmall', shown[0]);
  return n;
}

/** 강박 배율 (강세 교리만큼 더) */
export const accentOf = (s: BattleState, m: TempoMech, who: MechanicOwner): number =>
  tnDocOf(s, who) === 'lull' ? LULL_ACCENT : m.accent + resolveGlobal('tempoAccent', 0, s.modifiers[who] ?? []); // 토니카 「자장가」 교리: 세지지 않고 모양만

/** 토니카 병력이 쓰러졌다 (combat.onUnitKilled): 앙코르만큼 포르티시모 막대가 찬다 */
export function tempoOnLoss(s: BattleState, u: UnitState): void {
  const who = u.controller;
  if (who !== 'player' && who !== 'allyAI') return;
  if (!unitById.get(u.defId)?.tempo || !tempoMech(s, who)) return;
  const k = resolveGlobal('tempoEncore', 0, s.modifiers[who] ?? []);
  const st = mstate(s, who);
  if (k > 0 && !(st.tempoFfLeft ?? 0)) st.tempoFf = Math.min(1, (st.tempoFf ?? 0) + k);
}

/* ───────────── 강박 공격 (combat.fire) ───────────── */

/** 쏘기 직전: 강박이 걸려 있으면 배율을 돌려주고 지운다 (없으면 1) */
export function takeAccent(u: UnitState): number {
  const a = u.accent;
  if (a === undefined) return 1;
  u.accent = undefined;
  return a;
}

/** 팀파니 거상: 강박 직후가 아니면 치지 않는다 */
export const drumReady = (s: BattleState, u: UnitState): boolean => (u.drumUntil ?? -1) >= s.time;

/** 합창 망령의 강박 음파: 쏜 쪽에서 노린 쪽으로 일직선, 노린 적 말고도 pierce-1 기까지 꿰뚫는다 */
export function waveStrike(s: BattleState, ctx: BattleCtx, u: UnitState, target: UnitState | null, aim: Vec2, t: { pierce: number; width: number }, damage: number): number {
  const dir = Math.atan2(aim.y - u.pos.y, aim.x - u.pos.x);
  const ux = Math.cos(dir), uy = Math.sin(dir);
  const len = u.stats.attackRange + 90;
  const cands: Array<{ e: UnitState; al: number }> = [];
  for (const e of s.units) {
    if (e.side === u.side || e.hp <= 0 || e === target) continue;
    const px = e.pos.x - u.pos.x, py = e.pos.y - u.pos.y, al = px * ux + py * uy;
    if (al < 0 || al > len + e.radius) continue;
    if (Math.abs(-px * uy + py * ux) > t.width / 2 + e.radius) continue;
    cands.push({ e, al });
  }
  cands.sort((a, b) => a.al - b.al || a.e.uid - b.e.uid);
  const hits = cands.slice(0, Math.max(0, t.pierce - 1));
  for (const h of hits) damageUnit(s, ctx, h.e, damage, u.uid);
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'wave', r: t.width / 2, dir, len });
  return hits.length;
}

export function markSweep(s: BattleState, u: UnitState, dir: number, R: number): void {
  pushFx(s, { x: u.pos.x, y: u.pos.y, at: s.time, kind: 'sweep', r: R, dir });
}
export function markDrum(s: BattleState, at: Vec2, r: number): void {
  pushFx(s, { x: at.x, y: at.y, at: s.time, kind: 'drum', r });
}

/* ───────────── 스킬 ───────────── */

/** 받는 피해 배율 (combat.damageUnit) */
export function crescendoMul(s: BattleState, u: UnitState): number {
  const c = u.crescendo;
  if (!c) return 1;
  if (s.time >= c.until) { u.crescendo = undefined; return 1; }
  return 1 + Math.min(c.max, c.n * c.per);
}

/** 크레셴도 구역 한 틱 (effects.run): 지나간 박마다 안의 적에게 한 겹 */
export function crescendoTick(s: BattleState, fx: ActiveEffectState, e: Extract<Effect, { kind: 'crescendo' }>): void {
  const now = beatIndex(s.time);
  if (fx.beat === undefined) fx.beat = now;
  const per = e.per * fx.scale;
  while (fx.beat < now) {
    fx.beat++;
    for (const u of s.units) {
      if (u.side === fx.side || u.hp <= 0 || dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
      const c = u.crescendo && s.time < u.crescendo.until ? u.crescendo : { n: 0, per, max: e.max, until: 0 };
      c.n = Math.min(Math.ceil(e.max / Math.max(1e-6, per) - 1e-6), c.n + 1);
      c.per = Math.max(c.per, per); c.max = Math.max(c.max, e.max);
      c.until = s.time + CRESC_LINGER;
      u.crescendo = c;
    }
    emit(s, 'ring', fx.pos, TEMPO_TEAL, { life: 0.5, size: e.radius * 2 });
  }
  if (fx.elapsed >= e.duration) fx.done = true;
}

/** 쉼표: 반지름 안 적이 seconds 초 동안 공격하지 못한다 (보스 × bossMul). 돌려주는 값 = 걸린 적 수 */
export function hushArea(s: BattleState, side: BattleState['units'][number]['side'], pos: Vec2, radius: number, seconds: number, bossMul: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side === side || u.hp <= 0 || dist2(u.pos, pos) > (radius + u.radius) ** 2) continue;
    const sec = seconds * (isBoss(u) ? bossMul : 1);
    u.hushUntil = Math.max(u.hushUntil ?? 0, s.time + sec);
    u.pendingCleave = undefined;
    n++;
  }
  pushFx(s, { x: pos.x, y: pos.y, at: s.time, kind: 'hush', r: radius });
  emit(s, 'ring', pos, TEMPO_PALE, { life: 0.7, size: radius * 2 });
  sound(s, 'skill', pos);
  return n;
}

/** 쉼표에 걸려 공격하지 못하는가 */
export const hushed = (s: BattleState, u: UnitState): boolean => u.hushUntil !== undefined && s.time < u.hushUntil;

/** 돌림노래: 다음 스킬을 한 번 더 울릴 준비 */
export function armRound(s: BattleState, who: MechanicOwner, power: number, delay = ROUND_DELAY): void {
  (s.roundArm ??= {})[who] = { power: Math.min(1, power), at: s.time, delay };
}

/** 돌림노래가 준비되어 있는가 */
export const roundArmed = (s: BattleState, who: MechanicOwner = 'player'): boolean => !!s.roundArm?.[who];

/** 다시 울리지 않는 스킬: 돌림노래 자신, 자원·장치 충전, 사령관 몸에서 나가는 것 */
function echoable(sk: SkillDef): boolean {
  if (sk.fromHero || sk.heroLeap) return false;
  return !sk.effects.some((e) => e.kind === 'round' || e.kind === 'grantResource' || e.kind === 'mechCharge' || e.kind === 'tunnelRecall' || e.kind === 'settle');
}

/** 스킬을 쓴 직후 (simulation.castSkill · allyAI.castOne): 돌림노래가 준비되어 있으면 두 마디 뒤 다시 울리도록 */
export function roundOnCast(s: BattleState, who: MechanicOwner, sk: SkillDef, effects: Effect[], pos: Vec2, dir: number, scale: number): boolean {
  const arm = s.roundArm?.[who];
  if (!arm || !echoable(sk)) return false;
  delete s.roundArm![who];
  (s.roundQueue ??= []).push({ at: s.time + (arm.delay ?? ROUND_DELAY), who, skillId: sk.id, effects, pos: { ...pos }, dir, scale: scale * arm.power });
  return true;
}

/** 매 틱: 때가 된 돌림노래를 울린다 */
export function updateRound(s: BattleState): void {
  const q = s.roundQueue;
  if (!q?.length) return;
  for (const r of [...q]) {
    if (s.time < r.at) continue;
    q.splice(q.indexOf(r), 1);
    for (const e of r.effects) {
      const fx = startEffect(s, e, 'player', r.pos, r.dir, r.scale, r.skillId);
      if (e.kind === 'mechCharge' || e.kind === 'rubbing' || e.kind === 'tunnelRecall' || e.kind === 'settle' || e.kind === 'round' || e.kind === 'forgeShare' || e.kind === 'layerSwap' || e.kind === 'cardSlip' || e.kind === 'wager' || e.kind === 'skyFall' || e.kind === 'starShower' || e.kind === 'starMove' || e.kind === 'ventStoke' || e.kind === 'warmSteam' || e.kind === 'chop' || e.kind === 'axeRoar' || e.kind === 'whirl' || e.kind === 'maskReady' || e.kind === 'smokeRoll' || e.kind === 'podDrop' || e.kind === 'tailwind' || e.kind === 'sneeze' || e.kind === 'icicleFall' || e.kind === 'boltCall' || e.kind === 'javelin' || e.kind === 'boltStep' || e.kind === 'boulder' || e.kind === 'comeHere' || e.kind === 'gatherUp' || e.kind === 'goodNews' || e.kind === 'boltWard' || e.kind === 'rodBurst' || e.kind === 'harpoonRain' || e.kind === 'sailUp' || e.kind === 'twister' || e.kind === 'whiteNight' || e.kind === 'hotKettle' || e.kind === 'staffFall' || e.kind === 'spring' || e.kind === 'leadLight' || e.kind === 'drillOrder' || e.kind === 'volleyFire' || e.kind === 'fieldKit' || e.kind === 'gravPress' || e.kind === 'gravPull' || e.kind === 'gravLight' || e.kind === 'noonFlare' || e.kind === 'windDial' || e.kind === 'awning' || e.kind === 'whisper' || e.kind === 'tearDreams' || e.kind === 'sweetRest' || e.kind === 'overlap' || e.kind === 'refuge' || e.kind === 'snowSplit' || e.kind === 'snowBurst' || e.kind === 'snowLaunch' || e.kind === 'huskBurst' || e.kind === 'huskWall' || e.kind === 'shedArea' || e.kind === 'mirrorFlare' || e.kind === 'mirrorPolish' || e.kind === 'mirrorPlace' || e.kind === 'ruFertilize' || e.kind === 'ruTransplant' || e.kind === 'ruSeed') fx.owner = r.who;
    }
    pushFx(s, { x: r.pos.x, y: r.pos.y, at: s.time, kind: 'round', r: 120 });
    emit(s, 'ring', r.pos, NOTE_GOLD, { life: 0.6, size: 200 });
    sound(s, 'skill', r.pos);
  }
  if (!q.length) s.roundQueue = undefined;
  if (s.tempoFx?.length && s.time - s.tempoFx[0].at > FX_LIFE) s.tempoFx = s.tempoFx.filter((f) => s.time - f.at <= FX_LIFE);
}

/** 돌림노래가 다시 울릴 스킬의 이름 (단추·안내용) */
export const roundPendingName = (s: BattleState, who: MechanicOwner = 'player'): string | null => {
  const r = s.roundQueue?.find((x) => x.who === who);
  return r ? skillById.get(r.skillId)?.name ?? null : null;
};

/* ───────────── 궁극기 레퀴엠 ───────────── */

export function startRequiem(s: BattleState, sp: Extract<UltSpecial, { kind: 'requiem' }>, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({
    kind: 'requiem', who, start: s.time, until: s.time + sp.duration, beat: beatIndex(s.time) - 1,
    damage: sp.damage, bossMul: sp.bossMul, noteRadius: sp.noteRadius, noteShield: sp.noteShield, shieldCap: sp.shieldCap, notes: [], lastAt: -1,
  });
  // 장치가 있으면 지금 박부터 강박 (다음 공격 강화)
  const m = tempoMech(s, who);
  if (m) { const acc = accentOf(s, m, who); for (const u of s.units) if (u.controller === who && u.hp > 0) u.accent = acc; }
  s.flash = Math.max(s.flash, 0.3);
  sound(s, 'skill');
}

/** 한 틱 (ultRun.step, 궁극기 맥락 안). 계속 돌면 true */
export function stepRequiem(s: BattleState, ctx: BattleCtx, r: RequiemRun): boolean {
  if (r.notes.length && s.time - r.notes[0].at > 2.5) r.notes = r.notes.filter((n) => s.time - n.at <= 2.5);
  if (s.time >= r.until) return r.notes.length > 0 && s.time < r.until + 2.5;
  const now = beatIndex(s.time);
  while (r.beat < now) {
    r.beat++;
    r.lastAt = s.time;
    for (const e of [...s.units]) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || isStructure(e)) continue;
      damageUnit(s, ctx, e, r.damage * (isBoss(e) ? r.bossMul : 1), null, 999); // 울림은 장갑을 지난다
    }
    s.shake = Math.min(1, s.shake + 0.05);
    sound(s, 'boomSmall');
  }
  return true;
}

/** 레퀴엠 동안 적이 쓰러지면 (combat.onUnitKilled): 음표가 되어 곁의 내 병력에 보호막 */
export function requiemOnKill(s: BattleState, dead: UnitState): void {
  const r = s.ultRuns?.find((x): x is RequiemRun => x.kind === 'requiem' && s.time < x.until);
  if (!r || dead.side !== 'enemy') return;
  r.notes.push({ x: dead.pos.x, y: dead.pos.y, at: s.time });
  if (r.notes.length > 64) r.notes.shift();
  pushFx(s, { x: dead.pos.x, y: dead.pos.y, at: s.time, kind: 'note', r: r.noteRadius });
  const until = r.until + 6;
  for (const u of s.units) {
    if (u.controller !== r.who || u.hp <= 0 || isStructure(u) || dist2(u.pos, dead.pos) > r.noteRadius * r.noteRadius) continue;
    const def = unitById.get(u.defId);
    if (!def) continue;
    let b = u.buffs.find((x) => x.key === NOTE_KEY);
    if (!b) { b = { key: NOTE_KEY, until, modifiers: [{ stat: 'maxShield', op: 'add', value: 0 }] }; u.buffs.push(b); }
    const mod = b.modifiers[0];
    const add = Math.min(r.noteShield, r.shieldCap - mod.value);
    b.until = Math.max(b.until, until);
    if (add <= 0) continue;
    mod.value += add;
    refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + add);
  }
  emit(s, 'spark', dead.pos, NOTE_GOLD, { count: 4, speed: 60, life: 0.6, size: 2.2, dir: -Math.PI / 2, spread: 1 });
}

/** 레퀴엠 남은 비율 (그림·단추용) */
export const requiemLeft = (s: BattleState, r: RequiemRun): number => Math.max(0, Math.min(1, (r.until - s.time) / Math.max(0.01, r.until - r.start)));
