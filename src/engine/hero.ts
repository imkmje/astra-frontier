/**
 * (4.28) 영웅형 사령관: 사령관 본인이 전장에 강한 유닛으로 나온다.
 *  - 전투 시작 직후 기지 앞에 나오고, 쓰러지면 기다렸다가 기지에서 다시 나온다.
 *  - 사령관 유닛이 직접 잡은 적 수로 그 판 안에서 단계가 오른다(단계마다 perRank 수정자).
 *  - 주력 스킬은 사령관 유닛 곁(castRange)에서만 쓸 수 있다 — simulation.castSkill 이 heroCastCheck 를 부른다.
 * 주력('player')과 AI 아군('allyAI')이 같은 규칙을 쓰고, 상태는 s.heroes 에 따로 둔다.
 */
import { holdHere } from './holdHere';
import { commanderById, commanders, unitById } from '../data/roster';
import { chaDocOf, raiseHost, soulsAfterDeath } from './charonDoc';
import type { BattleCtx } from './combat';
import { emit, sound } from './fx';
import { radio } from './radio';
import { dropPoint, lxDocOf, queueDrop } from './lennoxDoc';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats, resolveGlobal } from './stats';
import type { BattleState, CommanderDef, HeroDef, HeroGuard, HeroState, UnitState, Vec2 } from './types';

export type HeroOwner = 'player' | 'allyAI';
export const HERO_RANK_KEY = 'heroRank';
/** 4.55 진화 단계 버프 키 */
export const HERO_EVO_KEY = 'heroEvo';
/** 4.56 카론 넋 버프 키 */
export const HERO_SOUL_KEY = 'heroSouls';
/** 레벨마다 부활 대기가 이만큼 줄어든다 (20레벨 -19초) */
const RESPAWN_PER_LEVEL = 1;
const RESPAWN_MIN = 20;

const commanderOf = (s: BattleState, who: HeroOwner): CommanderDef | undefined =>
  commanderById.get(who === 'player' ? s.loadout.mainCommanderId : s.ally?.commanderId ?? '');

export const heroDefOf = (s: BattleState, who: HeroOwner = 'player'): HeroDef | undefined => commanderOf(s, who)?.hero;

export function heroState(s: BattleState, who: HeroOwner = 'player'): HeroState | undefined {
  if (!heroDefOf(s, who)) return undefined;
  s.heroes ??= {};
  return (s.heroes[who] ??= { uid: null, respawnAt: 0, xp: 0, rank: 0, deaths: 0, level: who === 'allyAI' ? s.ally?.level ?? 1 : 1 });
}

/** 살아 있는 사령관 유닛 */
export function heroUnit(s: BattleState, who: HeroOwner = 'player'): UnitState | undefined {
  const st = s.heroes?.[who];
  if (!st || st.uid === null) return undefined;
  return s.units.find((u) => u.uid === st.uid && u.hp > 0);
}

export function respawnSecOf(def: HeroDef, level: number): number {
  return Math.max(RESPAWN_MIN, def.respawnSec - RESPAWN_PER_LEVEL * (Math.max(1, level) - 1));
}

const levelOf = (s: BattleState, who: HeroOwner) => s.heroes?.[who]?.level ?? 1;

/**
 * 4.54 외형 단계: 전투 중 단계(0~5)를 세 겹의 겉모습으로 묶는다.
 * 1단계부터 발밑 빛 고리, 3단계부터 무기 불꽃·떠도는 빛, 5단계(최고)에 머리 위 광륜.
 */
export const heroTier = (rank: number): 0 | 1 | 2 | 3 => (rank >= 5 ? 3 : rank >= 3 ? 2 : rank >= 1 ? 1 : 0);
/** 보스를 알아보는 거리 */
export const HERO_MEET_RANGE = 520;
const BOSS_IDS = new Set([...unitById.values()].filter((d) => d.tags.includes('boss')).map((d) => d.id));

/** 사령관 본인의 대사 (무전 자리에 초상화와 함께) */
export function heroSay(s: BattleState, who: HeroOwner, text: string): void {
  const c = commanderOf(s, who);
  if (!c) return;
  radio(s, c.name, text, 'good');
  s.radio[s.radio.length - 1].cmd = c.id;
}

