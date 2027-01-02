/**
 * AI 아군 사령관 (협동전, 0.10.0).
 *
 * - 자기 몫의 자재·에테르를 따로 받는다 (기지 보급·잔해·공세 격퇴 보급의 60%, 에테르 초당 0.8). 플레이어 자원과 섞이지 않는다.
 * - 해금된 병종을 돌아가며 한 기씩 생산해 기지 옆에 내보낸다. 동시에 최대 MAX_ARMY 기.
 * - 3초마다 판단해 부대를 움직인다:
 *     방어(defend) : 기지 앞에서 버팀
 *     합류(join)   : 플레이어 부대 한가운데로 따라감
 *     자율(auto)   : 기지 근처에 적이 오면 막으러 가고, 내 지점(중계탑 등)에 적이 몰리거나 적이 그쪽으로
 *                    방향을 틀었다는 무전이 나오면 그리로 간다(4.18). 아니면 6기 이상 모였을 때 지금 목표 지점으로 진격
 *                    5.168: 5기 이상이면 둘을 떼어 빈 에테르 거점·광맥을 차지한다 (수입은 플레이어 몫)
 * - 스킬은 자동 스킬과 같은 판단(planSkill)으로 1초마다 하나씩 쓴다. 자원 지급 스킬은 쓰지 않는다.
 * - 3.9: 사령관 고유 장치도 1초마다 판단해 쓴다(mechanicAI.planMechanic). 장치 상태는 ally.mechanic 에 따로 둔다.
 */
import { haulPlan, isLootTrain } from './haulAI';
import { holdKeepers, raceSpot } from './race';
import { pushSpot } from './push';
import { torchNow } from './torch';
import { escapeSpot, interceptSpot, stillSpot } from './interceptAI';
import { aiHeroRecall, heroAim, heroLeap, heroUnit } from './hero';
import { darkMirrors, looseHolds } from './fieldWorks';
import { bossRushInfo, chaseInfo, escapeLeft } from './goals';
import { skillById, unitById } from '../data/roster';
import { scaleEffect } from './areaScale';
import { planSkill } from './autoplay';
import type { BattleCtx } from './combat';
import { startEffect } from './effects';
import { emit } from './fx';
import { deferIfSieged, tryDropProduced } from './mechanics';
import { autoSiege, planMechanic } from './mechanicAI';
import { skillTweakOf } from './perks';
import { roleFormation } from './simulation';
import { spawnUnit } from './spawn';
import { roundOnCast } from './tempo';
import { hearSkill } from './mimic';
import { resolveGlobal } from './stats';
import { josa } from './josa';
import { radioOnce } from './radio';
import type { AllyMode, AllyState, BattleState, CommanderDef, MapPointDef, MissionDef, UnitOrder, UnitState, Vec2 } from './types';

const MAX_ARMY = 22;
const INCOME_SHARE = 0.6;
const ETHER_PER_SEC = 0.8;
/** 5.1.3 차례인 병력이 에테르 때문에 이만큼 막히면, 지금 뽑을 수 있는 병력을 먼저 하나 뽑는다 */
export const ETHER_WAIT_SKIP = 10;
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
  if (a.skillTimer <= 0) { a.skillTimer = 1; castOne(s, ctx, a); planMechanic(s, ctx, 'allyAI'); aiHeroRecall(s, ctx, 'allyAI'); }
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
  if (a.alloy >= cost.alloy && a.ether >= cost.ether) {
    a.etherWait = 0;
    startBuild(s, a, id);
    a.produceNext++;
    return;
  }
  // 자재는 있는데 에테르만 모자라 오래 막히면, 지금 뽑을 수 있는 다른 병력을 먼저 하나 (차례는 그대로)
  if (a.alloy < cost.alloy) { a.etherWait = 0; return; }
  a.etherWait = (a.etherWait ?? 0) + dt;
  if (a.etherWait < ETHER_WAIT_SKIP) return;
  const alt = a.buildable.find((b) => {
    const d = unitById.get(b);
    return !!d && b !== id && a.alloy >= d.cost.alloy && a.ether >= d.cost.ether;
  });
  if (!alt) return;
  a.etherWait = 0;
  startBuild(s, a, alt);
}

