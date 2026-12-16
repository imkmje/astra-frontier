/**
 * 13~14장 시험용 봇 (tests/bot.ts 의 runBot 과 같은 틀 + 땅 밑 작전에 필요한 두 가지).
 *  - 요격 목표(뿌리 마디처럼 제자리에 선 적을 부수는 목표)면 남은 대상 가운데 병력에 가장 가까운 것으로 간다.
 *  - 열린 땅속 길로 가는 편이 걸어가는 것보다 훨씬 가까우면 그 입구로 보낸다(사람이 입구를 누르는 것과 같다).
 * 화면 없이 엔진만 돌린다.
 */
import { commandMove, step } from '../src/engine/simulation';
import { mechanicOf, toggleSiege } from '../src/engine/mechanics';
import { autoUnsiege, planMechanic } from '../src/engine/mechanicAI';
import { aiHeroRecall } from '../src/engine/hero';
import { bossRushInfo, chaseInfo } from '../src/engine/goals';
import { findPath, navOf } from '../src/engine/nav';
import { tunnelOpen } from '../src/engine/phase3Rules';
import { unitById } from '../src/data/registry';
import type { BattleState, UnitState, Vec2 } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';

const d = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

function basePos(ctx: BattleCtx): Vec2 {
  const b = ctx.mission.map.points.find((x) => x.kind === 'playerBase');
  return b ? b.pos : { x: 0, y: 0 };
}

function center(us: UnitState[]): Vec2 {
  if (!us.length) return { x: 0, y: 0 };
  return { x: us.reduce((a, u) => a + u.pos.x, 0) / us.length, y: us.reduce((a, u) => a + u.pos.y, 0) / us.length };
}

/** 지금 목표가 가리키는 곳 */
export function deepTarget(s: BattleState, ctx: BattleCtx, from: Vec2): Vec2 {
  const obj = ctx.mission.objectives[s.objectiveIndex];
  if (obj?.type === 'chase') {
    const c = chaseInfo(s, ctx, obj);
    if (c.unit) return c.unit.pos;
    if (c.exit) return c.exit;
  }
  if (obj?.type === 'bossRush') {
    const b = bossRushInfo(s, obj).boss;
    if (b) return b.pos;
  }
  if (obj?.type === 'intercept') {
    const left = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && u.waveId && obj.waveIds.includes(u.waveId));
    if (left.length) return left.reduce((a, b) => (d(a.pos, from) <= d(b.pos, from) ? a : b)).pos;
  }
  const id = obj && 'pointId' in obj ? obj.pointId : null;
  const p = id ? ctx.pointDefs.get(id) : null;
  if (p) return p.pos;
  const b = basePos(ctx);
  return { x: b.x + 160, y: b.y };
}

/** 걸어서 가는 길이 (길이 없으면 곧은 거리 × 3) */
function walk(ctx: BattleCtx, a: Vec2, b: Vec2): number {
  const n = navOf(ctx.mission);
  if (!n) return d(a, b);
  const path = findPath(n, a, b);
  if (!path) return d(a, b) * 3;
  let len = 0, prev = a;
  for (const q of path) { len += d(prev, q); prev = q; }
  return len;
}

/** 이 자리에서 goal 로 갈 때 들어갈 땅속 길 입구 (걷는 편이 낫으면 null) */
function tunnelHop(s: BattleState, ctx: BattleCtx, from: Vec2, goal: Vec2): Vec2 | null {
  const list = (ctx.mission.tunnels ?? []).filter((t) => (t.side ?? 'player') !== 'enemy' && tunnelOpen(s, t));
  if (!list.length) return null;
  const direct = walk(ctx, from, goal);
  let best: Vec2 | null = null, bestLen = direct - 250;
  for (const t of list) {
    for (const [here, there] of [[t.a, t.b], [t.b, t.a]] as const) {
      const via = walk(ctx, from, here) + walk(ctx, there, goal) + (t.travel ?? 3) * 60;
      if (via < bestLen) { bestLen = via; best = here; }
    }
  }
  return best;
}