/** 살아 있는 사령관 유닛 곁에 처음 들어온 보스가 있으면 한마디 */
function meetBosses(s: BattleState, who: HeroOwner, h: UnitState, def: HeroDef, st: HeroState): void {
  if (!def.lines) return;
  const r2 = HERO_MEET_RANGE * HERO_MEET_RANGE;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || !BOSS_IDS.has(e.defId)) continue;
    if ((e.pos.x - h.pos.x) ** 2 + (e.pos.y - h.pos.y) ** 2 > r2) continue;
    st.met ??= [];
    if (st.met.includes(e.uid)) continue;
    st.met.push(e.uid);
    heroSay(s, who, def.lines.boss[e.defId] ?? def.lines.boss.default);
    return;
  }
}

/** 지금 단계에서 켜진 진화 (높은 단계부터) */
export function heroEvolutions(def: HeroDef, rank: number): NonNullable<HeroDef['evolve']> {
  return (def.evolve ?? []).filter((e) => heroTier(rank) >= e.atTier).sort((a, b) => b.atTier - a.atTier);
}

/** 분신이 나오려면 사령관 곁(이 거리 안)에 적이 있어야 한다 */
const CLONE_FOE_RANGE = 420;

/** 4.55 잔상 분신: 진화가 켜졌고 곁에 적이 있으면 every 초마다 분신을 부른다 */
function updateClones(s: BattleState, ctx: BattleCtx, who: HeroOwner, h: UnitState, def: HeroDef, st: HeroState): void {
  const evo = heroEvolutions(def, st.rank).find((e) => e.clones);
  const c = evo?.clones;
  if (!c) return;
  if (st.cloneAt === undefined) { st.cloneAt = s.time + 1; return; }
  if (s.time < st.cloneAt) return;
  const r2 = CLONE_FOE_RANGE * CLONE_FOE_RANGE;
  if (!s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - h.pos.x) ** 2 + (e.pos.y - h.pos.y) ** 2 <= r2)) return;
  st.cloneAt = s.time + c.every;
  const nav = navOf(ctx.mission);
  for (let i = 0; i < c.count; i++) {
    const a = h.facing + Math.PI + (i - (c.count - 1) / 2) * 1.1;
    const at = { x: h.pos.x + Math.cos(a) * (h.radius * 2.4 + 10), y: h.pos.y + Math.sin(a) * (h.radius * 2.4 + 10) };
    if (nav && blockedAt(nav, at)) continue;
    const u = spawnUnit(s, c.unitId, 'player', who, at, h.order.type === 'idle' ? { type: 'idle' } : { ...h.order });
    if (!u) continue;
    u.echo = true; u.expireAt = s.time + c.life;
    u.facing = h.facing; u.turretAngle = h.facing;
    u.leapFrom = { ...h.pos }; u.leapAt = s.time;
    emit(s, 'flash', at, commanderOf(s, who)?.themeColor ?? '#7fe9ff', { life: 0.25, size: u.radius * 3 });
  }
}

function basePos(ctx: BattleCtx): Vec2 {
  const b = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  return b ? { x: b.pos.x + b.radius + 30, y: b.pos.y } : { x: 0, y: 0 };
}

/** 단계 버프를 지금 단계에 맞게 다시 건다 */
function applyRank(s: BattleState, u: UnitState, def: HeroDef, rank: number): void {
  u.buffs = u.buffs.filter((b) => b.key !== HERO_RANK_KEY);
  if (rank > 0 && def.perRank.length) {
    const modifiers = def.perRank.map((m) => ({ ...m, value: m.value * rank }));
    u.buffs.push({ modifiers, until: 1e9, key: HERO_RANK_KEY });
  }
  // 4.55 진화: 외형 단계가 이른 진화의 능력치를 줄곧 붙인다
  u.buffs = u.buffs.filter((b) => b.key !== HERO_EVO_KEY);
  const evoMods = (def.evolve ?? []).filter((e) => heroTier(rank) >= e.atTier).flatMap((e) => e.modifiers ?? []);
  if (evoMods.length) u.buffs.push({ modifiers: evoMods, until: 1e9, key: HERO_EVO_KEY });
  const before = u.stats.maxHp;
  refreshUnitStats(u, def.unit, s.modifiers[u.controller], s.time);
  // 단계가 올라 늘어난 최대 체력만큼 지금 체력도 채운다
  if (u.stats.maxHp > before) u.hp = Math.min(u.stats.maxHp, u.hp + (u.stats.maxHp - before));
}