function startBuild(s: BattleState, a: AllyState, id: string): void {
  const def = unitById.get(id)!;
  a.alloy -= def.cost.alloy;
  a.ether -= def.cost.ether;
  a.producing = { unitId: id, left: def.buildTime * resolveGlobal('buildTime', 1, s.modifiers.allyAI) };
}

function moveAll(s: BattleState, units: UnitState[], pos: Vec2): void {
  if (!units.length) return;
  for (const [u, slot] of roleFormation(units, pos, s.area)) {
    const order: UnitOrder = { type: 'attackMove', pos: slot };
    if (u.siegeState !== 'mobile') {
      // 공성 중인 포대는 목표가 멀 때만 접고 이동
      if (d2(u.pos, slot) > 260 ** 2) deferIfSieged(s, u, order);
      continue;
    }
    if (u.dodge) { u.dodge.back = order; continue; } // 5.132 포격을 다 피한 뒤에 간다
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
  let mine = allyUnits(s);
  if (!mine.length) return;
  autoSiege(s, mine, 'allyAI');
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
    // 5.128 보급품 챙기기: 기지 앞 선로를 지나는 화물 열차는 위협으로 치지 않는다
    const haul = ctx.mission.objectives[s.objectiveIndex]?.type === 'haul';
    const threats = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && d2(u.pos, base.pos) <= DEFEND_RADIUS ** 2 && !(haul && isLootTrain(ctx, u)));
    if (threats.length >= 2) {
      const t = threats.reduce((b, u) => (d2(u.pos, base.pos) < d2(b.pos, base.pos) ? u : b), threats[0]);
      moveAll(s, mine, t.pos);
      return;
    }
  }
  // 5.168 남는 병력 둘은 빈 에테르 거점·광맥을 차지하러 간다
  // (내 지점이 위험하면 떼어 보내지 않고 모두 막으러 간다)
  const hot = threatenedPoint(s, ctx), warned = warnedPoint(s, ctx);
  if (!hot && !warned) mine = sendParty(s, ctx, a, mine);
  // 철수·추격·보스 연전: 목표가 움직이므로 지점 방어보다 먼저 챙긴다
  if (goalOrders(s, ctx, mine)) return;
  // 4.18: 기지 밖의 내 지점(중계탑·광맥 등)에 적이 몰리면 그쪽을 막는다
  // (4.21.1) 한두 기씩 흘려 보내면 차례로 쓰러지므로, 3기 이상 모였을 때만 간다
  if (hot && mine.length >= HOT_MIN_SQUAD) { moveAll(s, mine, hot); return; }
  // 4.18: 적이 '수비가 얇은 곳'으로 방향을 틀었다는 무전이 나왔으면 미리 가서 기다린다
  if (warned && mine.length >= 4) { moveAll(s, mine, warned); return; }
  const obj = ctx.mission.objectives[s.objectiveIndex];
  const pointId = obj && 'pointId' in obj ? obj.pointId : null;
  const p = pointId ? ctx.mission.map.points.find((x) => x.id === pointId) : null;
  if (p && obj?.type !== 'protect' && mine.length >= 6) { moveAll(s, mine, p.pos); return; }
  // 무한 모드·버티기: 플레이어 부대가 나가 있으면 함께, 아니면 기지 앞
  const players = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  if (players.length && base && d2(centroid(players), base.pos) > 500 ** 2 && mine.length >= 6) { moveAll(s, mine, centroid(players)); return; }
  moveAll(s, mine, front);
}

/** 거점을 차지하러 가는 병력 수와, 그러려면 있어야 하는 전체 병력 */
export const PARTY_SIZE = 2, PARTY_MIN_ARMY = 5;
/** 이만큼 지나도 차지하지 못하면 그 거점은 한동안 미뤄 둔다 */
const PARTY_GIVE_UP = 75, PARTY_RETRY = 120;
/** 병력을 떼어 놓기 어려운 목표 */
const NO_PARTY = new Set(['escape', 'chase', 'haul', 'race', 'push', 'torch']);

