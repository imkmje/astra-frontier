/**
 * 5.23 실라 (공생 · 신경 직조자).
 * - 신경 실: nerveLink 스탯이 있는 병력은 곁(NERVE_REACH + nerveReach)의 같은 쪽 병력과 실로 이어진다.
 *   실 한 가닥마다 받는 피해가 nerveLink 만큼 준다 (LINK_MAX 가닥까지). NERVE_EVERY 초마다 칸 나누기(격자)로 다시 잇는다.
 *   두 병력 가운데 더 멀리 닿는 쪽의 거리로 잇는다 (거대 직조충 곁은 260).
 * - 고유 장치 「번개 그물」: 조준 없이 누른다. duration 초 동안 모든 실이 번개가 되어, 실 위(폭 width)의 적이 초당 dps 피해를 받는다.
 * - 궁극기 「전 군체 동기화」: duration 초 동안 거리와 상관없이 모두 이어지고(실 감소 최대),
 *   저마다 가장 가까운 SYNC_NEAR 기와 실로 이어진 번개 그물이 mul 배 피해로 켜진다.
 * 실은 화면에 그리고 번개가 지나는 선이므로, 병력마다 가장 가까운 DRAW_NEAR 가닥만 남긴다 (가닥 수가 병력 수에 비례해 묶인다).
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit } from './combat';
import { addShake, emit, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import type { BattleState, CommanderMechanic, MechanicOwner, NerveNet, UnitState } from './types';
import { guardMul, pulseDps } from './sillaDoc';

export type NetMech = Extract<CommanderMechanic, { type: 'lightningNet' }>;

/** 실이 닿는 기본 거리 · 받는 피해를 줄이는 가닥 수 상한 · 다시 잇는 간격(초) */
export const NERVE_REACH = 160;
export const LINK_MAX = 4;
export const NERVE_EVERY = 0.25;
/** 병력마다 남기는 실(그림·번개) 가닥 수 · 동기화 때 병력마다 잇는 가장 가까운 수 */
export const DRAW_NEAR = 3;
export const SYNC_NEAR = 2;
/** 번개가 무시하는 장갑 */
export const NET_PIERCE = 4;
/** 진주빛 실 · 옅은 금빛 번개 테 */
export const PEARL = '#f4f0e6';
export const PEARL_GOLD = '#ffe2a0';

const OWNERS: MechanicOwner[] = ['player', 'allyAI'];

export function netMech(s: BattleState, who: MechanicOwner): NetMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'lightningNet' ? m : null;
}

const isStructure = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('structure');
const reachOf = (u: UnitState): number => NERVE_REACH + (u.stats.nerveReach ?? 0);

export function nerveOf(s: BattleState, who: MechanicOwner): NerveNet {
  const all = (s.nerve ??= {});
  return (all[who] ??= { edges: [] });
}

/** 지금 동기화(궁극기) 중인가 */
export const syncOn = (s: BattleState, who: MechanicOwner): boolean => (s.nerve?.[who]?.syncUntil ?? -1) > s.time;
/** 지금 번개 그물이 켜져 있는가 (장치 또는 동기화) */
export const netOn = (s: BattleState, who: MechanicOwner): boolean => {
  const n = s.nerve?.[who];
  return !!n && ((n.netUntil ?? -1) > s.time || (n.syncUntil ?? -1) > s.time);
};

/** 실이 될 수 있는 병력 (살아 있고, 시설이 아니고, 틈에 갇히지 않은 who 의 병력 가운데 nerveLink 가 있는 것) */
function nodesOf(s: BattleState, who: MechanicOwner): UnitState[] {
  const out: UnitState[] = [];
  for (const u of s.units) if (u.controller === who && u.hp > 0 && u.stats.nerveLink && !u.riftHeld && !isStructure(u)) out.push(u);
  return out;
}

/**
 * 한 쪽의 실을 다시 잇는다. 격자 칸(가장 먼 닿는 거리)으로 나눠 곁만 본다.
 * 돌려주는 값: 이어진 실 [uidA, uidB, ...] (병력마다 가장 가까운 DRAW_NEAR 가닥)
 */
