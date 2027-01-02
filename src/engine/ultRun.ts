/**
 * 4.51 여러 틱에 걸쳐 도는 궁극기 — 모함 통과(세라프) · 비행 포격(레녹스) · 거신 폭주(브란).
 * castUlt 가 startUltRun 으로 시작하고, updateUlt 가 매 틱 updateUltRuns 를 부른다.
 */
import { unitById } from '../data/roster';
import { applyBurn, BURN_COLOR, damageArea, damagePoint, damageUnit, dist2, drainHeal, type BattleCtx } from './combat';
import { startEffect } from './effects';
import { inUltOf, ULT_BOSS_MUL as BOSS_MUL } from './ultPower';
import { emit, sound } from './fx';
import { heroAbsorbPulse, heroGuard, heroUnit } from './hero';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import { BRAWL_COLOR, brawlOf, setFury } from './brawl';
import { startGenesis, stepGenesis } from './exmachina';
import { startLastScales, stepLastScales } from './aurea';
import { readVerdict } from './verdict';
import { startRequiem, stepRequiem } from './tempo';
import { startAllIn, stepAllIn } from './cards';
import { startPeak, stepPeak } from './vents';
import { startNight, stepNight } from './dreams';
import { startHours, stepHours } from './sundial';
import { startFalls, stepFalls } from './weight';
import { startRollCall, stepRollCall } from './medal';
import { startParade, stepParade } from './pilgrim';
import { startCross, stepCross } from './dash';
import { startChoir, stepChoir } from './mimic';
import { startSea, stepSea } from './pour';
import { startReturn, stepReturn } from './wear';
import { startRise, stepRise } from './coldRoom';
import { startLastLine, stepLastLine } from './writ';
import { startBook, stepBook } from './study';
import { startFront, stepFront } from './swap';
import { startGateWalk, stepGateWalk } from './phalanx';
import { startSkyPick, stepSkyPick } from './rod';
import { startStormFront, stepStormFront } from './storm';
import { startLowSky, stepLowSky } from './aurora';
import { startGreatTree, stepGreatTree } from './axes';
import { startMaskStage, stepMaskStage } from './masks';
import { startHighNoon, stepHighNoon } from './bounty';
import { startReplySky, stepReplySky } from './flock';
import { startPole, stepPole } from './stars';
import { startSupernova, stepSupernova } from './forge';
import { startWorlds, stepWorlds } from './janu';
import { startWall, stepWall } from './avalanche';
import { startGreatShed, stepGreatShed } from './shed';
import { startKaleido, stepKaleido } from './mirror';
import { startEleventh, stepEleventh } from './bulkhead';
import { startSeason, stepSeason } from './garden';
import type { BattleState, ProjectileDef, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

/** 유성락 한 번 뛰기의 마디 (화면 연출과 엔진이 함께 쓴다): 0~30% 솟구침 → 30~50% 하늘에서 옮겨 감 → 50~100% 내리꽂힘 */
export const DIVE_RISE_END = 0.3, DIVE_FALL_START = 0.5;
/** 4.76.2 버튼을 누르고 이만큼(초) 지나도 자리를 안 고르면 제자리로 내려온다 */
export const DIVE_HOLD_MAX = 8;

/** 4.67 레녹스 비행 포격 광선 (그림만: 피해는 damageArea 로 따로 준다) */
const SKY_RAY: ProjectileDef = { style: 'rail', speed: 0, color: '#ffe9a8', trailLength: 0, splashRadius: 0, fromY: 6, linger: 0.45, beamWidth: 2.4 };
/** 4.56 망자의 행진: 끝날 때 터지는 파동 반지름·빛 */
const MARCH_BURST_R = 90;
const MARCH_COLOR = '#b9a6ff';
/** 4.70 유성락 얼음빛 */
const METEOR_COLOR = '#9fc8ff';
/** 4.77 대맥동: 기 모으는 동안 받는 피해 줄이기 버프 키 */
const HEART_GUARD = 'heartGuard';
/** 5.7.0 대맥동 일격이 깎은 체력 중 자르칸이 되찾는 몫 */
export const HEART_DRAIN = 0.3;
/** 4.74 격류 물빛 */
export const WATER_COLOR = '#38c8ff';
const isBossOrFixed = (u: UnitState): boolean => {
  const t = unitById.get(u.defId)?.tags ?? [];
  return t.includes('boss') || t.includes('structure') || u.stats.moveSpeed <= 0;
};

/** 시작. 처리했으면 true (그 밖의 special 은 mechanics.ts 의 ultSpecial 이 맡는다) */
export function startUltRun(s: BattleState, ctx: BattleCtx, sp: UltSpecial, pos: Vec2, dir: number, who: MechanicOwner, length = 0): boolean {
  const runs = (s.ultRuns ??= []);
  if (sp.kind === 'eleventh') { const h = heroUnit(s, who); if (h) runs.push(startEleventh(s, sp, who, h)); return true; }
  if (sp.kind === 'genesis') { startGenesis(s, sp, who); return true; }
  if (sp.kind === 'lastScales') { startLastScales(s, sp, who); return true; }
  if (sp.kind === 'carrierPass') {
    const from = { ...pos }, to = { x: pos.x + Math.cos(dir) * length, y: pos.y + Math.sin(dir) * length };
    const c = spawnUnit(s, sp.carrierId, 'player', who, from);
    if (c) {
      c.expireAt = s.time + sp.duration; c.invulnUntil = s.time + sp.duration;
      c.facing = dir; c.turretAngle = dir;
    }
    runs.push({ kind: 'carrierPass', who, from, to, start: s.time, until: s.time + sp.duration, dropped: 0, count: sp.count, unitId: sp.unitId, life: sp.life, carrier: c?.uid ?? null });
    return true;
  }
  if (sp.kind === 'requiem') { startRequiem(s, sp, who); return true; }
  if (sp.kind === 'greatTree') { startGreatTree(s, sp, pos, who); return true; }
  if (sp.kind === 'maskStage') { startMaskStage(s, sp, who); return true; }
  if (sp.kind === 'highNoon') { startHighNoon(s, sp, who); return true; }
  if (sp.kind === 'replySky') { startReplySky(s, sp, pos, who); return true; }
  if (sp.kind === 'twelveCross') { startCross(s, sp, pos, who); return true; }
  if (sp.kind === 'beforeAll') { startFront(s, sp, who); return true; }
  if (sp.kind === 'valleyChoir') { startChoir(s, sp, pos, who); return true; }
  if (sp.kind === 'oneSea') { startSea(s, sp, pos, who); return true; }
  if (sp.kind === 'guardReturn') { startReturn(s, sp, who); return true; }
  if (sp.kind === 'allRise') { startRise(s, sp, pos, who); return true; }
  if (sp.kind === 'lastLine') { startLastLine(s, sp, pos, who); return true; }
  if (sp.kind === 'openBook') { startBook(s, sp, pos, who); return true; }
  if (sp.kind === 'gateWalk') { startGateWalk(s, sp, pos, who); return true; }
  if (sp.kind === 'skyPick') { startSkyPick(s, sp, who); return true; }
  if (sp.kind === 'stormFront') { startStormFront(s, sp, pos, who); return true; }
  if (sp.kind === 'lowSky') { startLowSky(s, sp, pos, who); return true; }
  if (sp.kind === 'endlessParade') { startParade(s, sp, pos, who); return true; }
  if (sp.kind === 'rollCall') { startRollCall(s, sp, pos, who); return true; }
  if (sp.kind === 'threeFalls') { startFalls(s, sp, pos, who); return true; }
  if (sp.kind === 'twelveNoons') { startHours(s, sp, pos, who); return true; }
  if (sp.kind === 'longNight') { startNight(s, sp, pos, who); return true; }
  if (sp.kind === 'wokenPeak') { startPeak(s, sp, pos, who); return true; }
  if (sp.kind === 'poleStar') { startPole(s, sp, who); return true; }
  if (sp.kind === 'allIn') { startAllIn(s, ctx, sp, who); return true; }
  if (sp.kind === 'supernova') { startSupernova(s, sp, who); return true; }
  if (sp.kind === 'twoWorlds') { startWorlds(s, sp, who); return true; }
  if (sp.kind === 'avalancheWall') { startWall(s, ctx, sp, pos, who); return true; }
  if (sp.kind === 'greatShed') { startGreatShed(s, ctx, sp, who); return true; }
  if (sp.kind === 'kaleidoscope') { startKaleido(s, sp, who); return true; }
  if (sp.kind === 'fullSeason') { startSeason(s, sp, who); return true; }
  if (sp.kind === 'verdictReading') {
    // 5.31 판결문 낭독 (카논): 판결을 기입만 한다. 내려지는 것은 verdict.updateVerdicts 가 (궁극기 맥락 밖에서) 맡는다
    readVerdict(s, sp, pos, who);
    return true;
  }
  if (sp.kind === 'runawayTrain') {
    // 5.24 폭주 기관차 (로코): 지도 안으로 들인 선을 따라 달린다 (시작점이 지도 밖이면 끝점 쪽으로 당긴다)
    const { width, height } = ctx.mission.map;
    const fit = (p: Vec2) => ({ x: Math.max(12, Math.min(width - 12, p.x)), y: Math.max(12, Math.min(height - 12, p.y)) });
    const from = fit(pos);
    const L = Math.min(length, rayInside(from, dir, width, height));
    const to = { x: from.x + Math.cos(dir) * L, y: from.y + Math.sin(dir) * L };
    const c = spawnUnit(s, sp.unitId, 'player', who, { ...from });
    if (c) {
      c.expireAt = s.time + sp.duration + 0.1; c.invulnUntil = s.time + sp.duration + 0.1;
      c.facing = Math.atan2(to.y - from.y, to.x - from.x); c.turretAngle = c.facing;
    }
    runs.push({ kind: 'runawayTrain', who, uid: c?.uid ?? null, from, to, start: s.time, until: s.time + sp.duration, width: sp.width, ramDamage: sp.ramDamage, push: sp.push,
      blastRadius: sp.blastRadius, blastDamage: sp.blastDamage, bossMul: sp.bossMul, hit: [], next: s.time });
    emit(s, 'smoke', from, '#e8e4dc', { count: 10, speed: 80, life: 1.4, size: 18, drag: 1 });
    sound(s, 'boomSmall', from);
    return true;
  }
  if (sp.kind === 'skyStrike') {
    const h = heroUnit(s, who);
    if (!h) return true;
    const until = s.time + sp.duration;
    h.invulnUntil = Math.max(h.invulnUntil ?? 0, until);
    h.skyFrom = s.time; h.skyUntil = until;
    h.slowFactor = 0; h.slowUntil = Math.max(h.slowUntil, until);
    h.cooldown = Math.max(h.cooldown, sp.duration); // 평소 공격 대신 포격
    h.vel.x = 0; h.vel.y = 0;
    runs.push({ kind: 'skyStrike', who, uid: h.uid, until, next: s.time + 0.6, radius: sp.radius, interval: sp.interval, damage: sp.damage, splash: sp.splash });
    emit(s, 'ring', h.pos, '#ffd36b', { life: 0.8, size: sp.radius * 2 });
    return true;
  }
  if (sp.kind === 'rampage') {
    const h = heroUnit(s, who);
    if (!h) return true;
    // 이미 폭주 중이면 시간만 늘린다 (크기가 두 번 커지지 않게)
    const cur = runs.find((r): r is Extract<UltRun, { kind: 'rampage' }> => r.kind === 'rampage' && r.uid === h.uid);
    if (cur) { cur.until = s.time + sp.duration; return true; }
    runs.push({ kind: 'rampage', who, uid: h.uid, until: s.time + sp.duration, next: s.time, baseRadius: h.radius, reach: sp.reach, interval: sp.interval, damage: sp.damage, push: sp.push });
    h.radius *= sp.grow;
    emit(s, 'ring', h.pos, '#ff9a3c', { life: 0.8, size: h.radius * 5 });
    emit(s, 'debris', h.pos, '#6b5a44', { count: 14, speed: 180, life: 0.9, size: 4 });
    return true;
  }
  if (sp.kind === 'rift') {
    // 내 기지 → 틈 방향으로 (적이 온 쪽, 뒤로) 튕겨 낸다
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
    const dir = base ? Math.atan2(pos.y - base.y, pos.x - base.x) : 0;
    runs.push({ kind: 'rift', who, pos: { ...pos }, r: sp.radius, until: s.time + sp.duration, dur: sp.duration, dir, throwDist: sp.throwDist, stun: sp.stun, damage: sp.damage, next: s.time, hit: {} });
    emit(s, 'ring', pos, '#c9a6ff', { life: 1, size: sp.radius * 2.4 });
    emit(s, 'flash', pos, '#e6d6ff', { life: 0.3, size: sp.radius * 1.5 });
    return true;
  }
  if (sp.kind === 'deadMarch') {
    const h = heroUnit(s, who);
    if (!h) return true;
    const until = s.time + sp.duration;
    // 최근 window 초 안에 쓰러진 내 병력 가운데 강한 것부터
    const all = s.graves ?? [];
    const fresh = all.filter((g) => g.who === who && g.at >= s.time - sp.window).sort((a, b) => b.maxHp - a.maxHp).slice(0, sp.max);
    s.graves = all.filter((g) => !fresh.includes(g));
    const nav = navOf(ctx.mission);
    const { width, height } = ctx.mission.map;
    const uids: number[] = [];
    fresh.forEach((g, i) => {
      const a = (i / Math.max(1, fresh.length)) * Math.PI * 2 + 0.4;
      const rr = h.radius * 2.2 + 24 + (i % 3) * 18;
      let p = { x: Math.max(8, Math.min(width - 8, h.pos.x + Math.cos(a) * rr)), y: Math.max(8, Math.min(height - 8, h.pos.y + Math.sin(a) * rr)) };
      if (nav && blockedAt(nav, p)) p = { ...h.pos };
      const u = spawnUnit(s, g.defId, 'player', who, p, h.order.type === 'idle' ? { type: 'idle' } : { ...h.order });
      if (!u) return;
      u.echo = true; u.expireAt = until + 0.1; u.invulnUntil = until;
      u.leapFrom = { ...h.pos }; u.leapAt = s.time;
      uids.push(u.uid);
      emit(s, 'smoke', p, '#6d6480', { count: 4, speed: 40, life: 0.9, size: 12, drag: 1.2 });
    });
    runs.push({ kind: 'deadMarch', who, uids, until, burst: sp.burst });
    emit(s, 'ring', h.pos, MARCH_COLOR, { life: 1, size: 260 });
    return true;
  }
  if (sp.kind === 'phaseStorm') {
    const h = heroUnit(s, who);
    if (!h) return true;
    const until = s.time + sp.duration;
    h.invulnUntil = Math.max(h.invulnUntil ?? 0, until);
    h.cooldown = Math.max(h.cooldown, sp.duration); // 평소 공격 대신 건너 베기
    runs.push({ kind: 'phaseStorm', who, uid: h.uid, center: { ...h.pos }, until, next: s.time + 0.15, radius: sp.radius, interval: sp.interval, damage: sp.damage, splash: sp.splash });
    emit(s, 'ring', h.pos, '#7fe9ff', { life: 0.8, size: sp.radius * 2 });
    emit(s, 'flash', h.pos, '#e8fdff', { life: 0.25, size: 90 });
    return true;
  }
  if (sp.kind === 'firestorm') {
    const k = Math.max(1, s.areaMul?.[who] ?? 1);
    runs.push({ kind: 'firestorm', who, from: { ...pos }, dir, dist: Math.max(0, length), pos: { ...pos }, targetUid: null, last: s.time, retarget: s.time, speed: sp.speed, seek: sp.seek * k, start: s.time, until: s.time + sp.duration, next: s.time + 0.2, nextPool: s.time + 0.3,
      radius: sp.radius * k, interval: sp.interval, damage: sp.damage, burn: sp.burn, poolEvery: sp.poolEvery, poolRadius: sp.poolRadius * k, poolDps: sp.poolDps, poolLife: sp.poolLife });
    emit(s, 'ring', pos, BURN_COLOR, { life: 0.6, size: sp.radius * 2 * k });
    emit(s, 'ember', pos, '#ffb347', { count: 20, speed: 160, life: 0.8, size: 3.5 });
    sound(s, 'boomBig');
    return true;
  }
  if (sp.kind === 'maelstrom') {
    // 조준 원이 넓어진 만큼 소용돌이도 같이 넓힌다 (scaleTargeting 과 같은 배수)
    const k = Math.max(1, s.areaMul?.[who] ?? 1);
    runs.push({ kind: 'maelstrom', who, pos: { ...pos }, start: s.time, until: s.time + sp.duration, next: s.time + 0.1, radius: sp.radius * k, interval: sp.interval, damage: sp.damage, pull: sp.pull, slow: sp.slow, burstRadius: sp.burstRadius * k, burstDamage: sp.burstDamage, throwDist: sp.throwDist, stun: sp.stun });
    emit(s, 'ring', pos, WATER_COLOR, { life: 0.9, size: sp.radius * k * 2.2 });
    emit(s, 'spark', pos, '#e6fbff', { count: 18, speed: 200, life: 0.7, size: 2.5 });
    sound(s, 'boomBig', pos);
    return true;
  }
  if (sp.kind === 'heartbeat') {
    const h = heroUnit(s, who);
    if (!h) return true;
    const foe = heartTarget(s, h, sp.pickRadius);
    // 투지 1당 피해 +furyBonus, 쓰면 투지 0
    const fury = brawlOf(s, who).fury;
    setFury(s, who, 0);
    const hit = s.time + sp.charge;
    h.buffs = h.buffs.filter((b) => b.key !== HEART_GUARD);
    h.buffs.push({ key: HEART_GUARD, until: hit + 0.1, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -sp.guard }] });
    const def = unitById.get(h.defId);
    if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
    h.cooldown = Math.max(h.cooldown, sp.charge + 0.15);
    h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
    const at = foe ? { ...foe.pos } : { x: h.pos.x + Math.cos(h.facing) * 50, y: h.pos.y + Math.sin(h.facing) * 50 };
    runs.push({ kind: 'heartbeat', who, uid: h.uid, targetUid: foe?.uid ?? null, at, anchor: { ...h.pos }, start: s.time, hit, next: s.time, beats: 0,
      mul: 1 + sp.furyBonus * fury, damage: sp.damage, radius: sp.radius * Math.max(1, s.areaMul?.[who] ?? 1), splash: sp.splash, push: sp.push, bossMul: sp.bossMul });
    emit(s, 'ring', h.pos, BRAWL_COLOR, { life: 0.6, size: 120 });
    return true;
  }
  if (sp.kind === 'abyssShot') {
    // 5.14 천 길 아래의 화살 (테레스): 제자리에서 겨누기 시작한다. 방향은 테레스 → 누른 곳 (거의 겹치면 조준선 방향)
    const h = heroUnit(s, who);
    if (!h) return true;
    const dx = pos.x - h.pos.x, dy = pos.y - h.pos.y;
    const d = dx * dx + dy * dy > 400 ? Math.atan2(dy, dx) : dir;
    h.facing = d; h.turretAngle = d;
    h.cooldown = Math.max(h.cooldown, sp.aim + 0.3);
    h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
    runs.push({ kind: 'abyssShot', who, uid: h.uid, anchor: { ...h.pos }, dir: d, start: s.time, fire: s.time + sp.aim, next: s.time,
      width: sp.width * Math.max(1, s.areaMul?.[who] ?? 1), damage: sp.damage, bossMul: sp.bossMul });
    emit(s, 'ring', h.pos, ABYSS_COLOR, { life: 0.6, size: 110 });
    sound(s, 'leap', h.pos);
    return true;
  }
  if (sp.kind === 'meteorDive') {
    const h = heroUnit(s, who);
    if (!h) return true;
    const to = diveLanding(ctx, h.pos, pos);
    // 4.76.2: 버튼을 눌러 이미 떠 있으면 솟구친 다음 마디부터 (아직 오르는 중이면 그 오름을 그대로 이어 간다)
    let start = s.time;
    if (h.diveHold !== undefined) start = Math.max(h.diveHold, s.time - DIVE_RISE_END * sp.rise);
    h.diveHold = undefined; h.diveHoldT = undefined;
    const land = start + sp.rise;
    h.invulnUntil = land + 0.3;
    h.slowFactor = 0; h.slowUntil = Math.max(s.time, land);
    h.cooldown = Math.max(0, land - s.time);
    h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
    h.diveFrom = { ...h.pos }; h.diveTo = { ...to }; h.diveAt = start; h.diveLand = land;
    runs.push({ kind: 'meteorDive', who, uid: h.uid, to, land, next: s.time, radius: sp.radius, damage: sp.damage, freeze: sp.freeze, push: sp.push, guard: sp.guard });
    emit(s, 'debris', h.pos, '#cfe2ff', { count: 12, speed: 160, life: 0.7, size: 3 });
    emit(s, 'ring', h.pos, METEOR_COLOR, { life: 0.5, size: 90 });
    return true;
  }
  return false;
}