/** 병력을 goal 로 보낸다. 땅속 길이 낫는 무리(200칸 단위로 묶음)는 입구로 */
function sendAll(s: BattleState, ctx: BattleCtx, uids: number[], goal: Vec2): void {
  const groups = new Map<string, UnitState[]>();
  for (const id of uids) {
    const u = s.units.find((x) => x.uid === id);
    if (!u) continue;
    const k = `${Math.round(u.pos.x / 200)}:${Math.round(u.pos.y / 200)}`;
    groups.set(k, [...(groups.get(k) ?? []), u]);
  }
  for (const g of groups.values()) {
    const hop = tunnelHop(s, ctx, center(g), goal);
    if (hop) {
      for (const u of g) { if (u.siegeState === 'mobile') { u.order = { type: 'move', pos: { ...hop } }; u.targetUid = null; } }
    } else commandMove(s, g.map((u) => u.uid), goal, true);
  }
}

const enemyNear = (s: BattleState, u: { pos: Vec2 }, r: number) =>
  s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 < r * r);

function movingGoal(s: BattleState, ctx: BattleCtx): boolean {
  const t = ctx.mission.objectives[s.objectiveIndex]?.type;
  return t === 'chase' || t === 'bossRush';
}

/** seconds 동안 진행. 10초마다(움직이는 표적은 2초마다) 목표로, 기지가 맞으면 돌아가 지킨다 (tests/bot.ts 와 같은 규칙) */
export function runDeepBot(s: BattleState, ctx: BattleCtx, seconds: number, onSecond?: (s: BattleState) => void): void {
  const steps = Math.round(seconds * 30);
  let defending = false;
  const base = ctx.mission.map.points.find((x) => x.kind === 'playerBase')!;
  const mine = () => s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !u.tunnelTo && !(u.siegeState !== 'mobile' && enemyNear(s, u, 340)));
  for (let i = 0; i < steps && s.outcome === 'running'; i++) {
    if (i % 90 === 45) {
      const r = base.radius + 420;
      const n = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && d(e.pos, base.pos) < r).length;
      const want = defending ? n > 2 : n >= 4;
      if (want !== defending) {
        defending = want;
        const us = mine();
        if (defending) sendAll(s, ctx, us.map((u) => u.uid), base.pos);
        else sendAll(s, ctx, us.map((u) => u.uid), deepTarget(s, ctx, center(us)));
      }
    }
    if ((i % 300 === 0 || (i % 60 === 0 && movingGoal(s, ctx))) && !defending) {
      const us = mine();
      sendAll(s, ctx, us.map((u) => u.uid), deepTarget(s, ctx, center(us)));
    }
    // (5.12) 지키는 중에도 10초마다, 땅속 길을 건너 멈춰 선 병력(입구로 보내면 건너가서 멈춘다)을 다시 기지로 부른다
    // (전에는 지키기로 바뀔 때 한 번만 불러, 굴을 건넌 병력이 반대쪽 입구에 선 채 기지가 무너지기도 했다)
    if (i % 300 === 150 && defending) {
      const idle = mine().filter((u) => u.order.type === 'idle' && d(u.pos, base.pos) > base.radius + 300);
      if (idle.length) sendAll(s, ctx, idle.map((u) => u.uid), base.pos);
    }
    if (i % 30 === 15) {
      const m = mechanicOf(s);
      if (m?.type === 'siegeMode') {
        const all = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
        const ready = all.filter((u) => u.siegeState === 'mobile' && unitById.get(u.defId)?.siege && enemyNear(s, u, u.stats.attackRange + 60));
        if (ready.length) toggleSiege(s, ready.map((u) => u.uid));
        autoUnsiege(s, all, 'player');
      } else if (m) planMechanic(s, ctx, 'player');
    }
    if (i % 30 === 25) aiHeroRecall(s, ctx, 'player');
    if (onSecond && i % 30 === 0) onSecond(s);
    step(s, ctx);
  }
}