/** 한 틱: 부활·단계 */
export function updateHeroes(s: BattleState, ctx: BattleCtx): void {
  for (const who of ['player', 'allyAI'] as const) {
    const def = heroDefOf(s, who);
    if (!def) continue;
    const st = heroState(s, who)!;
    if (st.evacuated) continue; // 철수 목표로 전장을 떠났다: 다시 나오지 않는다
    const alive = heroUnit(s, who);
    // 4.84 귀환 집중: 움직이라고 명령하면 취소, 시간이 차면 기지로
    if (st.recallUntil !== undefined) {
      if (!alive) st.recallUntil = undefined;
      else if (alive.order.type !== 'idle') cancelHeroRecall(s, who);
      else if (s.time >= st.recallUntil) finishHeroRecall(s, ctx, who);
    }
    if (alive) { meetBosses(s, who, alive, def, st); updateClones(s, ctx, who, alive, def, st); continue; }
    if (st.respawnAt === null) {
      // 방금 쓰러졌다
      st.deaths++;
      st.uid = null;
      // 4.56 카론: 쓰러지면 거둔 넋의 절반을 잃는다
      if (st.souls) st.souls = soulsAfterDeath(s, who, st.souls); // 카론 「꺼지지 않는 넋」 교리: 모두 잃는다
      st.respawnAt = s.time + respawnSecOf(def, levelOf(s, who)) * resolveGlobal('heroRespawn', 1, s.modifiers[who] ?? []);
      continue;
    }
    if (s.time < st.respawnAt) continue;
    const p = basePos(ctx);
    const u = spawnUnit(s, def.unit.id, 'player', who, who === 'player' ? p : { x: p.x, y: p.y + 60 });
    if (!u) continue;
    st.uid = u.uid;
    st.respawnAt = null;
    applyRank(s, u, def, st.rank);
    if (st.souls) applySouls(s, who, u, st.souls);
    emit(s, 'ring', u.pos, '#ffd166', { life: 0.7, size: 120 });
    // 레녹스 「낙하 충격」 교리: 싸우고 있는 내 병력 곁으로 곧장 떨어져 내려찍는다
    if (lxDocOf(s, who) === 'drop') {
      const to = dropPoint(s, u.pos, u.uid);
      if (to) { u.leapFrom = { ...u.pos }; u.leapAt = s.time; u.pos = to; }
      queueDrop(s, u, u.pos);
    }
  }
}

/** 4.81 영웅 경험: 막타 1(정예 3·보스·큰 적 8), 사령관 곁(HERO_ASSIST_RANGE)에서 다른 아군이 잡은 적은 그 1/3 */
export const HERO_ASSIST_RANGE = 360;
export const HERO_ASSIST_SHARE = 1 / 3;
export function heroKillWorth(victim: UnitState): number {
  const tags = unitById.get(victim.defId)?.tags ?? [];
  if (tags.includes('boss')) return 8;
  if (victim.elite) return 3;
  return 1;
}

/** 적이 쓰러졌을 때(combat.onUnitKilled): 막타를 친 사령관은 온전히, 곁에 있던 사령관은 도움 몫만큼 경험을 얻는다 */
export function heroCreditKill(s: BattleState, victim: UnitState): void {
  if (!s.heroes || victim.side !== 'enemy') return;
  const worth = heroKillWorth(victim);
  for (const who of ['player', 'allyAI'] as const) {
    const st = s.heroes[who];
    if (!st || st.uid === null) continue;
    const def = heroDefOf(s, who);
    if (!def) continue;
    let gain = 0;
    if (victim.lastAttacker !== undefined && st.uid === victim.lastAttacker) gain = worth;
    else {
      const u = heroUnit(s, who);
      if (u && u.hp > 0 && Math.hypot(u.pos.x - victim.pos.x, u.pos.y - victim.pos.y) <= HERO_ASSIST_RANGE) gain = worth * HERO_ASSIST_SHARE;
    }
    if (gain <= 0) continue;
    st.xp = Math.round((st.xp + gain) * 100) / 100;
    const rank = def.rankKills.filter((k) => st.xp >= k).length;
    if (rank > st.rank) {
      const tier = heroTier(rank), was = heroTier(st.rank);
      st.rank = rank;
      const u = heroUnit(s, who);
      if (u) {
        applyRank(s, u, def, rank);
        emit(s, 'ring', u.pos, '#ffd166', { life: 0.9, size: 160 });
        if (tier > was) emit(s, 'ring', u.pos, commanderOf(s, who)?.themeColor ?? '#ffd166', { life: 1.3, size: 260 });
      }
      if (tier > was && def.lines?.tier) heroSay(s, who, def.lines.tier[tier - 1]);
    }
  }
}