/** 5.14 천 길 아래의 화살: 조준선(가늘게 깜빡임)·쏜 화살(굵게 남음) — 그림만, 피해는 따로 */
const ABYSS_COLOR = '#8fe0cf';
const ABYSS_AIM: ProjectileDef = { style: 'rail', speed: 0, color: '#ff6a5a', trailLength: 0, splashRadius: 0, linger: 0.22, beamWidth: 0.6 };
const ABYSS_SHOT: ProjectileDef = { style: 'rail', speed: 0, color: '#eafff8', trailLength: 0, splashRadius: 0, linger: 1.0, beamWidth: 5 };

/** from 에서 dir 쪽으로 지도 끝까지 */
export function lineToEdge(ctx: BattleCtx, from: Vec2, dir: number): Vec2 {
  const { width, height } = ctx.mission.map;
  const cx = Math.cos(dir), cy = Math.sin(dir);
  let t = Infinity;
  if (cx > 1e-6) t = Math.min(t, (width - from.x) / cx); else if (cx < -1e-6) t = Math.min(t, -from.x / cx);
  if (cy > 1e-6) t = Math.min(t, (height - from.y) / cy); else if (cy < -1e-6) t = Math.min(t, -from.y / cy);
  if (!Number.isFinite(t) || t < 0) t = 0;
  return { x: from.x + cx * t, y: from.y + cy * t };
}

