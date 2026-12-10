/**
 * AI 아군 사령관 (협동전, 0.10.0).
 *
 * - 자기 몫의 자재·에테르를 따로 받는다 (기지 보급의 60%, 에테르 초당 0.5). 플레이어 자원과 섞이지 않는다.
 * - 해금된 병종을 돌아가며 한 기씩 생산해 기지 옆에 내보낸다. 동시에 최대 MAX_ARMY 기.
 * - 3초마다 판단해 부대를 움직인다:
 *     방어(defend) : 기지 앞에서 버팀
 *     합류(join)   : 플레이어 부대 한가운데로 따라감
 *     자율(auto)   : 기지 근처에 적이 오면 막으러 가고, 아니면 6기 이상 모였을 때 지금 목표 지점으로 진격
 * - 스킬은 자동 스킬과 같은 판단(planSkill)으로 1초마다 하나씩 쓴다. 자원 지급 스킬은 쓰지 않는다.
 * - 3.9: 사령관 고유 장치도 1초마다 판단해 쓴다(mechanicAI.planMechanic). 장치 상태는 ally.mechanic 에 따로 둔다.
 */
import { skillById, unitById } from '../data/registry';
import { scaleEffect } from './areaScale';
import { planSkill } from './autoplay';
import type { BattleCtx } from './combat';
import { startEffect } from './effects';
import { emit } from './fx';
import { deferIfSieged, toggleSiege, tryDropProduced } from './mechanics';
import { planMechanic } from './mechanicAI';
import { skillTweakOf } from './perks';
import { roleFormation } from './simulation';
import { spawnUnit } from './spawn';
import { resolveGlobal } from './stats';
import type { AllyMode, AllyState, BattleState, CommanderDef, MissionDef, UnitOrder, UnitState, Vec2 } from './types';

const MAX_ARMY = 22;
const INCOME_SHARE = 0.6;
const ETHER_PER_SEC = 0.5;
const THINK_EVERY = 3;
const DEFEND_RADIUS = 650;

export const ALLY_MODES: AllyMode[] = ['auto', 'defend', 'join'];
export const ALLY_MODE_LABEL: Record<AllyMode, string> = { auto: '자율', defend: '기지 방어', join: '내 부대 합류' };

export function createAlly(c: CommanderDef, level: number, mission: MissionDef): AllyState {
  return {
    commanderId: c.id,
    level,
    alloy: Math.round(mission.startResources.alloy * 0.6),
    ether: Math.round(mission.startResources.ether * 0.5),
    buildable: c.units.filter((u) => u.unlockLevel <= level && !u.maxActive).map((u) => u.id),
    produceNext: 0,
    producing: null,
    skills: c.skills.filter((sk) => sk.unlockLevel <= level).map((sk) => ({
      skillId: sk.id, source: 'main' as const, cooldownLeft: (sk.initialCooldown ?? 0) + 20, ...skillTweakOf(c, level, sk.id),
    })),
    mode: 'auto',
    thinkTimer: 1,
    skillTimer: 2,
    mechanic: { beacon: null, charge: 0 },
  };
}

export function setAllyMode(s: BattleState, mode: AllyMode): void {
  if (!s.ally) return;
  s.ally.mode = mode;
  s.ally.thinkTimer = 0; // 바로 반영
}

const basePoint = (ctx: BattleCtx) => ctx.mission.map.points.find((p) => p.kind === 'playerBase');

/** 아군 병력이 나오는 곳: 기지 옆 (플레이어 병력과 겹치지 않게 살짝 위) */
function rallyPos(ctx: BattleCtx): Vec2 {
  const b = basePoint(ctx);
  return b ? { x: b.pos.x + b.radius * 0.4, y: b.pos.y - b.radius - 40 } : { x: 100, y: 100 };
}

export function allyUnits(s: BattleState): UnitState[] {
  return s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0);
}

export function updateAlly(s: BattleState, ctx: BattleCtx, dt: number): void {
  const a = s.ally;
  if (!a) return;
  a.alloy += ctx.mission.baseAlloyPerSecond * INCOME_SHARE * resolveGlobal('alloyIncome', 1, s.modifiers.allyAI) * dt;
  a.ether += ETHER_PER_SEC * resolveGlobal('etherIncome', 1, s.modifiers.allyAI) * dt;
  for (const k of a.skills) k.cooldownLeft = Math.max(0, k.cooldownLeft - dt);

  produce(s, ctx, a, dt);

  a.thinkTimer -= dt;
  if (a.thinkTimer <= 0) { a.thinkTimer = THINK_EVERY; think(s, ctx, a); }

  a.skillTimer -= dt;
  if (a.skillTimer <= 0) { a.skillTimer = 1; castOne(s, ctx, a); planMechanic(s, ctx, 'allyAI'); }
}