/** 지금 차지할 만한 자원 거점: 아무도 지키지 않는 곳 가운데 기지에서 가까운 순서 (플레이어에게 에테르 거점이 없으면 에테르부터) */
export function openNode(s: BattleState, ctx: BattleCtx): MapPointDef | null {
  const base = basePoint(ctx), later = s.ally?.partySkip ?? {};
  if (!base) return null;
  const pts = ctx.mission.map.points;
  const dry = !pts.some((p) => p.kind === 'etherNode' && s.points[p.id]?.owner === 'player');
  const rank = (p: MapPointDef) => Math.sqrt(d2(p.pos, base.pos)) + (dry && p.kind === 'etherNode' ? -600 : 0);
  let best: MapPointDef | null = null;
  for (const p of pts) {
    if ((p.kind !== 'etherNode' && p.kind !== 'alloyNode') || s.points[p.id]?.owner === 'player' || (later[p.id] ?? 0) > s.time) continue;
    if (best && rank(best) <= rank(p)) continue;
    const near2 = (p.radius + POINT_THREAT_PAD) ** 2;
    if (s.units.some((u) => u.hp > 0 && (u.side === 'enemy' ? d2(u.pos, p.pos) <= near2 : u.controller === 'player' && d2(u.pos, p.pos) <= (p.radius + 60) ** 2))) continue;
    if (pts.some((q) => q !== p && s.points[q.id]?.owner === 'enemy' && (q.kind === 'core' || q.kind === 'relay') && d2(q.pos, p.pos) <= 450 ** 2)) continue;
    best = p;
  }
  return best;
}

/** 거점으로 갈 병력을 떼어 보내고, 남은 병력을 돌려준다 */
function sendParty(s: BattleState, ctx: BattleCtx, a: AllyState, mine: UnitState[]): UnitState[] {
  const ob = ctx.mission.objectives[s.objectiveIndex];
  const at = mine.length >= PARTY_MIN_ARMY && !(ob && NO_PARTY.has(ob.type)) ? openNode(s, ctx) : null;
  if (!at) { a.party = undefined; return mine; }
  if (a.party?.id !== at.id) a.party = { id: at.id, since: s.time };
  else if (s.time - a.party.since > PARTY_GIVE_UP) {
    (a.partySkip ??= {})[at.id] = s.time + PARTY_RETRY;
    a.party = undefined;
    return mine;
  }
  const hero = heroUnit(s, 'allyAI');
  const party = mine.filter((u) => u.siegeState === 'mobile' && u !== hero && u.stats.moveSpeed > 0)
    .sort((x, y) => d2(x.pos, at.pos) - d2(y.pos, at.pos)).slice(0, PARTY_SIZE);
  if (!party.length) return mine;
  moveAll(s, party, at.pos);
  radioOnce(s, 'allyParty', '관제', `아군 부대가 ${josa(`「${at.label ?? '자원 거점'}」`, '을/를')} 차지하러 갑니다. 들어오는 자원은 우리 몫입니다.`);
  return mine.filter((u) => !party.includes(u));
}

/**
 * 움직이는 목표에 맞춘 명령. 명령을 내렸으면 true.
 * - 철수: 철수 지점으로 가서 지점을 지킨다 (AI 아군은 빠져나가지 않고 내 병력이 빠질 때까지 엄호)
 * - 추격: 도주 표적을 집중 공격 (아직 안 나왔으면 출구 쪽에서 기다린다)
 * - 보스 연전: 보스가 나와 있으면 보스에게
 * - 막기: 길목이나 제자리 표적으로 (interceptAI.ts)
 * - 보급품 챙기기: 일부는 상자를 줍고 나머지는 열차를 친다 (haulAI.ts)
 */