function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

/** 5.14 천 길 아래의 화살 한 틱: 겨누기(조준선) → 한 줄로 꿰뚫기. 테레스가 쓰러지면 쏘지 못하고 끝난다 */
function stepAbyssShot(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'abyssShot' }>, h: UnitState | undefined): boolean {
  if (!h) return false;
  const end = lineToEdge(ctx, r.anchor, r.dir);
  const aim = (def: ProjectileDef) => s.projectiles.push({
    id: s.nextId++, ownerUid: h.uid, side: 'player', from: { ...r.anchor }, pos: { ...end }, target: { ...end },
    targetUid: null, targetPointId: null, damage: 0, siegeMultiplier: 1, def, progress: 1, trail: [], impacted: false, fade: 0,
  });
  if (s.time < r.fire) {
    // 버티고 서서 겨눈다 (밀려도 제자리, 쏘지 않는다)
    h.pos = { ...r.anchor }; h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
    h.facing = r.dir; h.turretAngle = r.dir;
    h.cooldown = Math.max(h.cooldown, r.fire - s.time + 0.2);
    if (s.time >= r.next) {
      // 남은 시간이 줄수록 조준선이 빨리 깜빡인다
      const left = (r.fire - s.time) / Math.max(0.01, r.fire - r.start);
      r.next = s.time + 0.12 + 0.2 * left;
      aim(ABYSS_AIM);
      const L = Math.hypot(end.x - r.anchor.x, end.y - r.anchor.y);
      for (let k = 1; k <= 6; k++) {
        const f = (k + (1 - left) * 0.5) / 7;
        emit(s, 'ember', { x: r.anchor.x + (end.x - r.anchor.x) * f, y: r.anchor.y + (end.y - r.anchor.y) * f }, ABYSS_COLOR, { life: 0.35, size: 2.2 + 2 * (1 - left) });
      }
      emit(s, 'ring', h.pos, ABYSS_COLOR, { life: 0.3, size: 40 + 50 * (1 - left) });
      if (L > 0) sound(s, 'shotBeam', h.pos);
    }
    return true;
  }
  // 쏜다: 선 위의 적 모두 (보스는 bossMul 배), 적 시설 지점은 절반
  const half = r.width / 2;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    if (segDist(u.pos, r.anchor, end) > half + u.radius) continue;
    const boss = unitById.get(u.defId)?.tags.includes('boss');
    damageUnit(s, ctx, u, r.damage * (boss ? r.bossMul : 1), h.uid, 999);
    emit(s, 'spark', u.pos, '#eafff8', { count: 5, speed: 150, life: 0.35, size: 2.4 });
  }
  for (const p of ctx.mission.map.points) {
    const st = s.points[p.id];
    if (!st || st.hp === null || st.hp <= 0 || st.owner !== 'enemy') continue;
    if (segDist(p.pos, r.anchor, end) <= half + p.radius) damagePoint(s, p.id, r.damage * 0.5, p.pos);
  }
  aim(ABYSS_SHOT);
  h.recoil = 1; h.cooldown = Math.max(h.cooldown, 0.6);
  emit(s, 'flash', h.pos, '#eafff8', { life: 0.3, size: 120 });
  emit(s, 'ring', h.pos, ABYSS_COLOR, { life: 0.8, size: 200 });
  for (let k = 1; k <= 10; k++) emit(s, 'debris', { x: r.anchor.x + (end.x - r.anchor.x) * k / 11, y: r.anchor.y + (end.y - r.anchor.y) * k / 11 }, '#6a5a44', { count: 2, speed: 90, life: 0.6, size: 2.6 });
  s.shake = Math.min(1, s.shake + 0.55);
  sound(s, 'shotRail', h.pos);
  sound(s, 'boomBig', h.pos);
  return false;
}