function produce(s: BattleState, ctx: BattleCtx, a: AllyState, dt: number): void {
  if (a.producing) {
    a.producing.left -= dt;
    if (a.producing.left > 0) return;
    if (tryDropProduced(s, a.producing.unitId, 'allyAI')) { a.producing = null; return; }
    const pos = rallyPos(ctx);
    const u = spawnUnit(s, a.producing.unitId, 'player', 'allyAI',
      { x: pos.x + ((s.nextId * 37) % 60) - 30, y: pos.y + ((s.nextId * 53) % 40) - 20 });
    if (u) u.order = { type: 'attackMove', pos: { x: pos.x + 80, y: pos.y } };
    a.producing = null;
  }
  if (!a.buildable.length || allyUnits(s).length >= MAX_ARMY) return;
  // 차례대로, 모자라면 모일 때까지 기다린다 (싼 것만 뽑아 비율이 깨지지 않게)
  const id = a.buildable[a.produceNext % a.buildable.length];
  const def = unitById.get(id);
  if (!def) { a.produceNext++; return; }
  const cost = def.cost;
  if (a.alloy < cost.alloy || a.ether < cost.ether) return;
  a.alloy -= cost.alloy;
  a.ether -= cost.ether;
  a.producing = { unitId: id, left: def.buildTime * resolveGlobal('buildTime', 1, s.modifiers.allyAI) };
  a.produceNext++;
}

function moveAll(s: BattleState, units: UnitState[], pos: Vec2): void {
  if (!units.length) return;
  for (const [u, slot] of roleFormation(units, pos)) {
    const order: UnitOrder = { type: 'attackMove', pos: slot };
    if (u.siegeState !== 'mobile') {
      // 공성 중인 포대는 목표가 멀 때만 접고 이동
      if (d2(u.pos, slot) > 260 ** 2) deferIfSieged(s, u, order);
      continue;
    }
    u.order = order;
    u.targetUid = null;
    u.targetPointId = null;
  }
}

const centroid = (us: UnitState[]): Vec2 => ({
  x: us.reduce((t, u) => t + u.pos.x, 0) / us.length,
  y: us.reduce((t, u) => t + u.pos.y, 0) / us.length,
});
const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function think(s: BattleState, ctx: BattleCtx, a: AllyState): void {
  const mine = allyUnits(s);
  if (!mine.length) return;
  autoSiege(s, mine);
  const base = basePoint(ctx);
  const front = base ? { x: base.pos.x + base.radius + 120, y: base.pos.y - 40 } : rallyPos(ctx);

  if (a.mode === 'defend') { moveAll(s, mine, front); return; }

  if (a.mode === 'join') {
    const players = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
    moveAll(s, mine, players.length ? centroid(players) : front);
    return;
  }

  // 자율: 기지가 위험하면 먼저 막는다
  if (base) {
    const threats = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && d2(u.pos, base.pos) <= DEFEND_RADIUS ** 2);
    if (threats.length >= 2) {
      const t = threats.reduce((b, u) => (d2(u.pos, base.pos) < d2(b.pos, base.pos) ? u : b), threats[0]);
      moveAll(s, mine, t.pos);
      return;
    }
  }
  const obj = ctx.mission.objectives[s.objectiveIndex];
  const pointId = obj && 'pointId' in obj ? obj.pointId : null;
  const p = pointId ? ctx.mission.map.points.find((x) => x.id === pointId) : null;
  if (p && obj?.type !== 'protect' && mine.length >= 6) { moveAll(s, mine, p.pos); return; }
  // 무한 모드·버티기: 플레이어 부대가 나가 있으면 함께, 아니면 기지 앞
  const players = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  if (players.length && base && d2(centroid(players), base.pos) > 500 ** 2 && mine.length >= 6) { moveAll(s, mine, centroid(players)); return; }
  moveAll(s, mine, front);
}

function castOne(s: BattleState, ctx: BattleCtx, a: AllyState): void {
  const mine = allyUnits(s);
  if (!mine.length) return;
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const base = basePoint(ctx)?.pos ?? { x: 0, y: 0 };
  for (const slot of a.skills) {
    if (slot.cooldownLeft > 0) continue;
    const sk = skillById.get(slot.skillId);
    if (!sk || sk.effects.some((e) => e.kind === 'grantResource')) continue;
    const cost = Math.round(resolveGlobal('skillEtherCost', sk.etherCost, s.modifiers.allyAI));
    if (a.ether < cost) continue;
    const plan = planSkill(sk, mine, foes, [base, ...mine.map((u) => u.pos)]);
    if (!plan) continue;
    a.ether -= cost;
    slot.cooldownLeft = sk.cooldown * (slot.cooldownMul ?? 1) * resolveGlobal('skillCooldown', 1, s.modifiers.allyAI);
    slot.cooldownTotal = slot.cooldownLeft;
    const at = sk.targeting.type === 'global' ? base : plan.pos;
    for (const e of sk.effects) startEffect(s, scaleEffect(e, s.areaMul?.allyAI ?? 1), 'player', at, plan.dir, slot.effectScale ?? 1, sk.id);
    emit(s, 'ring', at, '#9ad8ff', { life: 0.5, size: 60 });
    return;
  }
}

/** 공성 병종: 멈춰 있고 적이 사거리 가까이 오면 전개 */
function autoSiege(s: BattleState, mine: UnitState[]): void {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const ids: number[] = [];
  for (const u of mine) {
    if (u.siegeState !== 'mobile' || !unitById.get(u.defId)?.siege) continue;
    const settled = u.order.type === 'idle' || (u.order.type === 'attackMove' && d2(u.pos, u.order.pos) < 70 ** 2);
    const reach = u.stats.attackRange * 1.3;
    if (settled && foes.some((f) => d2(f.pos, u.pos) <= reach * reach)) ids.push(u.uid);
  }
  if (ids.length) toggleSiege(s, ids, 'allyAI');
}