export function linkNodes(nodes: UnitState[], sync: boolean): { edges: number[]; links: Map<number, number> } {
  const links = new Map<number, number>();
  const edges: number[] = [];
  if (nodes.length < 2) { for (const u of nodes) links.set(u.uid, sync ? LINK_MAX : 0); return { edges, links }; }
  const seen = new Set<number>();
  const addEdge = (a: UnitState, b: UnitState) => {
    const lo = Math.min(a.uid, b.uid), hi = Math.max(a.uid, b.uid);
    const k = lo * 1048576 + hi;
    if (seen.has(k)) return;
    seen.add(k);
    edges.push(lo, hi);
  };
  if (sync) {
    // 동기화: 거리와 상관없이 모두 이어진다. 실은 저마다 가장 가까운 SYNC_NEAR 기에게만 그린다 (전장 위에 그물이 남게)
    for (const a of nodes) {
      links.set(a.uid, LINK_MAX);
      const best: Array<{ u: UnitState; d: number }> = [];
      for (const b of nodes) {
        if (b === a) continue;
        const d = (a.pos.x - b.pos.x) ** 2 + (a.pos.y - b.pos.y) ** 2;
        if (best.length < SYNC_NEAR) { best.push({ u: b, d }); best.sort((x, y) => x.d - y.d); }
        else if (d < best[SYNC_NEAR - 1].d) { best[SYNC_NEAR - 1] = { u: b, d }; best.sort((x, y) => x.d - y.d); }
      }
      for (const b of best) addEdge(a, b.u);
    }
    return { edges, links };
  }
  let cell = NERVE_REACH;
  for (const u of nodes) cell = Math.max(cell, reachOf(u));
  const grid = new Map<number, UnitState[]>();
  const key = (cx: number, cy: number) => (cx + 4096) * 8192 + (cy + 4096);
  for (const u of nodes) {
    const k = key(Math.floor(u.pos.x / cell), Math.floor(u.pos.y / cell));
    const b = grid.get(k);
    if (b) b.push(u); else grid.set(k, [u]);
  }
  for (const a of nodes) {
    const cx = Math.floor(a.pos.x / cell), cy = Math.floor(a.pos.y / cell);
    const ra = reachOf(a);
    let n = 0;
    const near: Array<{ u: UnitState; d: number }> = [];
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const b = grid.get(key(cx + ox, cy + oy));
      if (!b) continue;
      for (const o of b) {
        if (o === a) continue;
        const r = Math.max(ra, reachOf(o));
        const d = (a.pos.x - o.pos.x) ** 2 + (a.pos.y - o.pos.y) ** 2;
        if (d > r * r) continue;
        n++;
        if (near.length < DRAW_NEAR) { near.push({ u: o, d }); near.sort((x, y) => x.d - y.d); }
        else if (d < near[DRAW_NEAR - 1].d) { near[DRAW_NEAR - 1] = { u: o, d }; near.sort((x, y) => x.d - y.d); }
      }
    }
    links.set(a.uid, Math.min(LINK_MAX, n));
    for (const o of near) addEdge(a, o.u);
  }
  return { edges, links };
}

/** 점 p 에서 선분 ab 까지 거리의 제곱 */
export function segDist2(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  let t = l > 0 ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px, y = ay + dy * t - py;
  return x * x + y * y;
}

/** 번개 한 번 (NERVE_EVERY 초 몫): 실 위의 적마다 한 번씩 피해. 돌려주는 값 = 맞은 적 수 */
export function zapNet(s: BattleState, ctx: BattleCtx, who: MechanicOwner, dmg: number, width: number): number {
  const net = nerveOf(s, who);
  const e = net.edges;
  if (!e.length || dmg <= 0) return 0;
  const byUid = new Map<number, UnitState>();
  for (const u of s.units) if (u.controller === who && u.hp > 0) byUid.set(u.uid, u);
  // 선분 좌표와 그물 전체 테두리 상자
  const seg: number[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < e.length; i += 2) {
    const a = byUid.get(e[i]), b = byUid.get(e[i + 1]);
    if (!a || !b) continue;
    seg.push(a.pos.x, a.pos.y, b.pos.x, b.pos.y);
    x0 = Math.min(x0, a.pos.x, b.pos.x); y0 = Math.min(y0, a.pos.y, b.pos.y);
    x1 = Math.max(x1, a.pos.x, b.pos.x); y1 = Math.max(y1, a.pos.y, b.pos.y);
  }
  if (!seg.length) return 0;
  const pad = width + 40;
  let hits = 0;
  for (const f of s.units) {
    if (f.side !== 'enemy' || f.hp <= 0 || f.riftHeld) continue;
    const { x, y } = f.pos;
    if (x < x0 - pad || x > x1 + pad || y < y0 - pad || y > y1 + pad) continue;
    const w = width + f.radius * 0.5, w2 = w * w;
    for (let i = 0; i < seg.length; i += 4) {
      const sx0 = seg[i], sy0 = seg[i + 1], sx1 = seg[i + 2], sy1 = seg[i + 3];
      if (x < Math.min(sx0, sx1) - w || x > Math.max(sx0, sx1) + w || y < Math.min(sy0, sy1) - w || y > Math.max(sy0, sy1) + w) continue;
      if (segDist2(x, y, sx0, sy0, sx1, sy1) > w2) continue;
      damageUnit(s, ctx, f, dmg, null, NET_PIERCE);
      if (hits < 10) emit(s, 'spark', f.pos, hits % 2 ? PEARL_GOLD : PEARL, { count: 2, speed: 90, life: 0.25, size: 2 });
      hits++;
      break;
    }
  }
  net.netHits = (net.netHits ?? 0) + hits;
  return hits;
}