/** 4.77 대맥동이 노릴 적: 영웅 곁(r)의 보스 > 중장갑 > 장갑 > 체력 큰 적 (결투 상대 고르기와 같은 규칙) */
export function heartTarget(s: BattleState, h: UnitState, r: number): UnitState | undefined {
  let best: UnitState | undefined, bs = -1;
  for (const e of s.units) {
    if (e.side === h.side || e.hp <= 0) continue;
    if (dist2(e.pos, h.pos) > (r + e.radius) ** 2) continue;
    const def = unitById.get(e.defId);
    if (!def || def.tags.includes('structure')) continue;
    const tier = def.tags.includes('boss') ? 3 : def.tags.includes('heavy') ? 2 : def.tags.includes('armored') ? 1 : 0;
    const score = tier * 1e12 + e.stats.maxHp;   // 단계가 먼저, 같은 단계면 체력 큰 적
    if (score > bs) { bs = score; best = e; }
  }
  return best;
}

/** 4.77 대맥동 한 틱: 기 모으기(심장 박동 고리·빨려 드는 흙먼지) → 일격 */
function stepHeartbeat(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'heartbeat' }>, h: UnitState | undefined): boolean {
  if (!h) return false;
  const foe = r.targetUid !== null ? s.units.find((u) => u.uid === r.targetUid && u.hp > 0) : undefined;
  if (foe) r.at = { ...foe.pos };
  const face = Math.atan2(r.at.y - h.pos.y, r.at.x - h.pos.x);
  if (Math.hypot(r.at.x - h.pos.x, r.at.y - h.pos.y) > 4) { h.facing = face; h.turretAngle = face; }
  if (s.time < r.hit) {
    // 버티기: 밀려도 제자리, 기절도 풀린다 (스스로 주먹은 거두고 기를 모은다)
    h.pos = { ...r.anchor }; h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
    if (h.slowUntil > s.time) h.slowUntil = s.time;
    h.cooldown = Math.max(h.cooldown, r.hit - s.time + 0.1);
    if (s.time >= r.next) {
      // 쿵, 쿵: 박동이 점점 빨라진다
      const left = (r.hit - s.time) / Math.max(0.01, r.hit - r.start);
      r.next = s.time + 0.16 + 0.26 * left;
      r.beats++;
      emit(s, 'ring', h.pos, BRAWL_COLOR, { life: 0.35, size: 60 + 40 * (1 - left) });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + r.beats;
        const p = { x: h.pos.x + Math.cos(a) * 150, y: h.pos.y + Math.sin(a) * 150 };
        emit(s, 'smoke', p, '#9a8478', { count: 1, speed: 260, life: 0.5, size: 10, dir: a + Math.PI, spread: 0.2, drag: 0.5 });
      }
      emit(s, 'ember', h.pos, '#ff8a94', { count: 3, speed: 40, life: 0.5, size: 2.6, dir: -Math.PI / 2, spread: 1 });
      sound(s, 'baseHit', h.pos);
    }
    return true;
  }
  // 일격
  h.buffs = h.buffs.filter((b) => b.key !== HEART_GUARD);
  const def = unitById.get(h.defId);
  if (def) refreshUnitStats(h, def, s.modifiers[h.controller], s.time);
  h.recoil = 1; h.cooldown = Math.max(h.cooldown, 0.4);
  const c = { ...r.at };
  const bossK = (u: UnitState) => (unitById.get(u.defId)?.tags.includes('boss') ? r.bossMul : 1);
  // 5.7.0 흡혈: 일격으로 깎은 체력의 30%를 자르칸이 되찾는다
  let dealt = 0;
  if (foe) { const b = foe.hp; damageUnit(s, ctx, foe, r.damage * r.mul * bossK(foe), h.uid, 999); dealt += Math.max(0, b - Math.max(0, foe.hp)); }
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (const u of s.units) {
    if (u.side === h.side || u.hp <= 0 || u === foe) continue;
    const dx = u.pos.x - c.x, dy = u.pos.y - c.y, d = Math.hypot(dx, dy);
    if (d > r.radius + u.radius) continue;
    const edge = Math.min(1, d / r.radius);
    const before = u.hp;
    damageUnit(s, ctx, u, r.splash * r.mul * (1 - 0.5 * edge) * bossK(u), h.uid);
    dealt += Math.max(0, before - Math.max(0, u.hp));
    if (u.hp <= 0 || isBossOrFixed(u)) continue;
    const ux = d > 0.5 ? dx / d : Math.cos(u.uid), uy = d > 0.5 ? dy / d : Math.sin(u.uid);
    const push = r.push * (1 - 0.5 * edge);
    const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * push)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * push)) };
    if (nav && blockedAt(nav, to)) continue;
    u.leapFrom = { ...u.pos }; u.leapAt = s.time;
    u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  }
  if (dealt > 0 && h.hp > 0) {
    drainHeal(s, h, dealt * HEART_DRAIN);
    emit(s, 'ember', h.pos, '#ff5a6a', { count: 14, speed: 90, life: 0.8, size: 3, dir: -Math.PI / 2, spread: 1.2 });
  }
  // 묵직한 한 방: 하얀 섬광 · 충격파 고리 셋 · 흙더미 · 히트스톱 · 강한 흔들림
  emit(s, 'flash', c, '#ffffff', { life: 0.3, size: r.radius * 2 });
  emit(s, 'ring', c, '#ffffff', { life: 0.35, size: r.radius * 0.9 });
  emit(s, 'ring', c, BRAWL_COLOR, { life: 0.7, size: r.radius * 2 });
  emit(s, 'ring', c, '#ffb0b8', { life: 1.1, size: r.radius * 2.8 });
  emit(s, 'debris', c, '#6e5546', { count: 34, speed: 320, life: 1.2, size: 4.5 });
  emit(s, 'smoke', c, '#8a7468', { count: 10, speed: 150, life: 1.6, size: 22, drag: 1.2 });
  emit(s, 'spark', c, '#ffd0d4', { count: 22, speed: 300, life: 0.6, size: 3 });
  s.flash = Math.max(s.flash, 0.9);
  s.shake = Math.min(1, s.shake + 0.9);
  s.hitStopAt = s.time;
  sound(s, 'boomBig', c);
  sound(s, 'duel', c);
  return false;
}