/**
 * 4.45 몸에서 쏘는 스킬(가슴 광선): 시작점을 사령관 자리로, 방향을 사령관 → 누른 곳으로 바꾸고 사령관이 그쪽을 본다.
 * 누른 곳이 사령관과 거의 겹치면 조준선 방향(dir)을 그대로 쓴다. 사령관이 없으면 null
 */
export function heroAim(s: BattleState, who: 'player' | 'allyAI', pos: Vec2, dir: number): { pos: Vec2; dir: number; uid: number } | null {
  const h = heroUnit(s, who);
  if (!h) return null;
  const dx = pos.x - h.pos.x, dy = pos.y - h.pos.y;
  const d = dx * dx + dy * dy > 400 ? Math.atan2(dy, dx) : dir;
  h.facing = d; h.turretAngle = d;
  return { pos: { ...h.pos }, dir: d, uid: h.uid };
}

/** 주력 스킬을 pos 에 쓸 수 있는가 (영웅형이 아니면 언제나 ok) */
export function heroCastCheck(s: BattleState, pos: Vec2): 'ok' | 'hero' | 'range' {
  const def = heroDefOf(s, 'player');
  if (!def) return 'ok';
  const h = heroUnit(s, 'player');
  if (!h) return 'hero';
  const r = def.castRange + h.radius;
  return (pos.x - h.pos.x) ** 2 + (pos.y - h.pos.y) ** 2 <= r * r ? 'ok' : 'range';
}

/** 사령관 유닛인가 (UI·렌더용) */
const HERO_UNITS = new Set(commanders.flatMap((c) => (c.hero ? [c.hero.unit.id] : [])));
/** 5.77 뛰는 소리: 강화복·기계만 추진기를 켜고, 맨몸이면 바람을 가른다 */
export const jumpSound = (id: string): 'thrust' | 'leap' => { const t = unitById.get(id)?.tags; return t?.includes('mech') || id.startsWith('lnx') ? 'thrust' : 'leap'; };
export const isHeroUnit = (u: { defId: string }) => HERO_UNITS.has(u.defId);
/** 사령관 유닛 정의 (없으면 undefined) */
export const heroUnitDef = (id: string) => (HERO_UNITS.has(id) ? unitById.get(id) : undefined);

/**
 * (4.43) 날아가 내려앉기: 사령관 유닛이 pos 로 순간 이동한다(추진 비행 연출은 렌더러가 맡는다).
 * 바위·벽 같은 막힌 칸이면 pos 에서 시작점 쪽으로 물러나며 처음 비어 있는 곳에 내린다 — 지형은 넘지 못한다는 규칙과 맞춘다:
 * 날아서 가도 막힌 곳 '위'에는 서지 못한다.
 */
export function heroLeap(s: BattleState, ctx: BattleCtx, pos: Vec2, who: HeroOwner = 'player'): boolean {
  const u = heroUnit(s, who);
  if (!u) return false;
  const nav = navOf(ctx.mission);
  const from = { ...u.pos };
  // 날아가지만 지형(바위·절벽)은 넘지 못한다: 길 위 첫 막힘 바로 앞에서 멈춘다
  let to = { ...from };
  const steps = 24;
  for (let k = 1; k <= steps; k++) {
    const p = { x: from.x + (pos.x - from.x) * (k / steps), y: from.y + (pos.y - from.y) * (k / steps) };
    if (nav && blockedAt(nav, p)) break;
    to = p;
  }
  if ((to.x - from.x) ** 2 + (to.y - from.y) ** 2 < 4) return false;
  emit(s, 'smoke', from, '#9fb4c0', { count: 6, speed: 60, life: 0.8, size: u.radius, drag: 1.5 });
  u.pos = to;
  u.order = { type: 'idle' };
  holdHere(u);
  u.leapFrom = from;
  u.leapAt = s.time;
  sound(s, jumpSound(u.defId), from);
  if (lxDocOf(s, who) === 'drop') queueDrop(s, u, to);
  return true;
}

/* ───────────── 4.56 카론: 넋 거두기 ───────────── */

type SoulMech = Extract<NonNullable<CommanderDef['mechanic']>, { type: 'soulHarvest' }>;
export const soulMechOf = (s: BattleState, who: HeroOwner): SoulMech | undefined => {
  const m = commanderOf(s, who)?.mechanic;
  return m?.type === 'soulHarvest' ? m : undefined;
};

