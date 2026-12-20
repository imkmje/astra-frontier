/**
 * 출격 보급품 고급·최상급 규칙 (SortieRule). 전투를 만들 때 고른 보급품의 규칙을 state.sortieFx 에 담아 두고,
 * 틱·처치·피해·공세·궁극기·스킬 때마다 여기서 처리한다. 난수는 쓰지 않는다 (같은 판은 늘 같게).
 */
import type { BattleCtx } from './combat';
import type { BattleState, Id, SortieBuff, SortieRule, StatModifier, UnitDef, UnitState } from './types';
import { unitById } from '../data/registry';
import { keyedBuff } from './fear';
import { refreshUnitStats } from './stats';
import { spawnUnit } from './spawn';
import { emit, sound } from './fx';
import { radio } from './radio';

const WHO = '보급 장교';
const SUPPLY_COLOR = '#7fe3c4';
/** 전우 구호: 쓰러진 병력 곁 이 거리 안의 병력이 회복한다 */
export const LOSS_HEAL_RADIUS = 160;
/** 낮은 체력 규칙을 다시 살피는 간격(초) */
const LOW_EVERY = 0.25;

/** 뽑을 수 있는 병종 가운데 가장 비싼 것 (에테르는 자재 2배로 친다). 영웅·건물은 뺀다 */
export function priciestBuildable(ids: readonly Id[]): Id | null {
  let best: Id | null = null, top = -1;
  for (const id of ids) {
    const d = unitById.get(id);
    if (!d || d.tags.includes('hero') || d.tags.includes('structure')) continue;
    const v = d.cost.alloy + d.cost.ether * 2;
    if (v > top) { top = v; best = id; }
  }
  return best;
}

/** 전투를 만들 때: 규칙을 담고, 시작 규칙을 바로 적용한다 */
export function initSortieFx(s: BattleState, rules: SortieRule[]): void {
  if (!rules.length) return;
  s.sortieFx = { rules: rules.map((r) => structuredClone(r)), n: {} };
  for (const r of rules) {
    if (r.kind !== 'start') continue;
    if (r.skillsReady) for (const sk of s.skills) sk.cooldownLeft = 0;
    if (r.mechFull) s.mechanic.charge = 1;
  }
}

const rulesOf = (s: BattleState) => s.sortieFx?.rules ?? [];
const mine = (s: BattleState) => s.units.filter((u) => u.controller === 'player' && u.hp > 0);
const baseOf = (_s: BattleState, ctx: BattleCtx) => ctx.mission.map.points.find((p) => p.kind === 'playerBase');