/** 4.70 유성락 내려앉을 자리: 막힌 곳 위에는 서지 않는다 → 누른 곳에서 영웅 쪽으로 물러나며 처음 비어 있는 곳 */
export function diveLanding(ctx: BattleCtx, from: Vec2, pos: Vec2): Vec2 {
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (let i = 0; i <= 20; i++) {
    const k = 1 - i / 20;
    const p = { x: Math.max(8, Math.min(width - 8, from.x + (pos.x - from.x) * k)), y: Math.max(8, Math.min(height - 8, from.y + (pos.y - from.y) * k)) };
    if (!nav || !blockedAt(nav, p)) return p;
  }
  return { ...from };
}

export function updateUltRuns(s: BattleState, ctx: BattleCtx): void {
  const runs = s.ultRuns;
  if (!runs?.length) return;
  s.ultRuns = runs.filter((r) => inUltOf(s, r.who, () => step(s, ctx, r)));
}

/** 한 틱. 계속 돌면 true */
function step(s: BattleState, ctx: BattleCtx, r: UltRun): boolean {
  if (r.kind === 'carrierPass') {
    const dur = r.until - r.start;
    const k = Math.min(1, (s.time - r.start) / dur);
    const at = { x: r.from.x + (r.to.x - r.from.x) * k, y: r.from.y + (r.to.y - r.from.y) * k };
    const c = r.carrier !== null ? s.units.find((u) => u.uid === r.carrier && u.hp > 0) : undefined;
    if (c) { c.pos.x = at.x; c.pos.y = at.y; c.vel.x = 0; c.vel.y = 0; c.order = { type: 'idle' }; c.path = undefined; }
    // 지나가는 그림자
    emit(s, 'ring', at, '#9fd8ff', { life: 0.25, size: 70 });
    const want = Math.min(r.count, Math.floor(k * r.count + 1e-6));
    const { width, height } = ctx.mission.map;
    const nav = navOf(ctx.mission);
    for (; r.dropped < want; r.dropped++) {
      const a = r.dropped * 2.399, rr = 20 + (r.dropped % 4) * 14;
      const p = { x: Math.max(8, Math.min(width - 8, at.x + Math.cos(a) * rr)), y: Math.max(8, Math.min(height - 8, at.y + Math.sin(a) * rr)) };
      if (nav && blockedAt(nav, p)) { p.x = at.x; p.y = at.y; }
      const u = spawnUnit(s, r.unitId, 'player', r.who, p);
      if (u) { u.expireAt = s.time + r.life; emit(s, 'spark', p, '#bfe6ff', { count: 3, speed: 90, life: 0.4, size: 2 }); }
    }
    return k < 1;
  }
  if (r.kind === 'runawayTrain') return stepRunaway(s, ctx, r);
  if (r.kind === 'rift') {
    if (s.time >= r.until) { emit(s, 'ring', r.pos, '#c9a6ff', { life: 0.6, size: r.r * 2 }); return false; }
    if (s.time < r.next) return true;
    r.next = s.time + 0.1;
    if (Math.floor(s.time * 3) !== Math.floor((s.time - 0.1) * 3)) emit(s, 'ring', r.pos, '#a98bff', { life: 0.5, size: r.r * 2 });
    const { width, height } = ctx.mission.map;
    const nav = navOf(ctx.mission);
    for (const u of s.units) {
      if (u.side !== 'enemy' || u.hp <= 0) continue;
      if ((u.pos.x - r.pos.x) ** 2 + (u.pos.y - r.pos.y) ** 2 > r.r * r.r) continue;
      if ((r.hit[u.uid] ?? -1e9) > s.time) continue;
      r.hit[u.uid] = s.time + 2.5; // 같은 적은 2.5초에 한 번
      damageArea(s, ctx, 'player', u.pos, 1, r.damage, 1, null, 999, BOSS_MUL);
      if (isBossOrFixed(u)) continue;
      // 엉뚱한 곳: 뒤쪽으로 throwDist, 옆으로 조금씩 흩어진다 (uid 로 정해 같은 판은 늘 같게)
      const from = { ...u.pos };
      let moved = false;
      for (const k of [1, 0.75, 0.5]) {
        const a = r.dir + (((u.uid * 37) % 100) / 100 - 0.5) * 1.4;
        const to = { x: Math.max(8, Math.min(width - 8, u.pos.x + Math.cos(a) * r.throwDist * k)), y: Math.max(8, Math.min(height - 8, u.pos.y + Math.sin(a) * r.throwDist * k)) };
        if (nav && blockedAt(nav, to)) continue;
        u.pos = to; moved = true; break;
      }
      if (!moved) continue;
      u.path = undefined; u.vel.x = 0; u.vel.y = 0;
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + r.stun);
      u.cooldown = Math.max(u.cooldown, r.stun);
      emit(s, 'flash', from, '#d9c4ff', { life: 0.15, size: u.radius * 3 });
      emit(s, 'ring', u.pos, '#c9a6ff', { life: 0.4, size: u.radius * 3 });
    }
    return true;
  }
  if (r.kind === 'deadMarch') {
    if (s.time < r.until) return true;
    // 행진이 끝난다: 망령마다 마지막 잔향 파동 → 곁의 카론이 넋을 거둔다
    for (const uid of r.uids) {
      const g = s.units.find((u) => u.uid === uid && u.hp > 0);
      if (!g) continue;
      damageArea(s, ctx, 'player', g.pos, MARCH_BURST_R, g.stats.maxHp * r.burst, 1, g.uid, 0, BOSS_MUL);
      emit(s, 'ring', g.pos, MARCH_COLOR, { life: 0.5, size: MARCH_BURST_R * 2 });
      heroAbsorbPulse(s, r.who, g.pos);
      g.hp = 0;
    }
    return false;
  }
  if (r.kind === 'maelstrom') return stepMaelstrom(s, ctx, r);
  if (r.kind === 'firestorm') return stepFirestorm(s, ctx, r);
  if (r.kind === 'eleventh') return stepEleventh(s, ctx, r);
  if (r.kind === 'genesis') return stepGenesis(s, ctx, r);
  if (r.kind === 'lastScales') return stepLastScales(s, ctx, r);
  if (r.kind === 'requiem') return stepRequiem(s, ctx, r);
  if (r.kind === 'greatTree') return stepGreatTree(s, ctx, r);
  if (r.kind === 'maskStage') return stepMaskStage(s, ctx, r);
  if (r.kind === 'highNoon') return stepHighNoon(s, ctx, r);
  if (r.kind === 'replySky') return stepReplySky(s, ctx, r);
  if (r.kind === 'twelveCross') return stepCross(s, ctx, r);
  if (r.kind === 'beforeAll') return stepFront(s, ctx, r);
  if (r.kind === 'valleyChoir') return stepChoir(s, r);
  if (r.kind === 'oneSea') return stepSea(s, ctx, r);
  if (r.kind === 'guardReturn') return stepReturn(s, ctx, r);
  if (r.kind === 'allRise') return stepRise(s, ctx, r);
  if (r.kind === 'lastLine') return stepLastLine(s, r);
  if (r.kind === 'openBook') return stepBook(s, ctx, r);
  if (r.kind === 'gateWalk') return stepGateWalk(s, ctx, r);
  if (r.kind === 'skyPick') return stepSkyPick(s, ctx, r);
  if (r.kind === 'stormFront') return stepStormFront(s, ctx, r);
  if (r.kind === 'lowSky') return stepLowSky(s, ctx, r);
  if (r.kind === 'endlessParade') return stepParade(s, ctx, r);
  if (r.kind === 'rollCall') return stepRollCall(s, r);
  if (r.kind === 'threeFalls') return stepFalls(s, ctx, r);
  if (r.kind === 'twelveNoons') return stepHours(s, ctx, r);
  if (r.kind === 'longNight') return stepNight(s, ctx, r);
  if (r.kind === 'wokenPeak') return stepPeak(s, ctx, r);
  if (r.kind === 'poleStar') return stepPole(s, ctx, r);
  if (r.kind === 'allIn') return stepAllIn(s, ctx, r);
  if (r.kind === 'supernova') return stepSupernova(s, ctx, r);
  if (r.kind === 'twoWorlds') return stepWorlds(s, ctx, r);
  if (r.kind === 'avalancheWall') return stepWall(s, ctx, r);
  if (r.kind === 'greatShed') return stepGreatShed(s, ctx, r);
  if (r.kind === 'kaleidoscope') return stepKaleido(s, r);
  if (r.kind === 'fullSeason') return stepSeason(s, ctx, r);
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (r.kind === 'heartbeat') return stepHeartbeat(s, ctx, r, h);
  if (r.kind === 'abyssShot') return stepAbyssShot(s, ctx, r, h);
  if (r.kind === 'meteorDive') {
    if (!h) return false;
    if (s.time < r.land) {
      // 떨어질 자리에 그림자 고리가 점점 좁혀 든다
      if (s.time >= r.next) {
        r.next = s.time + 0.18;
        const left = Math.max(0, r.land - s.time);
        emit(s, 'ring', r.to, METEOR_COLOR, { life: 0.25, size: r.radius * 2 * (0.5 + left) });
      }
      return true;
    }
    // 내려꽂힘: 자리 옮기기 → 피해 → 얼리기 → 밀쳐 내기
    h.pos = { ...r.to }; h.path = undefined; h.vel.x = 0; h.vel.y = 0; h.order = { type: 'idle' };
    h.post = { ...r.to }; h.chaseUid = null;   // 내려앉은 자리가 새 초소: 뛰기 전 자리로 걸어 돌아가지 않는다
    h.recoil = 1;
    heroGuard(s, h, r.guard);
    damageArea(s, ctx, 'player', r.to, r.radius, r.damage, 1, h.uid, 0, BOSS_MUL);
    const { width, height } = ctx.mission.map;
    const nav = navOf(ctx.mission);
    for (const u of s.units) {
      if (u.side !== 'enemy' || u.hp <= 0) continue;
      const dx = u.pos.x - r.to.x, dy = u.pos.y - r.to.y;
      const d = Math.hypot(dx, dy);
      if (d > r.radius + u.radius) continue;
      const boss = unitById.get(u.defId)?.tags.includes('boss');
      const sec = r.freeze * (boss ? 0.4 : 1);
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
      u.cooldown = Math.max(u.cooldown, sec);
      u.chilledUntil = Math.max(u.chilledUntil ?? 0, s.time + sec);
      if (isBossOrFixed(u)) continue;
      const ux = d > 0.5 ? dx / d : Math.cos(u.uid), uy = d > 0.5 ? dy / d : Math.sin(u.uid);
      const push = r.push * (1 - Math.min(1, d / (r.radius + u.radius)) * 0.5);
      const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * push)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * push)) };
      if (nav && blockedAt(nav, to)) continue;
      u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
    }
    emit(s, 'flash', r.to, '#eef6ff', { life: 0.35, size: r.radius * 1.6 });
    emit(s, 'ring', r.to, METEOR_COLOR, { life: 0.9, size: r.radius * 2.2 });
    emit(s, 'ring', r.to, '#e8f2ff', { life: 0.5, size: r.radius * 1.2 });
    emit(s, 'debris', r.to, '#cfe2ff', { count: 26, speed: 260, life: 1.1, size: 4 });
    emit(s, 'spark', r.to, '#dff0ff', { count: 18, speed: 240, life: 0.6, size: 3 });
    s.shake = Math.min(1, s.shake + 0.6);
    sound(s, 'boomBig', r.to);
    return false;
  }
  if (r.kind === 'skyStrike') {
    if (!h) return false;
    if (s.time >= r.until) { h.skyUntil = s.time; return false; }
    if (s.time < r.next) return true;
    r.next = s.time + r.interval;
    const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && (u.pos.x - h.pos.x) ** 2 + (u.pos.y - h.pos.y) ** 2 <= r.radius * r.radius);
    if (!foes.length) return true;
    foes.sort((a, b) => a.uid - b.uid);
    const t = foes[Math.floor(s.time / r.interval) % foes.length];
    damageArea(s, ctx, 'player', t.pos, r.splash, r.damage, 1, h.uid, 0, BOSS_MUL);
    // 4.67 손바닥 광선이 레녹스에서 적까지 실제로 그어지게 (피해는 위에서 이미 줬다 → 그림만)
    s.projectiles.push({
      id: s.nextId++, ownerUid: h.uid, side: h.side, from: { ...h.pos }, pos: { ...t.pos }, target: { ...t.pos },
      targetUid: null, targetPointId: null, damage: 0, siegeMultiplier: 1, def: SKY_RAY,
      progress: 1, trail: [], impacted: false, fade: 0,
    });
    h.recoil = 1;   // 쏘는 자세
    emit(s, 'flash', t.pos, '#fff1c2', { life: 0.15, size: r.splash * 1.4 });
    emit(s, 'spark', t.pos, '#ffd36b', { count: 6, speed: 160, life: 0.35, size: 2.5 });
    const d = Math.atan2(t.pos.y - h.pos.y, t.pos.x - h.pos.x);
    h.facing = d; h.turretAngle = d;
    return true;
  }
  if (r.kind === 'phaseStorm') {
    if (!h) return false;
    if (s.time >= r.until) { h.cooldown = 0; return false; }
    if (s.time < r.next) return true;
    r.next = s.time + r.interval;
    // 폭풍의 중심(시작 자리) 둘레의 적 사이를 건너뛴다. 한 번 벤 적보다 아직 안 벤 적을 먼저 (uid 순서로 돌기)
    const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && (u.pos.x - r.center.x) ** 2 + (u.pos.y - r.center.y) ** 2 <= r.radius * r.radius);
    if (!foes.length) return true;
    foes.sort((a, b) => a.uid - b.uid);
    const t = foes[Math.floor(s.time / r.interval) % foes.length];
    const nav = navOf(ctx.mission);
    const a = Math.atan2(t.pos.y - h.pos.y, t.pos.x - h.pos.x);
    const land = { x: t.pos.x + Math.cos(a) * (t.radius + h.radius * 0.6), y: t.pos.y + Math.sin(a) * (t.radius + h.radius * 0.6) };
    const from = { ...h.pos };
    emit(s, 'flash', from, '#bff6ff', { life: 0.18, size: h.radius * 3 });
    if (!nav || !blockedAt(nav, land)) { h.pos = land; h.path = undefined; h.vel.x = 0; h.vel.y = 0; h.leapFrom = from; h.leapAt = s.time; }
    damageArea(s, ctx, 'player', t.pos, r.splash, r.damage, 1, h.uid, 0, BOSS_MUL);
    for (let k = 1; k <= 3; k++) emit(s, 'ember', { x: from.x + (t.pos.x - from.x) * k / 4, y: from.y + (t.pos.y - from.y) * k / 4 }, '#7fe9ff', { life: 0.25, size: 3 });
    emit(s, 'spark', t.pos, '#d8fbff', { count: 7, speed: 170, life: 0.3, size: 2.5 });
    h.facing = a + Math.PI; h.turretAngle = h.facing;
    return true;
  }
  // rampage
  if (!h) return false;
  if (s.time >= r.until) { h.radius = r.baseRadius; return false; }
  if (s.time < r.next) return true;
  r.next = s.time + r.interval;
  const reach = h.radius + r.reach;
  damageArea(s, ctx, 'player', h.pos, reach, r.damage, 1, h.uid, 0, BOSS_MUL);
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || isBossOrFixed(u)) continue;
    const dx = u.pos.x - h.pos.x, dy = u.pos.y - h.pos.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + u.radius) continue;
    const ux = d > 0.5 ? dx / d : Math.cos(u.uid), uy = d > 0.5 ? dy / d : Math.sin(u.uid);
    const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * r.push)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * r.push)) };
    if (nav && blockedAt(nav, to)) continue;
    u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
  }
  emit(s, 'debris', h.pos, '#6b5a44', { count: 5, speed: 140, life: 0.6, size: 3 });
  emit(s, 'ring', h.pos, '#ff9a3c', { life: 0.35, size: reach * 2 });
  return true;
}