/** 넋 n 개 만큼의 크기·체력·공격력을 다시 건다 (몸 크기는 유닛 정의 크기 기준) */
export function applySouls(s: BattleState, who: HeroOwner, u: UnitState, n: number): void {
  const m = soulMechOf(s, who);
  const def = unitById.get(u.defId);
  if (!m || !def) return;
  u.buffs = u.buffs.filter((b) => b.key !== HERO_SOUL_KEY);
  if (n > 0) u.buffs.push({ key: HERO_SOUL_KEY, until: 1e9, modifiers: [
    { stat: 'maxHp', op: 'mul', value: m.growHp * n },
    { stat: 'attackDamage', op: 'mul', value: m.growDmg * n },
  ] });
  const before = u.stats.maxHp;
  refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  if (u.stats.maxHp > before) u.hp = Math.min(u.stats.maxHp, u.hp + (u.stats.maxHp - before));
  else u.hp = Math.min(u.hp, u.stats.maxHp);
  u.radius = def.visual.size * (1 + m.growSize * n);
}

/** 잔향 파동이 pos 에서 터졌다(쓰러진 내 병력·망령의 마지막 파동): 곁의 카론이 넋 하나를 거둔다 */
export function heroAbsorbPulse(s: BattleState, who: HeroOwner, pos: Vec2): void {
  const m = soulMechOf(s, who);
  if (!m) return;
  const h = heroUnit(s, who);
  const st = s.heroes?.[who];
  if (!h || !st) return;
  if ((h.pos.x - pos.x) ** 2 + (h.pos.y - pos.y) ** 2 > m.growRange * m.growRange) return;
  // 카론 「망령 무리」 교리: 커지는 대신 그 자리에서 망령이 일어난다
  if (chaDocOf(s, who) === 'host') { raiseHost(s, null, who, pos, h); return; }
  const n = Math.min(m.growMax, (st.souls ?? 0) + 1);
  // 넋이 카론에게 빨려 드는 꼬리
  for (let k = 1; k <= 3; k++) emit(s, 'ember', { x: pos.x + (h.pos.x - pos.x) * k / 4, y: pos.y + (h.pos.y - pos.y) * k / 4 }, '#b9a6ff', { life: 0.45, size: 3 });
  if (n === st.souls) return;
  st.souls = n;
  applySouls(s, who, h, n);
  if (n === m.growMax) emit(s, 'ring', h.pos, '#b9a6ff', { life: 0.9, size: h.radius * 6 });
}

/** 4.81 뛰어든 직후 보호막: 받는 피해를 잠깐 줄인다 (다시 걸면 새로 시작) */
export const HERO_GUARD_KEY = 'heroGuard';
export function heroGuard(s: BattleState, u: UnitState, g: HeroGuard | undefined): void {
  if (!g || u.hp <= 0) return;
  const def = unitById.get(u.defId);
  if (!def) return;
  u.buffs = u.buffs.filter((b) => b.key !== HERO_GUARD_KEY);
  u.buffs.push({ key: HERO_GUARD_KEY, until: s.time + g.sec, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -g.reduce }] });
  refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  emit(s, 'ring', u.pos, '#dff3ff', { life: g.sec, size: u.radius * 4 });
}

/* ───────────── 4.82 귀환 ───────────── */

/** 귀환 재사용 대기(초) */
export const HERO_RECALL_CD = 50;
/** 이미 기지 곁이면 귀환하지 않는다 */
export const HERO_RECALL_NEAR = 320;
/** 귀환 뒤 회복: 6초 동안 초당 최대 체력의 2.5% (모두 15%) */
export const HERO_RECALL_REGEN = { sec: 6, perSec: 0.025 };
export const HERO_RECALL_KEY = 'heroRecall';
/** 4.84 귀환 집중(초): 이동안 제자리에 서서 싸우지 못한다. 움직이라고 명령하면 취소된다 */
export const HERO_RECALL_CHANNEL = 3;

export type RecallCheck = 'ok' | 'dead' | 'cooldown' | 'near' | 'channel';
export function heroRecallCheck(s: BattleState, ctx: BattleCtx, who: HeroOwner = 'player'): RecallCheck {
  const h = heroUnit(s, who);
  if (!h) return 'dead';
  const st = heroState(s, who)!;
  if ((st.recallAt ?? 0) > s.time) return 'cooldown';
  if (st.recallUntil !== undefined) return 'channel';
  const b = basePos(ctx);
  if ((h.pos.x - b.x) ** 2 + (h.pos.y - b.y) ** 2 < HERO_RECALL_NEAR ** 2) return 'near';
  return 'ok';
}

