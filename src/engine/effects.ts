/**
 * 효과 실행기 — 스킬 데이터의 Effect 를 kind 별로 처리한다.
 * 새 사령관 스킬은 기존 kind 조합으로 만들고, 정말 새로운 동작이 필요할 때만 여기에 kind 를 추가한다.
 */
import { addMail, mailOn } from './linneaDoc';
import { skillById, unitById } from '../data/roster';
import { type BattleCtx, applyBurn, BURN_COLOR, burning, damageArea, damageUnit, dist2, knockBack } from './combat';
import { addShake, emit, explosionFx, sound } from './fx';
import { randRange } from './rng';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { mstate } from './mechanics';
import { tunnelRecall } from './deep';
import { coneBlast, ECHO_COLOR, harpoonStrike, tremorTick } from './stake';
import { BANISH_FX_TIME, banishArea, dazeArea, foldEnd, foldPathTick, RIFT_COLOR, sendBackArea } from './rift';
import { addTakenBuff, applyFear, FEAR_COLOR, keyedBuff, KNELL_KEY, nearestDread } from './fear';
import { equalizeArea, settleScales, stripArea } from './aurea';
import { AMBER, corrodedFoes, detonateAll, startStorm } from './corrode';
import { evidenceArea } from './verdict';
import { diceTick, placeWager, slipCards } from './cards';
import { stokeVents, warmSteam } from './vents';
import { sweetRest, tearDreams, whisper } from './dreams';
import { awning, noonFlare, windDial } from './sundial';
import { gravPress, gravPull, lighten } from './weight';
import { drillOrder, fieldKit, volleyFire } from './medal';
import { leadLight, openSpring, staffFall } from './pilgrim';
import { boltStep, goodNews, javelin } from './dash';
import { furrow, snack, stomp } from './phalanx';
import { brimming, shallows, waterFall } from './pour';
import { blindLight, presentArms, relief } from './wear';
import { callName, coolant, hatch } from './coldRoom';
import { giveBack, shoutTick, stillness } from './mimic';
import { exempt, reread, underline } from './writ';
import { notate, rubbing, slabs } from './study';
import { boulder, comeHere, gatherUp } from './swap';
import { boltCall, boltWard, rodBurst } from './rod';
import { harpoonRain, sailUp, twister } from './storm';
import { hotKettle, icicleFall, whiteNight } from './aurora';
import { podDrop, sneezeDust, tailwind } from './flock';
import { axeRoar, chop, treeFall } from './axes';
import { maskReady, maskToss, startWhirl } from './masks';
import { lassoThrow, longShot, smokeRoll } from './bounty';
import { moveStars, skyFallTick, starShower } from './stars';
import { armRound, crescendoTick, hushArea } from './tempo';
import { hammerTick, quenchTick, shareFire } from './forge';
import { januEffect } from './janu';
import { snowEffect } from './avalanche';
import { shedEffect } from './shed';
import { mirrorEffect } from './mirror';
import { brace, lure, rescue } from './bulkhead';
import { heroUnit } from './hero';
import { gardenEffect } from './garden';
import { startDroneStorm, stormVolley } from './drones';
import { PEARL, PEARL_GOLD, startSync } from './nerve';
import { matchesFilter, refreshUnitStats } from './stats';
import { inUltOf, ULT_BOSS_MUL } from './ultPower';
import { ionSkillBy } from './ionDoc';
import type { ActiveEffectState, BattleState, Controller, Effect, ProjectileState, Side, UnitState, Vec2 } from './types';

export function startEffect(
  s: BattleState, effect: Effect, side: Side, pos: Vec2, dir: number, scale: number, sourceSkillId?: string, fromUid?: number,
): ActiveEffectState {
  const fx: ActiveEffectState = {
    id: s.nextId++, effect, side, pos: { ...pos }, dir, elapsed: 0, ticks: 0,
    hp: effect.kind === 'barrier' ? effect.hp * scale : 0, scale, done: false, sourceSkillId, ...(fromUid !== undefined ? { fromUid } : {}),
  };
  s.effects.push(fx);
  return fx;
}

/** 4.48 궁극기 효과는 보스에게 줄여서 (5.2: 절반 → 70%, 값은 ultPower.ts) */
export { ULT_BOSS_MUL };
const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');
const bossK = (fx: ActiveEffectState, u: UnitState): number => (fx.ult && isBoss(u) ? ULT_BOSS_MUL : 1);

/** 5.22 표적 분석 버프 이름 */
export const ANALYZE_KEY = 'vkAnalyze';
/** 5.22 표적 분석: 둘레(r) 안 가장 큰 적 (보스 먼저, 다음 최대 체력) */
export function biggestFoe(s: BattleState, side: Side, pos: Vec2, r: number): UnitState | null {
  let best: UnitState | null = null, bs = -1;
  for (const u of s.units) {
    if (u.side === side || u.hp <= 0 || u.riftHeld) continue;
    if (dist2(u.pos, pos) > (r + u.radius) ** 2) continue;
    const sc = (isBoss(u) ? 1e7 : 0) + u.stats.maxHp;
    if (sc > bs) { bs = sc; best = u; }
  }
  return best;
}

/** 5.156 노리는 포격이 적 하나에 겨누는 가장 많은 발수 */
export const BARRAGE_AIM_MAX = 3;
/** 5.156 구역 안에서 지금까지 가장 적게 겨눈 적 (같으면 가운데에 가까운 적). 모두 다 겨눴으면 null */
function aimedFoe(s: BattleState, fx: ActiveEffectState, spread: number): UnitState | null {
  const shot = (fx.aimed ??= []);
  let best: UnitState | null = null, bn = BARRAGE_AIM_MAX, bd = Infinity;
  for (const u of s.units) {
    if (u.side === fx.side || u.hp <= 0 || u.riftHeld) continue;
    const d = dist2(u.pos, fx.pos);
    if (d > spread * spread) continue;
    let n = 0; for (const id of shot) if (id === u.uid) n++;
    if (n < bn || (n === bn && best && d < bd)) { best = u; bn = n; bd = d; }
  }
  if (best) shot.push(best.uid);
  return best;
}

/** 4.75 기름 웅덩이는 깔린 뒤 이만큼 지나야 불이 붙는다 (깔리는 모습이 보이게) */
export const IGNITE_ARM = 0.6;

/** 4.75 반지름 안 적에게 화상 n 겹 */
export function burnArea(s: BattleState, side: Side, pos: Vec2, radius: number, n: number): void {
  for (const u of s.units) if (u.side !== side && u.hp > 0 && dist2(u.pos, pos) <= (radius + u.radius) ** 2) applyBurn(s, u, n);
}