/** 4.74 격류: 안의 적을 감아 돌리며 가운데로 끌어당긴다 → 끝에 물기둥이 솟아 튕겨 낸다 */
/** 4.75 불기둥이 지금 서 있는 자리 */
export function firestormPos(_s: BattleState, r: Extract<UltRun, { kind: 'firestorm' }>): Vec2 {
  return r.pos;
}

/** 4.84 불기둥이 쫓을 적: 둘레 seek 안에서 가장 센(최대 체력+보호막) 적. 건물·붙박이는 빼되 보스는 쫓는다 */
function firestormPrey(s: BattleState, p: Vec2, seek: number): UnitState | null {
  let best: UnitState | null = null, bv = -1;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const boss = unitById.get(u.defId)?.tags.includes('boss');
    if (!boss && isBossOrFixed(u)) continue;
    if (dist2(u.pos, p) > seek * seek) continue;
    const v = u.stats.maxHp + (u.stats.maxShield ?? 0);
    if (v > bv) { bv = v; best = u; }
  }
  return best;
}

/** 4.84 불기둥 움직임: 가장 센 적을 쫓고, 둘레에 적이 없으면 고른 방향으로 계속 걷는다 */
function moveFirestorm(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'firestorm' }>): void {
  const dt = Math.max(0, Math.min(0.25, s.time - r.last));
  r.last = s.time;
  let cur = r.targetUid !== null ? s.units.find((u) => u.uid === r.targetUid && u.hp > 0) ?? null : null;
  if (cur && dist2(cur.pos, r.pos) > (r.seek * 1.5) ** 2) cur = null;
  if (!cur || s.time >= r.retarget) {
    r.retarget = s.time + 1;
    const best = firestormPrey(s, r.pos, r.seek);
    // 지금 쫓는 적보다 확실히 센 적이 있을 때만 갈아탄다 (이리저리 흔들리지 않게)
    if (best && (!cur || best.stats.maxHp > cur.stats.maxHp * 1.2)) cur = best;
  }
  r.targetUid = cur ? cur.uid : null;
  const { width, height } = ctx.mission.map;
  const step = r.speed * dt;
  if (cur) {
    const dx = cur.pos.x - r.pos.x, dy = cur.pos.y - r.pos.y, d = Math.hypot(dx, dy);
    if (d > 4) { r.dir = Math.atan2(dy, dx); const m = Math.min(step, d); r.pos = { x: r.pos.x + dx / d * m, y: r.pos.y + dy / d * m }; }
  } else {
    r.pos = { x: r.pos.x + Math.cos(r.dir) * step, y: r.pos.y + Math.sin(r.dir) * step };
  }
  r.pos.x = Math.max(4, Math.min(width - 4, r.pos.x));
  r.pos.y = Math.max(4, Math.min(height - 4, r.pos.y));
}