function refreshAll(s: BattleState): void {
  for (const u of s.units) {
    if (u.controller !== 'player' && u.controller !== 'defense') continue;
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

/** 내 편 전역 수정자를 tag 를 붙여 더한다 (player·defense 가 같은 배열이면 한 번만) */
function addTagged(s: BattleState, tag: string, mods: StatModifier[]): void {
  const tagged = mods.map((m) => ({ ...m, tag }));
  const same = s.modifiers.defense === s.modifiers.player;
  s.modifiers.player = [...s.modifiers.player, ...tagged];
  s.modifiers.defense = same ? s.modifiers.player : [...s.modifiers.defense, ...tagged];
  refreshAll(s);
}
function dropTagged(s: BattleState, tag: string): void {
  const same = s.modifiers.defense === s.modifiers.player;
  s.modifiers.player = s.modifiers.player.filter((m) => m.tag !== tag);
  s.modifiers.defense = same ? s.modifiers.player : s.modifiers.defense.filter((m) => m.tag !== tag);
  refreshAll(s);
}

function buffAll(s: BattleState, key: string, b: SortieBuff): void {
  for (const u of mine(s)) keyedBuff(s, u, key, b.sec, b.mods);
}

function healArmy(s: BattleState, ratio: number, who: 'army' | 'defense' = 'army'): void {
  const ctl = who === 'army' ? 'player' : 'defense';
  for (const u of s.units) {
    if (u.controller !== ctl || u.hp <= 0 || u.hp >= u.stats.maxHp) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * ratio);
    emit(s, 'ember', u.pos, '#7dffb0', { count: 3, speed: 40, life: 0.6, size: 2.5 });
  }
}

function healBase(s: BattleState, ctx: BattleCtx, ratio: number): void {
  const b = baseOf(s, ctx);
  const ps = b && s.points[b.id];
  if (!b || !ps || ps.hp === null || !b.hp) return;
  ps.hp = Math.min(b.hp, ps.hp + b.hp * ratio);
  emit(s, 'ring', b.pos, '#9fe8ff', { life: 0.9, size: b.radius * 3 });
}

/** 기지 앞에 병력을 세운다 (자리는 정해진 격자) */
function spawnAtBase(s: BattleState, ctx: BattleCtx, unitId: Id, count: number, drop = false): void {
  const b = baseOf(s, ctx);
  if (!b) return;
  for (let i = 0; i < count; i++) {
    const pos = { x: b.pos.x + b.radius + 30 + Math.floor(i / 3) * 34, y: b.pos.y + ((i % 3) - 1) * 34 };
    const u = spawnUnit(s, unitId, 'player', 'player', pos);
    if (u && drop) emit(s, 'flash', u.pos, '#ffe9b0', { life: 0.3, size: u.radius * 4 });
  }
  if (drop) { emit(s, 'ring', b.pos, '#ffd27a', { life: 1, size: b.radius * 4 }); sound(s, 'ready', b.pos); }
}

function grant(s: BattleState, alloy = 0, ether = 0): void {
  s.resources.alloy += alloy;
  s.resources.ether += ether;
}

/** 매 틱 */
export function updateSortieFx(s: BattleState, ctx: BattleCtx, dt: number): void {
  const fx = s.sortieFx;
  if (!fx) return;
  // 공세 때 건 시간 한정 전역 수정자 끝내기
  if (fx.timed) for (const [tag, until] of Object.entries(fx.timed)) {
    if (s.time >= until) { delete fx.timed[tag]; dropTagged(s, tag); }
  }
  fx.rules.forEach((r, i) => {
    switch (r.kind) {
      case 'timed': {
        const on = fx.n[i] ?? 0; // 0 아직, 1 켜짐, 2 끝
        const from = r.from ?? 0, until = r.until ?? Infinity;
        if (on === 0 && s.time >= from) {
          fx.n[i] = 1; addTagged(s, `sfx${i}`, r.mods);
          if (r.say && from > 0) { radio(s, WHO, r.say, 'good'); sound(s, 'ready'); }
        } else if (on === 1 && s.time >= until) {
          fx.n[i] = 2; dropTagged(s, `sfx${i}`);
          if (r.say && until < Infinity) radio(s, WHO, r.say, 'info');
        }
        return;
      }
      case 'lowHp': {
        const next = fx.n[i] ?? 0;
        if (s.time < next) return;
        fx.n[i] = s.time + LOW_EVERY;
        for (const u of mine(s)) if (u.hp < u.stats.maxHp * r.below) keyedBuff(s, u, `sfxLow${i}`, LOW_EVERY * 2, r.mods);
        return;
      }
      case 'pulse': {
        const next = fx.n[i] ?? r.every;
        if (s.time < next) { fx.n[i] = next; return; }
        fx.n[i] = next + r.every;
        grant(s, r.alloy, r.ether);
        if (r.heal) healArmy(s, r.heal, r.who);
        if (r.baseHeal) healBase(s, ctx, r.baseHeal);
        if (r.say) radio(s, WHO, r.say, 'good');
        const b = baseOf(s, ctx);
        if (b && (r.heal || r.alloy || r.ether)) emit(s, 'ring', b.pos, SUPPLY_COLOR, { life: 0.8, size: b.radius * 3 });
        return;
      }
      case 'baseLow': {
        if (fx.n[i]) return;
        const b = baseOf(s, ctx);
        const ps = b && s.points[b.id];
        if (!b || !ps || ps.hp === null || !b.hp || ps.hp > b.hp * r.below) return;
        fx.n[i] = 1;
        radio(s, WHO, r.say, 'good');
        if (r.elite) { const id = priciestBuildable(s.buildable); if (id) spawnAtBase(s, ctx, id, r.elite, true); }
        if (r.buff) buffAll(s, `sfxBase${i}`, r.buff);
        if (r.ult) addUlt(s, r.ult);
        if (r.baseHeal) healBase(s, ctx, r.baseHeal);
        s.flash = Math.max(s.flash, 0.3);
        return;
      }
      default:
        return;
    }
  });
  void dt;
}

function addUlt(s: BattleState, v: number): void {
  const st = s.ult?.player;
  if (st) st.charge = Math.min(1, st.charge + v);
}

/** 적 공세가 시작될 때 (simulation.updateWaves) */
export function sortieOnWave(s: BattleState, ctx: BattleCtx): void {
  const fx = s.sortieFx;
  if (!fx) return;
  fx.rules.forEach((r, i) => {
    if (r.kind !== 'onWave') return;
    if (r.units && s.buildable[0]) spawnAtBase(s, ctx, s.buildable[0], r.units);
    if (r.buff) buffAll(s, `sfxWave${i}`, r.buff);
    if (r.shieldFill) for (const u of mine(s)) u.shield = u.stats.maxShield ?? 0;
    if (r.gbuff) {
      const tag = `sfxWaveG${i}`;
      const had = fx.timed?.[tag] !== undefined;
      (fx.timed ??= {})[tag] = s.time + r.gbuff.sec;
      if (!had) addTagged(s, tag, r.gbuff.mods);
    }
    if (r.ult) addUlt(s, r.ult);
    if (r.mech) s.mechanic.charge = Math.min(1, s.mechanic.charge + r.mech);
    grant(s, r.alloy, r.ether);
    if (r.rush) for (const q of s.productionQueue.slice(0, r.rush)) q.timeLeft = 0;
  });
}

/** 적이 쓰러졌을 때 (combat.onUnitKilled) */
export function sortieOnKill(s: BattleState, dead: UnitState, def: UnitDef | undefined): void {
  const fx = s.sortieFx;
  if (!fx) return;
  fx.rules.forEach((r, i) => {
    switch (r.kind) {
      case 'onKill': {
        if (r.tagsAny && !(def && r.tagsAny.some((t) => def.tags.includes(t)))) return;
        if (r.to === 'all') { buffAll(s, `sfxKill${i}`, { sec: r.sec, mods: r.mods }); return; }
        const k = dead.lastAttacker === undefined ? undefined : s.units.find((x) => x.uid === dead.lastAttacker);
        if (k && k.controller === 'player' && k.hp > 0) keyedBuff(s, k, `sfxKill${i}`, r.sec, r.mods);
        return;
      }
      case 'killRes':
        grant(s, r.alloy, r.ether);
        return;
      case 'killEvery': {
        const c = (fx.n[i] ?? 0) + 1;
        if (c < r.n) { fx.n[i] = c; return; }
        fx.n[i] = 0;
        grant(s, r.alloy, r.ether);
        if (r.heal) healArmy(s, r.heal);
        radio(s, WHO, r.say, 'good');
        sound(s, 'ready');
        return;
      }
      default:
        return;
    }
  });
}

/** 내 병력이 쓰러졌을 때 (combat.onUnitKilled) */
export function sortieOnLoss(s: BattleState, dead: UnitState, def: UnitDef | undefined): void {
  const fx = s.sortieFx;
  if (!fx || dead.controller !== 'player') return;
  fx.rules.forEach((r, i) => {
    if (r.kind !== 'onLoss') return;
    if (r.heal) {
      const R2 = LOSS_HEAL_RADIUS * LOSS_HEAL_RADIUS;
      for (const a of mine(s)) {
        if (a === dead || a.hp >= a.stats.maxHp) continue;
        if ((a.pos.x - dead.pos.x) ** 2 + (a.pos.y - dead.pos.y) ** 2 > R2) continue;
        a.hp = Math.min(a.stats.maxHp, a.hp + a.stats.maxHp * r.heal);
      }
      emit(s, 'ring', dead.pos, '#7dffb0', { life: 0.6, size: LOSS_HEAL_RADIUS * 2 });
    }
    if (r.refundFirst && def && !def.tags.includes('hero')) {
      const used = fx.n[i] ?? 0;
      if (used >= r.refundFirst) return;
      fx.n[i] = used + 1;
      // 회수 규약(scrapRefund)으로 이미 돌려받는 몫은 빼고 나머지를 채운다
      const rest = 1 - Math.min(1, dead.stats.scrapRefund ?? 0);
      grant(s, Math.round(def.cost.alloy * rest), Math.round(def.cost.ether * rest));
      emit(s, 'spark', dead.pos, '#ffd27a', { count: 6, speed: 60, life: 0.5, size: 2.5 });
    }
  });
}

/** 큰 피해 무효 (combat.damageUnit, 막·장갑보다 먼저). 막았으면 true */
export function sortieBlocksHit(s: BattleState, u: UnitState, dmg: number): boolean {
  const fx = s.sortieFx;
  if (!fx || u.controller !== 'player' || u.sortieGuard) return false;
  for (const r of fx.rules) {
    if (r.kind !== 'bigHit' || dmg < u.stats.maxHp * r.ratio) continue;
    u.sortieGuard = true;
    u.hitFlash = 0.1;
    emit(s, 'ring', u.pos, '#bfe6ff', { life: 0.5, size: u.radius * 5 });
    emit(s, 'spark', u.pos, '#e6f6ff', { count: 8, speed: 90, life: 0.4, size: 2.5 });
    return true;
  }
  return false;
}

/** 내 궁극기를 쓸 때 (ultimate.castUlt) */
export function sortieOnUlt(s: BattleState): void {
  rulesOf(s).forEach((r, i) => { if (r.kind === 'onUlt') buffAll(s, `sfxUlt${i}`, { sec: r.sec, mods: r.mods }); });
}

/** 내 스킬을 쓸 때 (simulation.castSkill): 다른 스킬의 대기를 줄인다 */
export function sortieOnSkill(s: BattleState, slotIndex: number): void {
  for (const r of rulesOf(s)) {
    if (r.kind !== 'onSkill') continue;
    s.skills.forEach((sk, j) => { if (j !== slotIndex) sk.cooldownLeft = Math.max(0, sk.cooldownLeft - r.cdCut); });
  }
}