/** 매 틱 (simulation.step): NERVE_EVERY 초마다 실을 다시 잇고, 번개 그물이 켜져 있으면 실 위의 적을 친다 */
export function updateNerve(s: BattleState, ctx: BattleCtx): void {
  if (s.nerveNext !== undefined && s.time < s.nerveNext) return;
  s.nerveNext = s.time + NERVE_EVERY;
  for (const who of OWNERS) {
    const nodes = nodesOf(s, who);
    const had = s.nerve?.[who];
    if (!nodes.length && !had) continue;
    const net = nerveOf(s, who);
    const sync = syncOn(s, who);
    const { edges, links } = linkNodes(nodes, sync);
    net.edges = edges;
    const gm = guardMul(s, who); // 실라 교리: 아픔 나누기·얽어매기는 덜 맞는 효과가 없다
    for (const u of nodes) {
      const n = links.get(u.uid) ?? 0;
      u.nerveLinks = n || undefined;
      u.nerveGuard = n && gm ? n * (u.stats.nerveLink ?? 0) * gm : undefined;
    }
    // 실이 끊긴 병력(실라의 병력이 아니게 됐거나 틈에 갇힘)은 감소를 잃는다
    if (had) for (const u of s.units) if (u.controller === who && u.nerveGuard && !links.has(u.uid)) { u.nerveGuard = undefined; u.nerveLinks = undefined; }
    // 번개 그물
    const live = (net.netUntil ?? -1) > s.time;
    if (live || sync) {
      const m = netMech(s, who);
      const dps = net.netDps ?? m?.dps ?? 40;
      const width = net.netWidth ?? m?.width ?? 18;
      const mul = sync ? (net.syncMul ?? 2) : 1;
      zapNet(s, ctx, who, dps * NERVE_EVERY * mul, width);
    } else if (net.edges.length) {
      // 실라 「번개 실」 교리: 실이 늘 약한 번개를 띤다
      const hum = pulseDps(s, who);
      if (hum > 0) zapNet(s, ctx, who, hum * NERVE_EVERY, netMech(s, who)?.width ?? 18);
    }
    if (net.syncUntil !== undefined && s.time >= net.syncUntil + 1) { net.syncUntil = undefined; net.syncMul = undefined; }
  }
}

/** 번개 그물을 켠다 (조준 없음) */
export function releaseNet(s: BattleState, who: MechanicOwner = 'player'): { ok: true; edges: number } | { ok: false; reason: 'charge' | 'noTarget' | 'none' } {
  const m = netMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const net = nerveOf(s, who);
  if (!net.edges.length) return { ok: false, reason: 'noTarget' };
  net.netUntil = s.time + m.duration;
  net.netDps = m.dps;
  net.netWidth = m.width;
  st.charge = 0;
  st.netFullAt = undefined;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  s.flash = Math.max(s.flash, 0.18);
  addShake(s, 0.12);
  sound(s, 'ready');
  return { ok: true, edges: net.edges.length / 2 };
}

/** 궁극기 시작: 동기화를 건다 */
export function startSync(s: BattleState, who: MechanicOwner, duration: number, mul: number): void {
  const net = nerveOf(s, who);
  net.syncUntil = s.time + duration;
  net.syncMul = mul;
  const m = netMech(s, who);
  if (m) { net.netDps ??= m.dps; net.netWidth ??= m.width; }
  s.nerveNext = s.time; // 곧바로 모두 잇는다
}

/** 지금 이어진 실 가닥 수 (그림·안내용) */
export const edgeCount = (s: BattleState, who: MechanicOwner = 'player'): number => (s.nerve?.[who]?.edges.length ?? 0) / 2;

/** 실 위(번개가 닿는 곳) 가까이 있는 적 수: 실의 양 끝 둘레(reach)의 적을 센다 (봇 판단용) */
export function foesNearNet(s: BattleState, who: MechanicOwner, reach = 60): number {
  const net = s.nerve?.[who];
  if (!net?.edges.length) return 0;
  const byUid = new Map<number, UnitState>();
  for (const u of s.units) if (u.controller === who && u.hp > 0) byUid.set(u.uid, u);
  const seg: number[] = [];
  for (let i = 0; i < net.edges.length; i += 2) {
    const a = byUid.get(net.edges[i]), b = byUid.get(net.edges[i + 1]);
    if (a && b) seg.push(a.pos.x, a.pos.y, b.pos.x, b.pos.y);
  }
  let n = 0;
  for (const f of s.units) {
    if (f.side !== 'enemy' || f.hp <= 0) continue;
    const r = reach + f.radius, r2 = r * r;
    for (let i = 0; i < seg.length; i += 4) {
      if (segDist2(f.pos.x, f.pos.y, seg[i], seg[i + 1], seg[i + 2], seg[i + 3]) <= r2) { n++; break; }
    }
  }
  return n;
}