/** 4.75 불기둥: 선을 따라 걸으며 닿는 적을 태우고(화상), 지나간 자리에 불바다를 남긴다 */
function stepFirestorm(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'firestorm' }>): boolean {
  if (s.time >= r.until) return false;
  moveFirestorm(s, ctx, r);
  const p = r.pos;
  if (s.time >= r.nextPool) {
    r.nextPool = s.time + r.poolEvery;
    const fx = startEffect(s, { kind: 'zone', radius: r.poolRadius, duration: r.poolLife, tickInterval: 0.5, damagePerTick: r.poolDps * 0.5, burn: 1 }, 'player', p, 0, 1);
    fx.ult = true;
  }
  if (s.time < r.next) return true;
  r.next = s.time + r.interval;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    if (dist2(u.pos, p) > (r.radius + u.radius) ** 2) continue;
    const boss = unitById.get(u.defId)?.tags.includes('boss');
    damageUnit(s, ctx, u, r.damage * (boss ? BOSS_MUL : 1), null);
    if (u.hp > 0) applyBurn(s, u, r.burn);
  }
  emit(s, 'ember', p, BURN_COLOR, { count: 6, speed: 140, life: 0.7, size: 3.5, dir: -Math.PI / 2, spread: 2.2 });
  s.shake = Math.max(s.shake, 0.12);
  return true;
}

function stepMaelstrom(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'maelstrom' }>): boolean {
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  const c = r.pos;
  if (s.time >= r.until) {
    // 물기둥: 가운데 둘레에 큰 피해, 바깥으로 튕겨 묶는다
    damageArea(s, ctx, 'player', c, r.burstRadius, r.burstDamage, 1, null, 999, BOSS_MUL);
    for (const u of s.units) {
      if (u.side !== 'enemy' || u.hp <= 0) continue;
      const dx = u.pos.x - c.x, dy = u.pos.y - c.y;
      const d = Math.hypot(dx, dy);
      if (d > r.burstRadius + u.radius) continue;
      const boss = unitById.get(u.defId)?.tags.includes('boss');
      const sec = r.stun * (boss ? 0.4 : 1);
      u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
      u.cooldown = Math.max(u.cooldown, sec);
      if (isBossOrFixed(u)) continue;
      const ux = d > 0.5 ? dx / d : Math.cos(u.uid * 2.399), uy = d > 0.5 ? dy / d : Math.sin(u.uid * 2.399);
      for (const k of [1, 0.6, 0.3]) {
        const to = { x: Math.max(4, Math.min(width - 4, u.pos.x + ux * r.throwDist * k)), y: Math.max(4, Math.min(height - 4, u.pos.y + uy * r.throwDist * k)) };
        if (nav && blockedAt(nav, to)) continue;
        u.leapFrom = { ...u.pos }; u.leapAt = s.time;
        u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
        break;
      }
    }
    emit(s, 'flash', c, '#e6fbff', { life: 0.35, size: r.burstRadius * 1.6 });
    emit(s, 'ring', c, WATER_COLOR, { life: 0.9, size: r.burstRadius * 2.4 });
    emit(s, 'spark', c, '#dff8ff', { count: 30, speed: 300, life: 0.9, size: 3 });
    s.shake = Math.min(1, s.shake + 0.5);
    sound(s, 'boomBig', c);
    return false;
  }
  if (s.time < r.next) return true;
  const dt = r.interval;
  r.next = s.time + dt;
  const R2 = r.radius * r.radius;
  // 살짝 뒤늦게 세지는 소용돌이: 처음 0.6초는 끌어당김이 약하다
  const ramp = Math.min(1, (s.time - r.start) / 0.6);
  const hit: UnitState[] = [];
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    const dx = u.pos.x - c.x, dy = u.pos.y - c.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > R2) continue;
    hit.push(u);
    // 느리게 (더 느린 효과가 걸려 있으면 그대로)
    if (u.stats.moveSpeed > 0) {
      const cur = s.time < u.slowUntil ? u.slowFactor : 1;
      if (cur > r.slow) u.slowFactor = r.slow;
      if (cur > 0) u.slowUntil = Math.max(u.slowUntil, s.time + dt + 0.15);
    }
    if (isBossOrFixed(u)) continue;
    const d = Math.sqrt(d2);
    if (d < 14) continue; // 가운데에 모인 적은 그대로 맴돈다
    // 안쪽으로 끌기 + 시계 반대 방향으로 감기 (바깥일수록 세게 돈다)
    const ux = dx / d, uy = dy / d;
    const inward = r.pull * dt * ramp;
    const swirl = r.pull * 0.8 * dt * ramp * Math.min(1, d / r.radius + 0.3);
    const to = {
      x: Math.max(4, Math.min(width - 4, u.pos.x - ux * inward - uy * swirl)),
      y: Math.max(4, Math.min(height - 4, u.pos.y - uy * inward + ux * swirl)),
    };
    if (nav && blockedAt(nav, to)) continue;
    u.pos = to; u.path = undefined;
  }
  // 피해는 한 번에 (damageArea 가 방어력·보스 배율을 맡는다)
  for (const u of hit) if (u.hp > 0) damageUnit(s, ctx, u, r.damage * (unitById.get(u.defId)?.tags.includes('boss') ? BOSS_MUL : 1), null, 999);
  if (Math.floor(s.time * 2) !== Math.floor((s.time - dt) * 2)) emit(s, 'ring', c, WATER_COLOR, { life: 0.6, size: r.radius * 2 * (0.4 + ((s.time * 0.7) % 0.6)) });
  return true;
}