function goalOrders(s: BattleState, ctx: BattleCtx, all: UnitState[]): boolean {
  const ob = ctx.mission.objectives[s.objectiveIndex];
  if (!ob) return false;
  // 5.180 붙든 자리마다 몇 기는 남기고 움직인다
  const keep = holdKeepers(s, ctx, all), mine = keep.size ? all.filter((u) => !keep.has(u.uid)) : all;
  // 5.47 문의 힘이 빠지는 중이면 가장 가까운 빼앗긴 자리부터 되찾는다
  if (s.fw?.hold !== undefined && ((s.fw.held ?? 0) < (s.fw.need ?? 0) || ob.type === 'holdOut') && mine.length) {
    const c = centroid(mine), at = looseHolds(s, ctx.mission).sort((a, b) => d2(a.pos, c) - d2(b.pos, c))[0];
    if (at) { moveAll(s, mine, at.pos); return true; }
  }
  // 5.48 꺼진 거울탑이 있으면 가까운 것부터
  if (ob.type === 'giveBack' && mine.length) { const c = centroid(mine), at = darkMirrors(s, ctx.mission).sort((a, b) => d2(a.pos, c) - d2(b.pos, c))[0]; if (at) { moveAll(s, mine, at.pos); return true; } }
  if (ob.type === 'escape') { moveAll(s, mine, escapeSpot(s, ctx, ob.zone.pos, escapeLeft(s, ob), mine)); return true; }
  if (ob.type === 'chase') {
    const c = chaseInfo(s, ctx, ob);
    if (!c.unit) { if (c.wait && c.spawnIn > 0) { moveAll(s, mine, c.wait); return true; } return false; }
    for (const u of mine) {
      if (u.siegeState !== 'mobile') continue;
      u.order = { type: 'attack', targetUid: c.unit.uid };
    }
    return true;
  }
  // 5.126 막기: 지나가는 적은 길목에서, 제자리 표적은 찾아가서 (기지로 오는 적은 기지 앞에서)
  if (ob.type === 'intercept') {
    const at = interceptSpot(s, ctx, centroid(mine));
    if (at && (at.kind !== 'still' || mine.length >= 6)) { moveAll(s, mine, at.kind === 'still' ? stillSpot(s, ctx, at.pos, mine) : at.pos); return true; }
  }
  // 5.137 깃발 싸움: 가까운 깃발부터
  if (ob.type === 'race' && mine.length) { const at = raceSpot(s, ctx, centroid(mine)); if (at) { moveAll(s, mine, at.pos); return true; } }
  // 5.147 수레 밀기: 수레 곁으로
  if (ob.type === 'push' && mine.length) { const at = pushSpot(s, ctx); if (at) { moveAll(s, mine, at); return true; } }
  // 5.176 봉화 이어달리기: 지금 차례인 봉화로
  if (ob.type === 'torch' && mine.length) { const at = torchNow(s, ctx); if (at) { moveAll(s, mine, at.pos); return true; } }
  if (ob.type === 'haul') {
    const plan = haulPlan(s, ctx, mine);
    if (!plan) return false;
    const picking = new Set(plan.pickers.map((p) => p.unit.uid));
    for (const p of plan.pickers) moveAll(s, [p.unit], p.pos);
    if (plan.spot) moveAll(s, mine.filter((u) => !picking.has(u.uid)), plan.spot);
    return !!plan.spot;
  }
  if (ob.type === 'bossRush') {
    const b = bossRushInfo(s, ob);
    if (b.boss && mine.length >= 3) { moveAll(s, mine, stillSpot(s, ctx, b.boss.pos, mine)); return true; }
  }
  return false;
}

/** 적이 THREAT_MIN 기 이상 몰렸고, 내(플레이어) 병력이 그보다 적은 내 지점 (기지·출현 지점 제외). 가장 많이 몰린 곳 */
export const POINT_THREAT_PAD = 300;
/** 지점 방어에 나서는 최소 병력 */
export const HOT_MIN_SQUAD = 3;
const THREAT_MIN = 3;
export function threatenedPoint(s: BattleState, ctx: BattleCtx): Vec2 | null {
  let best: Vec2 | null = null, bestN = 0;
  for (const p of ctx.mission.map.points) {
    if (p.kind === 'playerBase' || p.kind === 'spawn' || s.points[p.id]?.owner !== 'player') continue;
    const r2 = (p.radius + POINT_THREAT_PAD) ** 2;
    let foes = 0, guards = 0;
    for (const u of s.units) {
      if (u.hp <= 0 || d2(u.pos, p.pos) > r2) continue;
      if (u.side === 'enemy') foes++;
      else if (u.controller === 'player') guards++;
    }
    if (foes >= THREAT_MIN && foes > guards && foes > bestN) { best = p.pos; bestN = foes; }
  }
  return best;
}