const colorOf = (ctx: BattleCtx, side: Side) => (side === 'player' ? ctx.theme.player : ctx.theme.enemy);

/** 끝난 강화·회복·방해를 그림이 읽어 갈 때까지 남겨 두는 시간 (초) */
const CAST_KEEP = 0.5;
/** 걸리는 즉시 끝나 화면에 남지 않던 효과들 */
export const CAST_SHOWN: ReadonlySet<string> = new Set(['buff', 'heal', 'freeze', 'mark', 'strip', 'fear', 'shove', 'web', 'ward', 'daze', 'equalize', 'sendBack', 'tremor', 'evidence', 'refuge', 'forgeShare', 'layerSwap', 'ruSnare', 'glare', 'cone']);

export function updateEffects(s: BattleState, ctx: BattleCtx, dt: number, controllerOfSide: (side: Side) => Controller): void {
  for (const fx of s.effects) {
    if (fx.done) continue;
    fx.elapsed += dt;
    if (fx.ult) inUltOf(s, fx.owner, () => run(s, ctx, fx, dt, controllerOfSide));
    else run(s, ctx, fx, dt, controllerOfSide);
  }
  if (s.casts?.length) s.casts = s.casts.filter((c) => s.time - c.at < CAST_KEEP && s.time >= c.at);
  if (s.effects.some((e) => e.done)) {
    for (const e of s.effects) if (e.done && !e.ult && e.sourceSkillId && CAST_SHOWN.has(e.effect.kind)) (s.casts ??= []).push({ at: s.time, e });
    s.effects = s.effects.filter((e) => !e.done);
  }
}

