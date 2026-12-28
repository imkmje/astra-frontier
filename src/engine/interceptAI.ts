/**
 * 5.126 「막기」 목표에서 병력이 서 있을 자리 (AI 아군과 시험용 봇이 함께 쓴다).
 * - 길을 따라 지나가는 적: 길목(그 길에서 내 기지와 가장 가까운 점)을 막는다. 길목을 지나친 적이 있으면 그 적을 쫓는다.
 * - 제자리에 서 있는 표적(뿌리 마디)과 맡은 자리에 머무는 보스(아귀, 교두보): 가장 가까운 것부터 찾아간다.
 * - 기지로 오는 적: null (하던 대로 기지 앞에서 맞는다)
 */
import { evacWeight } from './goals';
import { unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import type { BattleState, UnitState, Vec2 } from './types';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export interface InterceptSpot { pos: Vec2; kind: 'choke' | 'runner' | 'still' }

/** 길에서 막을 자리: 양 끝을 뺀 점 가운데 내 기지와 가장 가까운 것 */
export function chokeOf(ctx: BattleCtx, points: string[]): { pos: Vec2; index: number } | null {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  let best: { pos: Vec2; index: number } | null = null;
  for (let i = 1; i < points.length - 1; i++) {
    const p = ctx.pointDefs.get(points[i]);
    if (p && (!best || (base && d2(p.pos, base.pos) < d2(best.pos, base.pos)))) best = { pos: p.pos, index: i };
  }
  return best;
}

export function interceptSpot(s: BattleState, ctx: BattleCtx, from: Vec2): InterceptSpot | null {
  const ob = ctx.mission.objectives[s.objectiveIndex];
  if (ob?.type !== 'intercept') return null;
  const live = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && !!u.waveId && ob.waveIds.includes(u.waveId));
  // 길목을 지나친 적: 가장 멀리 간 것
  let runner: UnitState | null = null, far = -1, choke: Vec2 | null = null;
  for (const u of live) {
    if (u.order.type !== 'followPath') continue;
    const o = u.order, path = ctx.mission.map.paths.find((p) => p.id === o.pathId);
    const c = path && chokeOf(ctx, path.points);
    if (!path || !c) continue;
    choke ??= c.pos;
    if (o.index > c.index && o.index > far) { runner = u; far = o.index; }
  }
  if (runner) return { pos: runner.pos, kind: 'runner' };
  if (choke) return { pos: choke, kind: 'choke' };
  // 제자리 표적
  const still = live.filter((u) => u.stats.moveSpeed <= 0 || unitById.get(u.defId)?.stays || (u.order.type === 'advance' && u.order.stay)).sort((a, b) => d2(a.pos, from) - d2(b.pos, from))[0];
  if (still) return { pos: still.pos, kind: 'still' };
  // 다음 무리가 오기 전: 그 길목에서 기다린다
  const next = ctx.mission.waves.find((w) => ob.waveIds.includes(w.id) && !!w.pathId && s.waveClearedAt[w.id] === undefined);
  const path = next && ctx.mission.map.paths.find((p) => p.id === next.pathId);
  const c = path && chokeOf(ctx, path.points);
  return c ? { pos: c.pos, kind: 'choke' } : null;
}

/** 보스 앞 이만큼 떨어진 곳에서 모인다 (보스 사거리 밖) */
const MUSTER_BACK = 760;
/** 5.179 붙박이 적 가운데 체력이 이만하면 보스로 본다 (작은 뿌리 마디는 바로 친다) */
const BOSS_HP = 6000;
/** 이만한 힘이 모이면 들어간다 */
const STRIKE_POWER = 34;
/**
 * 5.178 한자리에 머무는 보스를 칠 때 병력이 갈 자리: 두세 기씩 흘려보내지 않고, 보스 앞에서 모였다가 한꺼번에 들어간다.
 * 이미 넉넉히 싸우고 있으면 나머지도 바로 붙고, 거의 다 쓰러졌으면 물러나 다시 모인다. 보스가 아닌 작은 표적은 그대로 찾아간다.
 */
export function stillSpot(s: BattleState, ctx: BattleCtx, at: Vec2, mine: UnitState[]): Vec2 {
  const boss = s.units.find((u) => u.side === 'enemy' && u.hp > 0 && (unitById.get(u.defId)?.stays || (u.stats.moveSpeed <= 0 && u.stats.maxHp >= BOSS_HP)) && d2(u.pos, at) < 1);
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
  if (!boss || !base) return at;
  const len = Math.sqrt(d2(boss.pos, base)) || 1, k = Math.min(1, MUSTER_BACK / len);
  const rally = { x: boss.pos.x + (base.x - boss.pos.x) * k, y: boss.pos.y + (base.y - boss.pos.y) * k };
  // 싼 병력은 1, 큰 병력은 2~4, 직접 나선 사령관은 6 으로 친 힘
  const heroes = Object.values(s.heroes ?? {}).map((h) => h?.uid);
  const power = (us: UnitState[]) => us.reduce((n, u) => n + (heroes.includes(u.uid) ? 6 : evacWeight(u)), 0);
  const near = mine.filter((u) => d2(u.pos, boss.pos) < 640 ** 2);
  if (power(near) >= STRIKE_POWER * 0.45) return at;
  const here = mine.filter((u) => d2(u.pos, rally) < 330 ** 2 || near.includes(u));
  return power(here) >= STRIKE_POWER || here.length >= 30 ? at : rally;
}

/** 철수 지점 앞 이만큼 떨어진 곳에서 모인다 */
const LZ_BACK = 620;
/**
 * 5.180 철수할 때 병력이 갈 자리: 철수 지점에 적이 몰려 있으면 두세 기씩 들어가지 않고 그 앞에서 모였다가 한꺼번에 밀고 들어간다.
 * 남은 시간이 50초 아래면 기다리지 않는다.
 */
export function escapeSpot(s: BattleState, ctx: BattleCtx, zone: Vec2, left: number, mine: UnitState[]): Vec2 {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
  if (!base || left < 50) return zone;
  const sum = (us: UnitState[]) => us.reduce((n, u) => n + evacWeight(u), 0);
  const foes = sum(s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && d2(u.pos, zone) < 480 ** 2));
  if (foes < 6) return zone;
  const len = Math.sqrt(d2(zone, base)) || 1, k = Math.min(1, LZ_BACK / len);
  const rally = { x: zone.x + (base.x - zone.x) * k, y: zone.y + (base.y - zone.y) * k };
  const near = mine.filter((u) => d2(u.pos, zone) < 480 ** 2);
  if (sum(near) >= foes * 0.4) return zone;
  return sum(mine.filter((u) => d2(u.pos, rally) < 330 ** 2 || near.includes(u))) >= Math.min(foes, sum(mine) * 0.7) ? zone : rally;
}