/**
 * 4.76.2 유성락 예비 도약: 궁극기 버튼을 누르면(조준을 시작하면) 영웅이 먼저 하늘로 뛰어올라 떠 있는다.
 * 자리를 고르면 그 자리로 내리꽂히고(castUlt), 조준을 그만두면 제자리로 내려온다(dropDive).
 * 떠 있는 동안은 다치지 않고 싸우지도 않는다. 게이지는 내리꽂을 때만 쓴다.
 */
export function holdDive(s: BattleState, who: MechanicOwner, rise: number): boolean {
  const h = heroUnit(s, who);
  if (!h || h.diveHold !== undefined || (h.diveLand ?? -1) > s.time) return false;
  h.diveHold = s.time; h.diveHoldT = rise;
  const end = s.time + DIVE_HOLD_MAX + 1;
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, end);
  h.slowFactor = 0; h.slowUntil = Math.max(h.slowUntil, end);
  h.cooldown = Math.max(h.cooldown, DIVE_HOLD_MAX + 1);
  h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
  emit(s, 'debris', h.pos, '#cfe2ff', { count: 12, speed: 160, life: 0.7, size: 3 });
  emit(s, 'ring', h.pos, METEOR_COLOR, { life: 0.5, size: 90 });
  sound(s, 'leap', h.pos);
  return true;
}

/** 떠 있던 영웅을 제자리로 내려놓는다 (피해 없음). 1.2초 동안 내려앉는다 (T 2.4초의 뒤 절반) */
export function dropDive(s: BattleState, who: MechanicOwner): void {
  const h = heroUnit(s, who);
  if (!h || h.diveHold === undefined) return;
  const T = 2.4;
  h.diveHold = undefined; h.diveHoldT = undefined;
  h.diveFrom = { ...h.pos }; h.diveTo = { ...h.pos };
  h.diveAt = s.time - DIVE_FALL_START * T; h.diveLand = h.diveAt + T;   // 하늘 꼭대기에서 내려앉는 마디부터
  h.invulnUntil = h.diveLand;
  h.slowUntil = h.diveLand; h.cooldown = h.diveLand - s.time;
}

/** 떠 있는 채로 너무 오래 두면 내려온다 (조준 화면을 켜 둔 채 잊은 경우) */
export function updateDiveHold(s: BattleState): void {
  for (const who of ['player', 'allyAI'] as const) {
    const h = heroUnit(s, who);
    if (h?.diveHold !== undefined && s.time - h.diveHold > DIVE_HOLD_MAX) dropDive(s, who);
  }
}

/** 5.24 폭주 기관차 (로코): 한 틱. 길 위의 적을 한 번씩 들이받아 옆으로 튕기고, 끝에 닿으면 크게 터진다 */
function stepRunaway(s: BattleState, ctx: BattleCtx, r: Extract<UltRun, { kind: 'runawayTrain' }>): boolean {
  const dur = Math.max(0.01, r.until - r.start);
  const k = Math.min(1, (s.time - r.start) / dur);
  const dx = r.to.x - r.from.x, dy = r.to.y - r.from.y, len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const at = { x: r.from.x + dx * k, y: r.from.y + dy * k };
  const c = r.uid !== null ? s.units.find((u) => u.uid === r.uid && u.hp > 0) : undefined;
  if (c) { c.pos.x = at.x; c.pos.y = at.y; c.vel.x = ux * len / dur; c.vel.y = uy * len / dur; c.facing = Math.atan2(uy, ux); c.order = { type: 'idle' }; c.path = undefined; c.targetUid = null; }
  // 연기·불티 꼬리
  if (s.time >= r.next) {
    r.next = s.time + 0.08;
    emit(s, 'smoke', at, '#4d4842', { count: 2, speed: 40, life: 1.4, size: 16, drag: 1, dir: Math.atan2(-uy, -ux), spread: 1 });
    emit(s, 'spark', at, '#ffcf7a', { count: 4, speed: 200, life: 0.35, size: 2, dir: Math.atan2(-uy, -ux), spread: 2.2 });
    emit(s, 'ember', at, '#ff9a3c', { count: 2, speed: 90, life: 0.7, size: 2.5 });
  }
  // 들이받기: 기관차 앞뒤 지금까지 지난 길 위의 적
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  const half = r.width / 2;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || r.hit.includes(u.uid)) continue;
    const px = u.pos.x - r.from.x, py = u.pos.y - r.from.y;
    const along = px * ux + py * uy;
    if (along < -u.radius || along > len * k + 30 + u.radius) continue;
    const side = px * -uy + py * ux;
    if (Math.abs(side) > half + u.radius) continue;
    r.hit.push(u.uid);
    damageUnit(s, ctx, u, r.ramDamage * (unitById.get(u.defId)?.tags.includes('boss') ? r.bossMul : 1), null, 999);
    emit(s, 'spark', u.pos, '#ffcf7a', { count: 6, speed: 220, life: 0.3, size: 2.2 });
    if (u.hp <= 0 || isBossOrFixed(u) || unitById.get(u.defId)?.tags.includes('train')) continue;
    // 옆으로 튕겨 나간다 (기관차의 왼쪽·오른쪽 가운데 가까운 쪽)
    const sgn = side >= 0 ? 1 : -1;
    for (const f of [1, 0.6, 0.3]) {
      const to = { x: Math.max(8, Math.min(width - 8, u.pos.x - uy * sgn * r.push * f + ux * 20)), y: Math.max(8, Math.min(height - 8, u.pos.y + ux * sgn * r.push * f + uy * 20)) };
      if (nav && blockedAt(nav, to)) continue;
      u.leapFrom = { ...u.pos }; u.leapAt = s.time;
      u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
      break;
    }
  }
  if (k < 1) return true;
  // 끝: 보일러가 터진다
  damageArea(s, ctx, 'player', r.to, r.blastRadius, r.blastDamage, 1, null, 999, r.bossMul);
  emit(s, 'flash', r.to, '#ffffff', { life: 0.3, size: r.blastRadius * 1.6 });
  emit(s, 'ring', r.to, '#ff9a3c', { life: 0.7, size: r.blastRadius * 2 });
  emit(s, 'ring', r.to, '#ffe0a0', { life: 0.45, size: r.blastRadius * 1.2 });
  emit(s, 'spark', r.to, '#ffcf7a', { count: 30, speed: 420, life: 0.6, size: 2.6 });
  emit(s, 'ember', r.to, '#ff9a3c', { count: 18, speed: 220, life: 1.2, size: 3 });
  emit(s, 'debris', r.to, '#5e534a', { count: 16, speed: 260, life: 1.1, size: 4 });
  emit(s, 'smoke', r.to, '#3f3a36', { count: 10, speed: 70, life: 2.4, size: r.blastRadius * 0.4, drag: 0.8 });
  sound(s, 'boomBig', r.to);
  s.shake = Math.min(1, s.shake + 0.7);
  s.flash = Math.max(s.flash, 0.45);
  if (c) c.hp = 0;
  return false;
}

/** 5.24 from 에서 dir 쪽으로 지도(가장자리 12 안) 안에 머무는 가장 긴 거리 */
export function rayInside(from: Vec2, dir: number, width: number, height: number): number {
  const cx = Math.cos(dir), cy = Math.sin(dir);
  let L = Infinity;
  if (cx > 1e-6) L = Math.min(L, (width - 12 - from.x) / cx); else if (cx < -1e-6) L = Math.min(L, (12 - from.x) / cx);
  if (cy > 1e-6) L = Math.min(L, (height - 12 - from.y) / cy); else if (cy < -1e-6) L = Math.min(L, (12 - from.y) / cy);
  return Math.max(0, L);
}