function run(s: BattleState, ctx: BattleCtx, fx: ActiveEffectState, dt: number, controllerOfSide: (side: Side) => Controller): void {
  const e = fx.effect;
  const color = colorOf(ctx, fx.side);
  // 4.47 쓴 유닛을 따라다니는 지대(회전 베기)
  if (fx.fromUid !== undefined && e.kind === 'zone') { const o = s.units.find((u) => u.uid === fx.fromUid && u.hp > 0); if (o) { fx.pos.x = o.pos.x; fx.pos.y = o.pos.y; } else fx.done = true; }
  switch (e.kind) {
    case 'siegeVolley': {
      // 공성 중인 아군이 각자 한 발씩: 사거리(×rangeMul) 안에 지점이 있어야 쏠 수 있다
      for (const u of s.units) {
        if (u.side !== fx.side || u.hp <= 0 || u.siegeState !== 'sieged') continue;
        const reach = u.stats.attackRange * e.rangeMul;
        if (dist2(u.pos, fx.pos) > reach * reach) continue;
        const def = unitById.get(u.defId);
        if (!def) continue;
        const dist = Math.sqrt(dist2(u.pos, fx.pos)) || 1;
        const target = { x: fx.pos.x + randRange(s, -40, 40), y: fx.pos.y + randRange(s, -40, 40) };
        s.projectiles.push({
          id: s.nextId++, ownerUid: u.uid, side: fx.side, from: { ...u.pos }, pos: { ...u.pos }, target,
          targetUid: null, targetPointId: null, damage: u.stats.attackDamage * e.damageMul * fx.scale, siegeMultiplier: u.siegeMul,
          def: { ...def.projectile, style: 'shell', arc: true, speed: Math.max(300, dist / 1.4), splashRadius: e.splashRadius, volley: undefined },
          progress: 0, trail: [], impacted: false, fade: 0,
        });
        u.recoil = 1; u.muzzleFlash = 0.08;
      }
      fx.done = true;
      return;
    }
    case 'damageArea': {
      if (fx.elapsed < (e.delay ?? 0)) return;
      damageArea(s, ctx, fx.side, fx.pos, e.radius, e.damage * fx.scale, e.siegeMultiplier ?? 1, fx.fromUid ?? ionSkillBy(s, fx), 0, fx.ult ? ULT_BOSS_MUL : 1);
      if (e.burn) burnArea(s, fx.side, fx.pos, e.radius, e.burn);
      explosionFx(s, fx.pos, e.radius, e.burn ? BURN_COLOR : color);
      s.flash = Math.max(s.flash, 0.25);
      fx.done = true;
      return;
    }
    case 'bombardment': {
      // interval 마다 spread 범위 안 무작위 지점에 0.6초 예고 후 착탄하는 포탄 1발
      while (fx.ticks < e.shells && fx.elapsed >= fx.ticks * e.interval) {
        const a = randRange(s, 0, Math.PI * 2);
        const r = Math.sqrt(randRange(s, 0, 1)) * e.spread;
        // 무작위 수는 늘 똑같이 뽑고, 노리는 차례면 자리만 바꾼다
        const foe = e.aim && fx.ticks % 2 === 0 ? aimedFoe(s, fx, e.spread) : null;
        const shell = startEffect(s, { kind: 'damageArea', radius: e.shellRadius, damage: e.damagePerShell, delay: 0.6 },
          fx.side, foe ? { ...foe.pos } : { x: fx.pos.x + Math.cos(a) * r, y: fx.pos.y + Math.sin(a) * r }, 0, fx.scale, fx.ult ? fx.sourceSkillId : undefined);
        if (fx.ult) { shell.ult = true; shell.owner = fx.owner; }
        else if (fx.sourceSkillId) shell.drawId = fx.sourceSkillId;
        const by = ionSkillBy(s, fx);
        if (by !== null) shell.fromUid = by;
        fx.ticks++;
      }
      if (fx.ticks >= e.shells) fx.done = true;
      return;
    }
    case 'zone': {
      // 4.75 기름 웅덩이: 안에 불붙은 적이 하나라도 있으면 불이 붙어 한 번에 터진다
      if (fx.ignited !== undefined) { if (fx.elapsed >= fx.ignited + 0.3) fx.done = true; return; }
      if (e.ignite && fx.elapsed >= IGNITE_ARM) {
        let lit = false;
        for (const u of s.units) if (u.side !== fx.side && u.hp > 0 && burning(s, u) > 0 && dist2(u.pos, fx.pos) <= (e.radius + u.radius) ** 2) { lit = true; break; }
        if (lit) {
          damageArea(s, ctx, fx.side, fx.pos, e.radius, e.ignite.damage * fx.scale, 0.5, fx.fromUid ?? null);
          burnArea(s, fx.side, fx.pos, e.radius, e.ignite.burn);
          explosionFx(s, fx.pos, e.radius, BURN_COLOR);
          emit(s, 'ember', fx.pos, '#ffb347', { count: 24, speed: e.radius * 2.2, life: 0.8, size: 3.5 });
          addShake(s, 0.4);
          sound(s, 'boomBig');
          fx.ignited = fx.elapsed;
          return;
        }
      }
      while (fx.elapsed >= (fx.ticks + 1) * e.tickInterval && fx.ticks * e.tickInterval < e.duration) {
        fx.ticks++;
        for (const u of s.units) {
          if (u.side === fx.side || u.hp <= 0) continue;
          if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
          damageUnit(s, ctx, u, e.damagePerTick * fx.scale * bossK(fx, u), fx.fromUid ?? null);
          // 5.27 더 센 느려짐·묶임(속도 0)이 걸려 있으면 덮어쓰지 않는다 (우르샤 촉수 묶임이 진창에 풀리던 버그)
          if (e.slow && !(s.time < u.slowUntil && u.slowFactor <= 1 - e.slow)) { u.slowFactor = 1 - e.slow; u.slowUntil = s.time + e.tickInterval + 0.05; }
          if (e.burn && u.hp > 0) applyBurn(s, u, e.burn);
        }
        if (e.burn) emit(s, 'ember', { x: fx.pos.x + randRange(s, -e.radius, e.radius) * 0.6, y: fx.pos.y + randRange(s, -e.radius, e.radius) * 0.6 }, BURN_COLOR, { count: 2, speed: 40, life: 0.6, size: 3, dir: -Math.PI / 2, spread: 1 });
        else if (!e.ignite) emit(s, 'spark', fx.pos, color, { count: 4, speed: e.radius * 2, life: 0.3, size: 2 });
      }
      if (fx.elapsed >= e.duration) fx.done = true;
      return;
    }
    case 'beam': {
      // 4.45 몸에서 나가는 광선(가슴 광선)은 쏜 유닛을 따라간다
      if (fx.fromUid !== undefined) { const o = s.units.find((u) => u.uid === fx.fromUid && u.hp > 0); if (o) { fx.pos.x = o.pos.x; fx.pos.y = o.pos.y; } }
      const ex = fx.pos.x + Math.cos(fx.dir) * e.length;
      const ey = fx.pos.y + Math.sin(fx.dir) * e.length;
      const half = e.width / 2;
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0) continue;
        if (distToSegment(u.pos, fx.pos.x, fx.pos.y, ex, ey) <= half + u.radius) {
          damageUnit(s, ctx, u, e.damagePerSecond * fx.scale * dt * bossK(fx, u), ionSkillBy(s, fx));
          if (e.burn && u.hp > 0 && !(fx.burned ??= []).includes(u.uid)) { fx.burned.push(u.uid); applyBurn(s, u, e.burn); }
          if (e.push && u.hp > 0 && !(fx.pushed ??= []).includes(u.uid)) { fx.pushed.push(u.uid); knockBack(s, ctx, u, { x: u.pos.x - Math.cos(fx.dir) * 10, y: u.pos.y - Math.sin(fx.dir) * 10 }, e.push); }
        }
      }
      // 빔이 훑는 선을 따라 불꽃
      const t = randRange(s, 0, 1);
      emit(s, 'ember', { x: fx.pos.x + (ex - fx.pos.x) * t, y: fx.pos.y + (ey - fx.pos.y) * t },
        (fx.sourceSkillId && !fx.ult ? skillById.get(fx.sourceSkillId)?.fx?.color : undefined) ?? '#ffe9a8',
        { count: 2, speed: 90, life: 0.4, size: 2.5 });
      s.shake = Math.max(s.shake, 0.15);
      if (fx.elapsed >= e.duration) fx.done = true;
      return;
    }
    case 'spawnUnits': {
      if (fx.elapsed < (e.delay ?? 0)) return;
      const n = Math.max(1, Math.round(e.count * fx.scale));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + randRange(s, -0.3, 0.3);
        const r = randRange(s, 0.3, 1) * e.scatter;
        // 움직이지 않는 소환물(포탑)은 방어 시설로: 선택·이동 대상이 아님
        const fixed = fx.side === 'player' && unitById.get(e.unitId)?.stats.moveSpeed === 0;
        const c = spawnUnit(s, e.unitId, fx.side, fixed ? 'defense' : (fx.owner ?? controllerOfSide(fx.side)),
          { x: fx.pos.x + Math.cos(a) * r, y: fx.pos.y + Math.sin(a) * r });
        if (c && e.life) c.expireAt = s.time + e.life;
      }
      emit(s, 'ring', fx.pos, color, { life: 0.5, size: e.scatter * 1.6 });
      emit(s, 'smoke', fx.pos, '#5a6570', { count: 8, speed: 90, life: 1, size: 12, drag: 2.5 });
      addShake(s, 0.35);
      fx.done = true;
      return;
    }
    case 'freeze': {
      if (fx.elapsed < (e.delay ?? 0)) return;
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0) continue;
        if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
        const sec = e.seconds * (isBoss(u) ? 0.4 : 1);
        u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
        u.cooldown = Math.max(u.cooldown, sec);
        u.chilledUntil = s.time + sec;
        emit(s, 'ring', u.pos, '#bfe8ff', { life: Math.min(1, sec), size: u.radius * 2.6 });
      }
      emit(s, 'ring', fx.pos, '#dff4ff', { life: 0.8, size: e.radius * 2 });
      addShake(s, 0.3);
      fx.done = true;
      return;
    }
    case 'shove': {
      if (fx.elapsed < (e.delay ?? 0)) return;
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0) continue;
        const d2 = dist2(u.pos, fx.pos);
        if (d2 > (e.radius + u.radius) ** 2) continue;
        const boss = isBoss(u) || u.stats.moveSpeed <= 0;
        if (e.stun) {
          const sec = e.stun * (boss ? 0.4 : 1);
          u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
          u.cooldown = Math.max(u.cooldown, sec);
        }
        if (boss) continue;
        const d = Math.sqrt(d2) || 1;
        const ux = d > 0.5 ? (u.pos.x - fx.pos.x) / d : Math.cos(u.uid), uy = d > 0.5 ? (u.pos.y - fx.pos.y) / d : Math.sin(u.uid);
        // 끌 때는 가운데를 지나치지 않게 (가운데 둘레에 뭉친다)
        const step = e.distance >= 0 ? e.distance : -Math.min(-e.distance, Math.max(0, d - 18 - u.radius));
        const to = { x: u.pos.x + ux * step, y: u.pos.y + uy * step };
        const { width, height } = ctx.mission.map;
        to.x = Math.max(4, Math.min(width - 4, to.x)); to.y = Math.max(4, Math.min(height - 4, to.y));
        const n = navOf(ctx.mission);
        if (n && blockedAt(n, to)) continue;
        u.pos = to; u.path = undefined; u.vel.x = 0; u.vel.y = 0;
        emit(s, 'ring', u.pos, color, { life: 0.35, size: u.radius * 2.2 });
      }
      emit(s, 'ring', fx.pos, color, { life: 0.7, size: e.radius * 2 });
      addShake(s, 0.35);
      fx.done = true;
      return;
    }
    case 'barrier': {
      // 적 지상 유닛을 방벽 밖으로 밀어낸다 (투사체 흡수는 absorbByBarrier)
      for (const u of s.units) {
        if (u.side === fx.side) continue;
        const d2 = dist2(u.pos, fx.pos);
        const r = e.radius + u.radius;
        if (d2 < r * r && d2 > 0.01) {
          const d = Math.sqrt(d2);
          u.pos.x = fx.pos.x + ((u.pos.x - fx.pos.x) / d) * r;
          u.pos.y = fx.pos.y + ((u.pos.y - fx.pos.y) / d) * r;
        }
      }
      if (fx.elapsed >= e.duration || fx.hp <= 0) {
        emit(s, 'ring', fx.pos, '#7fe8ff', { life: 0.4, size: e.radius * 1.1 });
        fx.done = true;
      }
      return;
    }
    case 'mark': {
      // 5.8 표식: 구역 안 적이 받는 피해가 는다 (같은 표식은 겹치지 않고 시간만 새로)
      const until = s.time + e.duration;
      const mods = [{ stat: 'damageTaken' as const, op: 'mul' as const, value: e.damageTaken * fx.scale }];
      // 5.22 표적 분석 (볼코바): 구역 안 가장 큰 적 하나만 (보스 먼저, 다음 최대 체력). 다른 표식과 따로 겹친다
      if (e.single) {
        const t = biggestFoe(s, fx.side, fx.pos, e.radius);
        if (t) {
          const def = unitById.get(t.defId);
          const have = t.buffs.find((b) => b.key === ANALYZE_KEY);
          if (have) have.until = Math.max(have.until, until);
          else if (def) { t.buffs.push({ modifiers: mods, until, key: ANALYZE_KEY, ...(fx.sourceSkillId && !fx.ult ? { from: fx.sourceSkillId } : {}) }); refreshUnitStats(t, def, s.modifiers[t.controller], s.time); }
          emit(s, 'ring', t.pos, color, { life: 0.7, size: t.radius * 3 });
          emit(s, 'spark', t.pos, color, { count: 8, speed: 70, life: 0.5, size: 2.2 });
        }
        fx.done = true;
        return;
      }
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0) continue;
        if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
        const def = unitById.get(u.defId);
        if (!def) continue;
        const have = u.buffs.find((b) => b.key === 'skillMark');
        if (have) { have.until = Math.max(have.until, until); continue; }
        u.buffs.push({ modifiers: mods, until, key: 'skillMark', ...(fx.sourceSkillId && !fx.ult ? { from: fx.sourceSkillId } : {}) });
        refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
        emit(s, 'ring', u.pos, color, { life: 0.5, size: u.radius * 2.4 });
      }
      emit(s, 'ring', fx.pos, color, { life: 0.8, size: e.radius * 2 });
      fx.done = true;
      return;
    }
    case 'fear': {
      // 5.13 공포 (오연): 안의 적은 근원(지도 전체면 가장 가까운 내 병력)에서 달아난다. 보스·경로 적은 느려지기만
      if (fx.elapsed < (e.delay ?? 0)) return;
      const sec = e.seconds * fx.scale;
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0) continue;
        if (!e.global && dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
        applyFear(s, u, e.global ? nearestDread(s, u, fx.pos, fx.side) : fx.pos, sec, (e.bossSlow ?? e.seconds) * fx.scale);
        if (e.after) addTakenBuff(s, u, KNELL_KEY, sec + e.after.duration, e.after.damageTaken);
      }
      if (e.global) { s.flash = Math.max(s.flash, 0.3); addShake(s, 0.4); }
      else emit(s, 'ring', fx.pos, FEAR_COLOR, { life: 0.8, size: e.radius * 2 });
      emit(s, 'ring', fx.pos, FEAR_COLOR, { life: 1.1, size: (e.global ? 400 : e.radius) * 2.4 });
      sound(s, 'boomSmall', fx.pos);
      fx.done = true;
      return;
    }
    case 'equalize': {
      // 5.15 무게 옮기기 (아우레아)
      equalizeArea(s, fx.side, fx.pos, e.radius, e.bonus * fx.scale);
      fx.done = true;
      return;
    }
    case 'crescendo': {
      // 5.32 크레셴도 (토니카): 박마다 안의 적이 받는 피해가 한 겹씩 쌓인다
      crescendoTick(s, fx, e);
      return;
    }
    case 'quench': {
      // 5.33 담금질 (포르낙스): 구역 안 내 병력은 덜 맞고, 끝날 때 불길
      quenchTick(s, ctx, fx, e);
      return;
    }
    case 'chop': case 'treeFall': case 'axeRoar': {
      // 5.114 장작 패기 · 나무 쓰러뜨리기 · 나무꾼의 호통 (시구르)
      const who = fx.owner ?? 'player', h = heroUnit(s, who);
      if (e.kind === 'treeFall') {
        const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? fx.pos;
        treeFall(s, fx.pos, e.drop ? Math.atan2(fx.pos.y - base.y, fx.pos.x - base.x) : fx.dir, e, fx.scale, who);
      } else if (h && e.kind === 'chop') chop(s, ctx, h, e, who, fx.scale);
      else if (h && e.kind === 'axeRoar') axeRoar(s, h, e);
      fx.done = true;
      return;
    }
    case 'whirl': case 'maskToss': case 'maskReady': {
      // 5.113 맴돌기 · 탈 던지기 · 추임새 (무영)
      const who = fx.owner ?? 'player', h = heroUnit(s, who);
      if (e.kind === 'maskToss') maskToss(s, ctx, fx.pos, e, fx.scale, who);
      else if (e.kind === 'maskReady') maskReady(s, h, e, who);
      else if (h) startWhirl(s, h, e, who, fx.scale);
      fx.done = true;
      return;
    }
    case 'lasso': case 'smokeRoll': case 'longShot': {
      // 5.112 올가미 · 연막 구르기 · 멀리서 한 발 (카야)
      const who = fx.owner ?? 'player', h = heroUnit(s, who);
      if (e.kind === 'lasso') lassoThrow(s, ctx, fx.pos, e, fx.scale, h?.pos ?? null);
      else if (e.kind === 'longShot') longShot(s, ctx, fx.pos, e, fx.scale);
      else if (h) smokeRoll(s, ctx, h, e, who);
      fx.done = true;
      return;
    }
    case 'podDrop': case 'tailwind': case 'sneeze': {
      // 5.110 씨앗 소포 · 순풍 · 재채기 가루 (누비)
      if (e.kind === 'podDrop') podDrop(s, fx.pos, e, fx.scale);
      else if (e.kind === 'tailwind') tailwind(s, fx.pos, e);
      else sneezeDust(s, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'javelin': case 'boltStep': case 'goodNews': {
      // 5.192 투창 · 번개 걸음 · 소식이요! (라훈)
      const who = fx.owner ?? 'player', h = heroUnit(s, who);
      if (e.kind === 'javelin') javelin(s, ctx, e.drop ? undefined : h, fx.pos, fx.dir, e, fx.scale);
      else if (h && e.kind === 'boltStep') boltStep(s, ctx, h, fx.pos, e, who, fx.scale);
      else if (h && e.kind === 'goodNews') goodNews(s, h, e, who);
      fx.done = true;
      return;
    }
    case 'comeHere': case 'boulder': case 'gatherUp': {
      // 5.195 이리 와 · 돌 던지기 · 불러들이기 (모스). 부관의 돌은 하늘에서 떨어진다
      const h = heroUnit(s, fx.owner ?? 'player'), mos = h?.defId === 'ms_hero' ? h : undefined;
      if (e.kind === 'boulder') boulder(s, ctx, fx.pos, e, mos, fx.scale);
      else if (mos && e.kind === 'comeHere') comeHere(s, mos, e);
      else if (mos && e.kind === 'gatherUp') gatherUp(s, ctx, fx.pos, e, mos, fx.scale);
      fx.done = true;
      return;
    }
    case 'shoutOut': shoutTick(s, ctx, fx, e); return; // 6.2 외침 · 고요 · 맞받아치기 (아나포라)
    case 'stillness': stillness(s, fx.pos, e, fx.scale); fx.done = true; return;
    case 'giveBack': giveBack(s, fx.pos, e, fx.scale); fx.done = true; return;
    case 'waterFall': waterFall(s, ctx, fx, e); fx.done = true; return; // 7.0 물벼락 · 얕은 여울 · 넘치는 잔 (플루비아)
    case 'shallows': shallows(s, fx.pos, e); fx.done = true; return;
    case 'brimming': brimming(s, fx.pos, e); fx.done = true; return;
    case 'presentArms': presentArms(s, ctx, fx, e); fx.done = true; return; // 6.4 받들어 창 · 근무 교대 · 거울 닦기 (바칸트)
    case 'relief': relief(s, fx.pos, e); fx.done = true; return;
    case 'blindLight': blindLight(s, fx.pos, e, fx.scale); fx.done = true; return;
    case 'coolant': coolant(s, ctx, fx, e); fx.done = true; return; // 6.3 냉각수 · 비상 격벽 · 이름 부르기 (요람)
    case 'hatch': hatch(s, ctx, fx.pos, e, fx.owner === 'allyAI' ? 'allyAI' : 'player', fx.scale); fx.done = true; return;
    case 'callName': callName(s, e, fx.scale); fx.done = true; return;
    case 'underline': case 'exempt': case 'reread': {
      // 6.1 밑줄 · 예외 조항 · 다시 읽기 (에딕트)
      if (e.kind === 'underline') underline(s, fx.pos, e, fx.scale);
      else if (e.kind === 'exempt') exempt(s, fx.pos, e, fx.scale);
      else reread(s, e, fx.owner ?? 'player', fx.scale);
      fx.done = true;
      return;
    }
    case 'rubbing': case 'notate': case 'slabs': {
      // 5.194 탁본 · 주석 달기 · 옛 기록 펼치기 (칼릭스)
      if (e.kind === 'rubbing') rubbing(s, ctx, fx.pos, e, fx.owner ?? 'player', fx.scale);
      else if (e.kind === 'notate') notate(s, fx.pos, e, fx.scale);
      else slabs(s, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'stomp': case 'furrow': case 'snack': {
      // 5.193 발 구르기 · 이랑 갈기 · 새참 (도르)
      if (e.kind === 'stomp') stomp(s, ctx, fx.pos, e, fx.scale);
      else if (e.kind === 'furrow') furrow(s, ctx, fx.pos, e, fx.scale);
      else snack(s, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'boltCall': case 'boltWard': case 'rodBurst': {
      // 5.191 벼락 예고 · 전기 방벽 · 방전 (이르마)
      if (e.kind === 'boltCall') boltCall(s, fx.pos, e, fx.owner ?? 'player', fx.scale);
      else if (e.kind === 'boltWard') boltWard(s, fx.pos, e, fx.scale);
      else rodBurst(s, ctx, e, fx.owner ?? 'player', fx.scale);
      fx.done = true;
      return;
    }
    case 'harpoonRain': case 'sailUp': case 'twister': {
      // 5.190 작살 세례 · 돛 펴기 · 회오리 (타마르)
      if (e.kind === 'harpoonRain') harpoonRain(s, fx.pos, e, fx.scale);
      else if (e.kind === 'sailUp') sailUp(s, fx.pos, e, fx.scale);
      else twister(s, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'icicleFall': case 'whiteNight': case 'hotKettle': {
      // 5.109 고드름 · 하얀 밤 · 뜨거운 찻주전자 (이바르)
      if (e.kind === 'icicleFall') icicleFall(s, fx.pos, e, fx.scale);
      else if (e.kind === 'whiteNight') whiteNight(s, fx.pos, e);
      else hotKettle(s, fx.pos, e);
      fx.done = true;
      return;
    }
    case 'staffFall': case 'spring': case 'leadLight': {
      // 5.108 지팡이 내리치기 · 샘물 · 앞장서는 빛 (비아토르)
      if (e.kind === 'staffFall') staffFall(s, ctx, fx.pos, e, fx.scale);
      else if (e.kind === 'spring') openSpring(s, fx.pos, e);
      else leadLight(s, fx.pos, e);
      fx.done = true;
      return;
    }
    case 'drillOrder': case 'volleyFire': case 'fieldKit': {
      // 5.107 구령 · 집중 사격 · 응급 처치 (하겐)
      if (e.kind === 'drillOrder') drillOrder(s, fx.pos, e);
      else if (e.kind === 'volleyFire') volleyFire(s, ctx, fx.pos, e, fx.scale);
      else fieldKit(s, fx.pos, e);
      fx.done = true;
      return;
    }
    case 'gravPress': case 'gravPull': case 'gravLight': {
      // 5.106 짓누르기 · 한데 모으기 · 가벼운 몸 (나디르)
      if (e.kind === 'gravPress') gravPress(s, ctx, fx.pos, e, fx.scale);
      else if (e.kind === 'gravPull') gravPull(s, ctx, fx.pos, e, fx.scale);
      else lighten(s, fx.pos, e.radius, e.duration, e.move, e.guard);
      fx.done = true;
      return;
    }
    case 'noonFlare': case 'windDial': case 'awning': {
      // 5.105 한낮 · 태엽 감기 · 차양 (메리디아)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') {
        if (e.kind === 'noonFlare') noonFlare(s, ctx, fx.pos, e, fx.scale);
        else if (e.kind === 'windDial') windDial(s, own, e.mul, e.duration);
        else awning(s, fx.pos, e, fx.scale);
      }
      fx.done = true;
      return;
    }
    case 'whisper': case 'tearDreams': case 'sweetRest': {
      // 5.104 속삭임 · 꿈 찢기 · 단잠 (레테)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') {
        if (e.kind === 'whisper') whisper(s, ctx, own, fx.pos, e, fx.scale);
        else if (e.kind === 'tearDreams') tearDreams(s, ctx, e.damage, fx.scale);
        else sweetRest(s, fx.pos, e, fx.scale);
      }
      fx.done = true;
      return;
    }
    case 'ventStoke': case 'warmSteam': {
      // 5.103 압력 돋우기 · 더운 김 (벨켄)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') { if (e.kind === 'ventStoke') stokeVents(s, own, e.amount); else warmSteam(s, own, e, fx.scale); }
      fx.done = true;
      return;
    }
    case 'skyFall': {
      // 5.102 별똥별 (라엘)
      skyFallTick(s, ctx, fx, e);
      return;
    }
    case 'starShower': case 'starMove': {
      // 5.102 별빛 내리기 · 별자리 옮기기 (라엘)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') { if (e.kind === 'starShower') starShower(s, own, e, fx.scale); else moveStars(s, own, fx.pos, e.extend); }
      fx.done = true;
      return;
    }
    case 'cardSlip': {
      // 5.101 밑장 빼기 (리코): 겹치지 않는 패
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') slipCards(s, ctx, own, e.count);
      fx.done = true;
      return;
    }
    case 'diceThrow': {
      // 5.101 주사위 폭탄 (리코)
      diceTick(s, ctx, fx, e);
      return;
    }
    case 'wager': {
      // 5.101 판돈 걸기 (리코)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') placeWager(s, own, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'starHammer': {
      // 5.33 별똥 망치 (포르낙스): 떨어지는 쇳덩이. 쓰러뜨린 적은 별 조각 곱절
      hammerTick(s, ctx, fx, e);
      return;
    }
    case 'forgeShare': {
      // 5.33 불씨 나누기 (포르낙스): 벼린 병력의 절반 단계를 곁의 병력에
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') shareFire(s, own, fx.pos, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'huskBurst': case 'huskWall': case 'shedArea': {
      // 5.38 케흐트: 독 껍질 · 허물 벽 · 허물 벗기기 (누구의 허물·병력인지는 fx.owner)
      const own = fx.owner ?? controllerOfSide(fx.side);
      shedEffect(s, ctx, fx, own === 'player' || own === 'allyAI' ? own : null);
      return;
    }
    case 'snowDrift': case 'snowSplit': case 'snowBurst': case 'snowLaunch': {
      // 5.35 그리다: 눈더미 · 눈사태 경보 · 급속 동결 · 작은 눈사태 (누구의 눈덩이인지는 fx.owner)
      const own = fx.owner ?? controllerOfSide(fx.side);
      snowEffect(s, ctx, fx, own === 'player' || own === 'allyAI' ? own : null);
      return;
    }
    case 'mirrorFlare': case 'mirrorPolish': case 'glare': case 'mirrorPlace': {
      // 5.37 세실리아: 빛 모으기 · 거울 닦기 · 눈부심 · 거울판 세우기 (누구의 거울판인지는 fx.owner)
      const own = fx.owner ?? controllerOfSide(fx.side);
      mirrorEffect(s, ctx, fx, own === 'player' || own === 'allyAI' ? own : null);
      return;
    }
    case 'ruFertilize': case 'ruSnare': case 'ruTransplant': case 'ruSeed': {
      // 5.36 루엔: 거름 주기 · 덩굴 그물 · 옮겨 심기 · 씨앗 한 줌 (누구의 식물인지는 fx.owner)
      const own = fx.owner ?? controllerOfSide(fx.side);
      gardenEffect(s, ctx, fx, own === 'player' || own === 'allyAI' ? own : null);
      return;
    }
    case 'layerSwap': case 'overlap': case 'refuge': {
      // 5.34 야누: 부분 전환 · 겹침 · 피신 (누구의 병력인지는 fx.owner)
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') januEffect(s, ctx, fx, own);
      fx.done = true;
      return;
    }
    case 'hush': {
      // 5.32 쉼표 (토니카): 안의 적이 잠깐 공격하지 못한다
      hushArea(s, fx.side, fx.pos, e.radius, e.seconds * fx.scale, e.bossMul);
      fx.done = true;
      return;
    }
    case 'round': {
      // 5.32 돌림노래 (토니카): 다음 스킬을 한 번 더 울릴 준비
      const own = fx.owner ?? controllerOfSide(fx.side);
      if (own === 'player' || own === 'allyAI') armRound(s, own, e.power * fx.scale, e.delay);
      emit(s, 'ring', fx.pos, '#ffe6a0', { life: 0.6, size: 120 });
      fx.done = true;
      return;
    }
    case 'evidence': {
      // 5.31 증거 제출 (카논): 구역 안 적에게 증거
      evidenceArea(s, fx.pos, e.radius, e.stacks);
      fx.done = true;
      return;
    }
    case 'strip': {
      // 5.15 공평한 판 (아우레아)
      stripArea(s, fx.side, fx.pos, e.radius, e.duration, e.damageTaken * fx.scale, e.slow ?? 0);
      fx.done = true;
      return;
    }
    case 'settle': {
      // 5.15 정산 (아우레아): 천칭이 없으면 아무 일도 없다
      settleScales(s, ctx, fx.owner ?? 'player', e.ratio * fx.scale, e.min);
      fx.done = true;
      return;
    }
    case 'ward': {
      // 5.13 마지막 배웅 (오연): 쓰러지기 직전의 내 병력이 잠깐 피해를 받지 않는다
      const sec = e.seconds * fx.scale;
      for (const u of s.units) {
        if (u.side !== fx.side || u.hp <= 0 || u.hp >= u.stats.maxHp * e.below) continue;
        if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
        u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + sec);
        emit(s, 'ring', u.pos, '#efe2b8', { life: Math.min(1, sec), size: u.radius * 2.6 });
      }
      emit(s, 'ring', fx.pos, '#efe2b8', { life: 0.8, size: e.radius * 2 });
      fx.done = true;
      return;
    }
    case 'harpoon': {
      // 5.14 작살 꿰기 (테레스): 선 위 첫 적을 꿰어 끌어온다
      harpoonStrike(s, ctx, fx.pos, fx.dir, e, fx.scale, (u) => bossK(fx, u), fx.fromUid ?? null);
      fx.done = true;
      return;
    }
    case 'cone': {
      // 5.14 뼈 산탄 (테레스): 부채꼴로 흩뿌린다
      coneBlast(s, ctx, fx.pos, fx.dir, e, fx.scale, (u) => bossK(fx, u), fx.fromUid ?? null);
      fx.done = true;
      return;
    }
    case 'brace': case 'rescue': case 'lure': {
      // 5.84 마르타: 붙어 서! · 업어 나르기 · 비상등 (모두 마르타 자리에서)
      const h = heroUnit(s, fx.owner ?? 'player');
      if (e.kind === 'brace') brace(s, h?.pos ?? fx.pos, e.radius, e.duration, e.shield * fx.scale);
      else if (h && e.kind === 'rescue') rescue(s, ctx, h, e, fx.scale);
      else if (h && e.kind === 'lure') lure(s, h, e.radius, e.seconds);
      fx.done = true;
      return;
    }
    case 'sendBack': {
      // 5.16 되돌리기 (미로): 내 기지 → 그곳 방향(적이 온 쪽)으로 되돌려 보낸다
      const base = ctx.mission.map.points.find((p) => p.kind === (fx.side === 'player' ? 'playerBase' : 'enemyBase'))?.pos;
      const dir = base ? Math.atan2(fx.pos.y - base.y, fx.pos.x - base.x) : fx.dir;
      sendBackArea(s, ctx, fx.pos, dir, e, fx.scale);
      fx.done = true;
      return;
    }
    case 'daze': {
      // 5.16 어지럼 파동 (미로)
      dazeArea(s, fx.pos, e.radius, e.seconds * fx.scale);
      fx.done = true;
      return;
    }
    case 'foldPath': {
      // 5.16 접힌 길 (미로): 시작점(fx.pos)에 들어선 내 병력이 끝점으로 건너간다
      const to = (fx.foldTo ??= foldEnd(ctx, fx.pos, fx.dir, e.length));
      if (fx.ticks === 0) {
        emit(s, 'flash', fx.pos, '#dffbff', { life: 0.25, size: e.radius * 1.5 });
        emit(s, 'flash', to, '#dffbff', { life: 0.25, size: e.radius * 1.5 });
      }
      while (fx.elapsed >= fx.ticks * 0.1 && fx.ticks * 0.1 < e.duration * fx.scale) {
        fx.ticks++;
        foldPathTick(s, fx.pos, to, e.radius);
        if (fx.ticks % 6 === 1) { emit(s, 'ring', fx.pos, RIFT_COLOR, { life: 0.6, size: e.radius * 2 }); emit(s, 'ring', to, RIFT_COLOR, { life: 0.6, size: e.radius * 2 }); }
      }
      if (fx.elapsed >= e.duration * fx.scale) fx.done = true;
      return;
    }
    case 'sporeStorm': {
      // 5.21 포자 폭풍의 기억 (에반 궁극기): 폭풍을 걸고, 1초마다 잠식된 적 곁에 포자가 일렁이다가, 끝날 때 모두 터뜨린다
      if (fx.ticks === 0) { startStorm(s, e.duration, e.mul, e.passRadius); s.flash = Math.max(s.flash, 0.3); }
      while (fx.elapsed >= fx.ticks && fx.ticks < e.duration) {
        fx.ticks++;
        for (const u of corrodedFoes(s, 3).slice(0, 24)) emit(s, 'smoke', u.pos, '#9a7a40', { count: 1, speed: 30, life: 1.2, size: 10, drag: 1 });
      }
      if (fx.elapsed >= e.duration) {
        if (s.corrodeStorm) s.corrodeStorm = undefined;
        detonateAll(s, ctx, fx.side, e.perStack * fx.scale, e.spreadRadius, 0.5);
        emit(s, 'flash', fx.pos, AMBER, { life: 0.3, size: 120 });
        fx.done = true;
      }
      return;
    }
    case 'web': {
      // 5.23 거미줄 투척 (실라): 반지름 안 적을 그 자리에 묶는다 (공격은 한다). 보스·시설은 0.4배
      for (const u of s.units) {
        if (u.side === fx.side || u.hp <= 0 || u.riftHeld) continue;
        if (dist2(u.pos, fx.pos) > (e.radius + u.radius) ** 2) continue;
        const sec = e.seconds * fx.scale * (isBoss(u) || (unitById.get(u.defId)?.stats.moveSpeed ?? 0) <= 0 ? 0.4 : 1);
        u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
        emit(s, 'ring', u.pos, PEARL, { life: Math.min(1, sec), size: u.radius * 2.4 });
      }
      emit(s, 'ring', fx.pos, PEARL, { life: 0.7, size: e.radius * 2 });
      emit(s, 'spark', fx.pos, PEARL_GOLD, { count: 14, speed: e.radius * 1.6, life: 0.45, size: 1.8, drag: 3 });
      sound(s, 'boomSmall');
      fx.done = true;
      return;
    }
    case 'nerveSpur': {
      // 5.23 신경 자극 (실라): 지금 실로 이어진 내 병력만 빨라진다
      const own = fx.owner ?? controllerOfSide(fx.side);
      for (const u of s.units) {
        if (u.controller !== own || u.hp <= 0 || !u.nerveLinks) continue;
        keyedBuff(s, u, 'slSpur', e.duration, [{ stat: 'attackCooldown', op: 'mul', value: -e.attackSpeed * fx.scale }]);
        emit(s, 'spark', u.pos, PEARL_GOLD, { count: 2, speed: 50, life: 0.5, size: 1.8 });
      }
      s.flash = Math.max(s.flash, 0.12);
      fx.done = true;
      return;
    }
    case 'cocoonWrap': {
      // 5.23 고치 감싸기 (실라): 체력 비율이 가장 낮은 내 병력 count 기에 보호막
      const own = fx.owner ?? controllerOfSide(fx.side);
      const pool = s.units.filter((u) => u.controller === own && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure'))
        .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp || a.uid - b.uid).slice(0, e.count);
      for (const u of pool) {
        const sh = u.stats.maxHp * e.shield * fx.scale;
        const had = u.buffs.find((b) => b.key === 'slCocoon');
        if (had) had.until = s.time + e.duration;
        else keyedBuff(s, u, 'slCocoon', e.duration, [{ stat: 'maxShield', op: 'add', value: sh }]);
        u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + sh);
        emit(s, 'ring', u.pos, PEARL, { life: 0.8, size: u.radius * 2.8 });
        emit(s, 'spark', u.pos, PEARL, { count: 5, speed: 40, life: 0.6, size: 1.6, drag: 2 });
      }
      fx.done = true;
      return;
    }
    case 'hiveSync': {
      // 5.23 전 군체 동기화 (실라 궁극기): 모두 잇고 번개 그물을 mul 배로 켠다 (번개는 nerve.updateNerve 가 친다)
      const own = fx.owner ?? 'player';
      if (fx.ticks === 0) { startSync(s, own, e.duration, e.mul * fx.scale); s.flash = Math.max(s.flash, 0.35); addShake(s, 0.25); }
      while (fx.elapsed >= fx.ticks && fx.ticks < e.duration) {
        fx.ticks++;
        for (const u of s.units) if (u.controller === own && u.hp > 0 && u.nerveLinks && (u.uid + fx.ticks) % 4 === 0) emit(s, 'spark', u.pos, PEARL_GOLD, { count: 1, speed: 40, life: 0.5, size: 2 });
      }
      if (fx.elapsed >= e.duration) fx.done = true;
      return;
    }
    case 'droneStorm': {
      // 5.22 군집 폭풍 (볼코바 궁극기): 드론 사격 mul 배를 걸고, interval 초마다 드론 떼가 보이는 적들에게 흩어져 날아간다
      const own = fx.owner ?? 'player';
      if (fx.ticks === 0) { startDroneStorm(s, e.duration, e.mul, own); s.flash = Math.max(s.flash, 0.25); }
      while (fx.elapsed >= fx.ticks * e.interval && fx.ticks * e.interval < e.duration) {
        fx.ticks++;
        stormVolley(s, ctx, own, fx.side, e.bolts, e.boltDamage * fx.scale, e.reach, (u) => bossK(fx, u));
      }
      if (fx.elapsed >= e.duration) fx.done = true;
      return;
    }
    case 'banish': {
      // 5.21 접힌 저편 (미로 궁극기): 처음 틱에 둘레의 적을 다른 차원으로 보낸다. 돌려보내기는 rift.updateBanished.
      // 효과는 소용돌이 연출 동안만 남는다
      if (fx.ticks === 0) {
        fx.ticks = 1;
        fx.pulled = banishArea(s, fx.pos, e, fx.owner ?? 'player');
        addShake(s, 0.3);
      }
      if (fx.elapsed >= BANISH_FX_TIME) fx.done = true;
      return;
    }
    case 'tremor': {
      // 5.14 땅울림 경보 (테레스): 0.25초마다 안의 적을 느리게 하고 드러낸다
      if (fx.ticks === 0) {
        emit(s, 'ring', fx.pos, ECHO_COLOR, { life: 0.9, size: e.radius * 2 });
        emit(s, 'debris', fx.pos, '#6a5a44', { count: 14, speed: e.radius * 1.2, life: 0.7, size: 2.6 });
        addShake(s, 0.15);
      }
      while (fx.elapsed >= fx.ticks * 0.25 && fx.ticks * 0.25 < e.duration) {
        fx.ticks++;
        tremorTick(s, fx.pos, e.radius, e.slow, 0.4);
        if (fx.ticks % 4 === 0) emit(s, 'ring', fx.pos, ECHO_COLOR, { life: 0.6, size: e.radius * 2 });
      }
      if (fx.elapsed >= e.duration) fx.done = true;
      return;
    }
    case 'buff': {
      const until = s.time + e.duration;
      for (const u of s.units) {
        if (u.side !== fx.side || u.hp <= 0) continue;
        if (e.radius !== undefined && dist2(u.pos, fx.pos) > e.radius ** 2) continue;
        const def = unitById.get(u.defId);
        if (!def || !e.modifiers.some((m) => matchesFilter(def, m.filter))) continue;
        // 레벨 보상의 효과 배율(effectScale)은 버프 수치에도 곱한다 (예: 공격 속도 -30% → -39%)
        u.buffs.push({ modifiers: fx.scale === 1 ? e.modifiers : e.modifiers.map((m) => ({ ...m, value: m.value * fx.scale })), until, ...(fx.sourceSkillId && !fx.ult ? { from: fx.sourceSkillId } : {}) });
        refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
        emit(s, 'ring', u.pos, color, { life: 0.4, size: u.radius * 2 });
      }
      fx.done = true;
      return;
    }
    case 'heal': {
      for (const u of s.units) {
        if (u.side !== fx.side || u.hp <= 0) continue;
        if (e.radius !== undefined && dist2(u.pos, fx.pos) > e.radius ** 2) continue;
        const def = unitById.get(u.defId);
        if (e.filter && (!def || !matchesFilter(def, e.filter))) continue;
        const over = u.hp + e.amount * fx.scale - u.stats.maxHp;
        u.hp = Math.min(u.stats.maxHp, u.hp + e.amount * fx.scale);
        if (over > 0 && u.controller === 'player' && mailOn(s)) addMail(s, u, over); // 린네아 「서리 갑옷」 교리
        emit(s, 'ember', u.pos, '#7dffb0', { count: 3, speed: 40, life: 0.6, size: 2.5 });
      }
      fx.done = true;
      return;
    }
    case 'mechCharge': {
      const st = mstate(s, fx.owner ?? 'player');
      st.charge = Math.min(1, st.charge + e.amount * fx.scale);
      emit(s, 'ring', fx.pos, '#d8c25a', { life: 0.6, size: 90 });
      fx.done = true;
      return;
    }
    case 'tunnelRecall': {
      tunnelRecall(s, ctx, fx.owner ?? 'player', fx.pos, e.delay, Math.round(e.max * fx.scale));
      fx.done = true;
      return;
    }
    case 'grantResource': {
      if (fx.side === 'player') {
        s.resources.alloy += (e.resource.alloy ?? 0) * fx.scale;
        s.resources.ether += (e.resource.ether ?? 0) * fx.scale;
      }
      emit(s, 'ring', fx.pos, '#ffd86b', { life: 0.6, size: 80 });
      fx.done = true;
      return;
    }
  }
}

/** 방벽 안으로 들어오는 적 직사 투사체를 흡수 (흡수하면 true) */
export function makeBarrierAbsorber(s: BattleState) {
  return (p: ProjectileState): boolean => {
    for (const fx of s.effects) {
      if (fx.done || fx.effect.kind !== 'barrier' || fx.side === p.side) continue;
      const r = fx.effect.radius;
      if (dist2(p.pos, fx.pos) <= r * r && dist2(p.from, fx.pos) > r * r) {
        fx.hp -= p.damage;
        emit(s, 'spark', p.pos, '#7fe8ff', { count: 3, speed: 120, life: 0.2, size: 2 });
        return true;
      }
    }
    return false;
  };
}

function distToSegment(p: Vec2, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / len2));
  return Math.hypot(p.x - (ax + dx * t), p.y - (ay + dy * t));
}