/**
 * (4.82) 영웅 귀환: 사령관 유닛이 곧장 기지 앞으로 돌아오고, 몇 초 동안 체력이 조금씩 찬다.
 * 기지로 곧장 달려드는 적(요람의 굴착기 등)을 한 몸으로는 막을 수 없는 영웅형의 약점을 메운다.
 * (4.84) 바로 돌아가지 않고 HERO_RECALL_CHANNEL 초 동안 제자리에서 집중한 뒤 돌아간다(너무 강했다).
 * 집중 중에는 싸우지 못하고, 움직이라고 명령하면 취소된다(재사용 대기도 걸리지 않는다).
 */
export function heroRecall(s: BattleState, ctx: BattleCtx, who: HeroOwner = 'player'): RecallCheck {
  const r = heroRecallCheck(s, ctx, who);
  if (r !== 'ok') return r;
  const h = heroUnit(s, who)!;
  const st = heroState(s, who)!;
  st.recallUntil = s.time + HERO_RECALL_CHANNEL;
  h.channelUntil = st.recallUntil;
  h.order = { type: 'idle' }; h.targetUid = null;
  const color = commanderOf(s, who)?.themeColor ?? '#ffd166';
  emit(s, 'ring', h.pos, color, { life: HERO_RECALL_CHANNEL, size: h.radius * 5 });
  sound(s, jumpSound(h.defId), h.pos);
  return 'ok';
}

/** (4.84) 귀환 집중을 멈춘다 (움직이라는 명령·쓰러짐) */
export function cancelHeroRecall(s: BattleState, who: HeroOwner = 'player'): boolean {
  const st = heroState(s, who);
  if (!st || st.recallUntil === undefined) return false;
  st.recallUntil = undefined;
  const h = heroUnit(s, who);
  if (h) h.channelUntil = undefined;
  return true;
}

/** (4.84) 집중이 끝나면 실제로 기지 앞으로 옮긴다 */
function finishHeroRecall(s: BattleState, ctx: BattleCtx, who: HeroOwner): void {
  const h = heroUnit(s, who)!;
  const st = heroState(s, who)!;
  st.recallUntil = undefined; h.channelUntil = undefined;
  const def = unitById.get(h.defId)!;
  const color = commanderOf(s, who)?.themeColor ?? '#ffd166';
  const b = basePos(ctx);
  const to = who === 'player' ? b : { x: b.x, y: b.y + 60 };
  emit(s, 'flash', h.pos, color, { life: 0.35, size: h.radius * 4 });
  emit(s, 'smoke', h.pos, '#9fb4c0', { count: 6, speed: 60, life: 0.7, size: h.radius, drag: 1.5 });
  h.pos = { ...to };
  h.order = { type: 'idle' };
  holdHere(h);
  st.recallAt = s.time + HERO_RECALL_CD;
  h.buffs = h.buffs.filter((x) => x.key !== HERO_RECALL_KEY);
  h.buffs.push({ key: HERO_RECALL_KEY, until: s.time + HERO_RECALL_REGEN.sec, modifiers: [{ stat: 'regen', op: 'add', value: HERO_RECALL_REGEN.perSec }] });
  refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
  emit(s, 'ring', h.pos, color, { life: 0.8, size: 130 });
  emit(s, 'flash', h.pos, color, { life: 0.35, size: h.radius * 4 });
  sound(s, jumpSound(h.defId), h.pos);
  if (lxDocOf(s, who) === 'drop') queueDrop(s, h, h.pos);
}

/**
 * (4.82) AI 아군·자동 대전이 귀환을 쓰는 규칙: 기지 곁(둘레 420)에 적이 4기 이상 붙었거나,
 * 영웅 체력이 25% 아래인데 곁에 적이 있으면 돌아온다.
 */
export function aiHeroRecall(s: BattleState, ctx: BattleCtx, who: HeroOwner): boolean {
  if (heroRecallCheck(s, ctx, who) !== 'ok') return false;
  const h = heroUnit(s, who)!;
  const b = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (!b) return false;
  const r = b.radius + 420;
  const atBase = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - b.pos.x) ** 2 + (e.pos.y - b.pos.y) ** 2 < r * r).length;
  const nearHero = s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - h.pos.x) ** 2 + (e.pos.y - h.pos.y) ** 2 < 300 ** 2);
  if (atBase >= 4 || (h.hp < h.stats.maxHp * 0.25 && nearHero)) return heroRecall(s, ctx, who) === 'ok';
  return false;
}