/** '약한 쪽 노리기' 수법으로 방향을 튼 웨이브가 아직 살아 있으면 그 목표 지점 (기지면 기존 판단에 맡긴다) */
export function warnedPoint(s: BattleState, ctx: BattleCtx): Vec2 | null {
  for (const [waveId, plan] of Object.entries(s.wavePlans ?? {})) {
    if (plan.tactic !== 'weakest') continue;
    const p = ctx.pointDefs.get(plan.pointId);
    if (!p || p.kind === 'playerBase' || s.points[p.id]?.owner !== 'player') continue;
    if (s.units.some((u) => u.waveId === waveId && u.hp > 0)) return p.pos;
  }
  return null;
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
    const plan = planSkill(sk, mine, foes, [base, ...mine.map((u) => u.pos)], s, 'allyAI');
    if (!plan) continue;
    a.ether -= cost;
    slot.cooldownLeft = sk.cooldown * (slot.cooldownMul ?? 1) * resolveGlobal('skillCooldown', 1, s.modifiers.allyAI);
    slot.cooldownTotal = slot.cooldownLeft;
    const at = sk.targeting.type === 'global' ? base : plan.pos;
    if (sk.heroLeap) heroLeap(s, ctx, at, 'allyAI');
    const src = sk.fromHero ? heroAim(s, 'allyAI', at, plan.dir) : null;
    const caster = heroUnit(s, 'allyAI');
    if (caster) caster.cast = { id: sk.id, at: s.time };
    for (const e of sk.effects) {
      const fx = startEffect(s, scaleEffect(e, s.areaMul?.allyAI ?? 1), 'player', src?.pos ?? at, src?.dir ?? plan.dir, slot.effectScale ?? 1, sk.id, src?.uid);
      // 5.5 장치 충전·대이동처럼 '누구의' 것인지 알아야 하는 효과용
      if (e.kind === 'mechCharge' || e.kind === 'hatch' || e.kind === 'relief' || e.kind === 'shallows' || e.kind === 'brimming' || e.kind === 'rubbing' || e.kind === 'tunnelRecall' || e.kind === 'settle' || e.kind === 'round' || e.kind === 'forgeShare' || e.kind === 'layerSwap' || e.kind === 'cardSlip' || e.kind === 'wager' || e.kind === 'skyFall' || e.kind === 'starShower' || e.kind === 'starMove' || e.kind === 'ventStoke' || e.kind === 'warmSteam' || e.kind === 'chop' || e.kind === 'axeRoar' || e.kind === 'whirl' || e.kind === 'maskReady' || e.kind === 'smokeRoll' || e.kind === 'podDrop' || e.kind === 'tailwind' || e.kind === 'sneeze' || e.kind === 'icicleFall' || e.kind === 'boltCall' || e.kind === 'javelin' || e.kind === 'boltStep' || e.kind === 'boulder' || e.kind === 'comeHere' || e.kind === 'gatherUp' || e.kind === 'goodNews' || e.kind === 'boltWard' || e.kind === 'rodBurst' || e.kind === 'harpoonRain' || e.kind === 'sailUp' || e.kind === 'twister' || e.kind === 'whiteNight' || e.kind === 'hotKettle' || e.kind === 'staffFall' || e.kind === 'spring' || e.kind === 'leadLight' || e.kind === 'drillOrder' || e.kind === 'volleyFire' || e.kind === 'fieldKit' || e.kind === 'gravPress' || e.kind === 'gravPull' || e.kind === 'gravLight' || e.kind === 'noonFlare' || e.kind === 'windDial' || e.kind === 'awning' || e.kind === 'whisper' || e.kind === 'tearDreams' || e.kind === 'sweetRest' || e.kind === 'overlap' || e.kind === 'refuge' || e.kind === 'snowSplit' || e.kind === 'snowBurst' || e.kind === 'snowLaunch' || e.kind === 'huskBurst' || e.kind === 'huskWall' || e.kind === 'shedArea' || e.kind === 'mirrorFlare' || e.kind === 'mirrorPolish' || e.kind === 'mirrorPlace' || e.kind === 'ruFertilize' || e.kind === 'ruTransplant' || e.kind === 'ruSeed') fx.owner = 'allyAI';
    }
    // 5.32 돌림노래 (토니카): 준비되어 있으면 두 마디 뒤 한 번 더
    roundOnCast(s, 'allyAI', sk, sk.effects.map((e) => scaleEffect(e, s.areaMul?.allyAI ?? 1)), src?.pos ?? at, src?.dir ?? plan.dir, slot.effectScale ?? 1);
    hearSkill(s, 'allyAI', sk, sk.effects.map((e) => scaleEffect(e, s.areaMul?.allyAI ?? 1)), src?.pos ?? at, slot.effectScale ?? 1); // 6.2 아나포라가 듣는다
    emit(s, 'ring', at, '#9ad8ff', { life: 0.5, size: 60 });
    return;
  }
}

