/**
 * 움직이는 목표 3종: 철수 · 추격 · 보스 연전.
 *
 * - 철수(escape): 내 병력이 철수 지점 안에 dwell 초 머물면 빛기둥과 함께 전장을 떠나고 수가 세어진다.
 *   need 기를 빼내면(영웅 조건이 있으면 영웅까지) 달성. 목표가 시작되고 timeLimit 초가 지나면 패배.
 * - 추격(chase): 목표가 시작되고 delay 초 뒤 도주 표적이 경로 처음에 나타나 출구(경로 끝)로 달아난다.
 *   부수면 달성, 출구에 닿으면 패배. 출구까지 warnSeconds 초 남으면 한 번 경고한다.
 * - 보스 연전(bossRush): 보스가 하나씩 차례로 나온다. 앞 보스가 쓰러지고 쉬는 시간이 지나야 다음 보스.
 *
 * 상태는 지금 목표의 id(obId)와 함께 저장한다. 목표가 바뀌면 새로 시작한다.
 * 판정은 매 틱 updateGoals → objectives.objectiveDone(goalDone) 순서로 한다.
 */
import { evacShipSpot } from './evacShip';
import { unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import { emit, sound } from './fx';
import { josa } from './josa';
import { radio, radioOnce } from './radio';
import { spawnUnit } from './spawn';
import type { BattleState, BossStageDef, GoalSquadDef, Id, ObjectiveDef, UnitState, Vec2 } from './types';

type EscapeDef = Extract<ObjectiveDef, { type: 'escape' }>;
type ChaseDef = Extract<ObjectiveDef, { type: 'chase' }>;
type BossRushDef = Extract<ObjectiveDef, { type: 'bossRush' }>;

/** 철수 지점에 머물러야 하는 기본 시간(초) */
export const ESCAPE_DWELL = 1;
/** 5.175 마감이 됐는데 절반 넘게 태웠으면 수송선이 한 번 더 기다리는 시간(초) */
export const ESCAPE_WAIT = 45;
/** 빛기둥 연출이 남는 시간(초) */
export const EVAC_FX_LIFE = 1.2;
/** 추격: 출구까지 이 초 안쪽이면 경고 (기본값) */
export const CHASE_WARN = 15;
/** 보스 연전: 두 번째 보스부터 기본 쉬는 시간(초) */
export const BOSS_INTERMISSION = 8;
/** 보스가 나오기 몇 초 전에 경보음을 울릴지 */
const BOSS_ALARM = 5;
/** 보스가 되채우는 중인지 재는 간격(초)과, 그사이 이만큼(최대 체력의 비율) 넘게 올라야 「회복 중」 */
export const MEND_WATCH = 5;
const MEND_RISE = 0.005;

/** 한 틱 길이 (simulation.STEP 과 같다. 서로 불러오지 않으려고 여기 따로 둔다) */
const TICK = 1 / 30;

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** 지금 목표 */
const current = (s: BattleState, ctx: BattleCtx): ObjectiveDef | undefined => ctx.mission.objectives[s.objectiveIndex];

/** 매 틱: 지금 목표가 철수·추격·보스 연전이면 진행시키고, 실패하면 패배로 끝낸다 */
export function updateGoals(s: BattleState, ctx: BattleCtx, dt: number): void {
  if (s.evacFx?.length) s.evacFx = s.evacFx.filter((f) => s.time - f.at < EVAC_FX_LIFE);
  if (s.outcome !== 'running') return;
  const ob = current(s, ctx);
  if (!ob) return;
  if (ob.type === 'escape') updateEscape(s, ctx, ob, dt);
  else if (ob.type === 'chase') updateChase(s, ctx, ob);
  else if (ob.type === 'bossRush') updateBossRush(s, ctx, ob);
}

/** objectives.objectiveDone 이 부른다: 이 목표를 이뤘는가 */
export function goalDone(s: BattleState, ob: ObjectiveDef): boolean {
  switch (ob.type) {
    case 'escape': {
      const st = s.escape;
      if (!st || st.obId !== ob.id) return false;
      return st.count >= ob.need && (!heroRequired(s, ob) || st.heroOut);
    }
    case 'chase': {
      const st = s.chase;
      return !!st && st.obId === ob.id && st.down && !st.escaped;
    }
    case 'bossRush': {
      const st = s.bossRush;
      return !!st && st.obId === ob.id && st.stage >= ob.stages.length;
    }
    default: return false;
  }
}

/* ───────────── 철수 ───────────── */

/** 영웅이 빠져나가야 하는가: 조건을 걸었고, 주력이 영웅형 사령관일 때만 */
export function heroRequired(s: BattleState, ob: EscapeDef): boolean {
  return !!ob.hero && !!s.heroes?.player;
}

/** 철수시킬 수 있는 병력: 내가 부리는 움직이는 병력 (방어 시설·분신·잠깐 불러낸 병력 제외) */
function evacuable(u: UnitState): boolean {
  if (u.hp <= 0 || u.side !== 'player' || u.controller !== 'player') return false;
  if (u.echo || u.expireAt !== undefined || u.stats.moveSpeed <= 0) return false;
  return !unitById.get(u.defId)?.tags.includes('structure');
}

/** 5.175 철수에서 이 병력을 몇 기로 세는가: 싼 병력은 1, 값이 비쌀수록 2~4 (큰 병력을 적게 거느리는 사령관도 수를 채울 수 있게) */
export function evacWeight(u: UnitState): number {
  const c = unitById.get(u.defId)?.cost.alloy ?? 0;
  return c < 110 ? 1 : c < 200 ? 2 : c < 300 ? 3 : 4;
}

/** 지금 전장에 있는 철수시킬 수 있는 병력 (기 수로 센 값) */
export const evacWaiting = (s: BattleState): number => s.units.reduce((n, u) => n + (evacuable(u) ? evacWeight(u) : 0), 0);

/** 철수 마감까지 남은 초 (수송선이 더 기다리는 시간 포함) */
export const escapeLeft = (s: BattleState, ob: EscapeDef): number =>
  ob.timeLimit + (s.escape?.obId === ob.id ? s.escape.extra ?? 0 : 0) - (s.time - s.objectiveStartedAt);

function updateEscape(s: BattleState, ctx: BattleCtx, ob: EscapeDef, dt: number): void {
  if (!s.escape || s.escape.obId !== ob.id) {
    s.escape = { obId: ob.id, count: 0, heroOut: false, dwell: {} };
    radio(s, '본부', `철수 지점이 열렸습니다. ${ob.timeLimit}초 안에 ${ob.need}기를 빼내십시오. 큰 병력은 2~4기로 셉니다.`, 'info');
    { const ship = evacShipSpot(ctx.mission); if (ship) sound(s, 'thrust', ship.pos); }
  }
  const st = s.escape;
  const need = ob.dwell ?? ESCAPE_DWELL;
  // 5.196.4 몸이 원에 걸치기만 해도 탄다: 진형 자리가 원 끝에 걸려 몇 걸음 밖에 선 병력(특히 사령관)이 끝내 못 타던 일을 막는다
  const inZone = (u: UnitState) => d2(u.pos, ob.zone.pos) <= (ob.zone.radius + Math.max(20, u.radius)) ** 2;
  const heroUid = s.heroes?.player?.uid ?? null;
  const heroUids = new Set(Object.values(s.heroes ?? {}).map((h) => h?.uid));
  const dwell: Record<number, number> = {};
  const out = new Set<number>();
  for (const u of s.units) {
    if (!evacuable(u) || !inZone(u)) continue;
    const t = (st.dwell[u.uid] ?? 0) + dt;
    if (t < need) { dwell[u.uid] = t; continue; }
    // 5.180 직접 나선 사령관은 맨 마지막에 탄다: 먼저 떠나 버리면 남은 병력이 무너진다
    if (heroUids.has(u.uid) && st.count + evacWeight(u) < ob.need) {
      dwell[u.uid] = need;
      if (u.uid === heroUid) radioOnce(s, `escapeHero:${ob.id}`, '본부', '사령관은 맨 마지막에 탑니다. 나머지 병력이 다 탈 때까지 철수 지점을 지켜 주십시오.', 'info');
      continue;
    }
    // 빠져나간다: 빛기둥 + 수 세기
    out.add(u.uid);
    st.count += evacWeight(u);
    (s.evacFx ??= []).push({ pos: { x: u.pos.x, y: u.pos.y }, at: s.time });
    emit(s, 'flash', u.pos, '#cfefff', { life: 0.25, size: u.radius * 4 });
    emit(s, 'ring', u.pos, '#8fe8ff', { life: 0.6, size: u.radius * 3 + 20 });
    emit(s, 'ember', u.pos, '#dff6ff', { count: 6, speed: 60, life: 0.9, size: 2.5, dir: -Math.PI / 2, spread: 0.8 });
    sound(s, 'ready', u.pos);
    if (heroUid !== null && u.uid === heroUid) {
      st.heroOut = true;
      const h = s.heroes!.player!;
      h.evacuated = true; h.uid = null; h.respawnAt = null; h.recallUntil = undefined;
      radio(s, '본부', '사령관이 철수 지점을 빠져나갔습니다.', 'good');
    }
  }
  st.dwell = dwell;
  if (out.size) s.units = s.units.filter((u) => !out.has(u.uid));
  if (goalDone(s, ob)) return;
  if (st.count >= ob.need) radioOnce(s, `escapeLast:${ob.id}`, '본부', '필요한 병력은 모두 태웠습니다. 이제 사령관이 철수 지점에 들어가면 출발합니다.', 'info');
  const left = escapeLeft(s, ob);
  if (left <= 15) radioOnce(s, `escape15:${ob.id}`, '본부', `철수 마감 15초 전! 지금 ${st.count}/${ob.need}기.`, 'warn');
  if (left <= 0 && !st.extra && st.count * 2 >= ob.need) {
    st.extra = ESCAPE_WAIT;
    radio(s, '본부', `${ob.tunnel ? `굴이 아직 버팁니다. ${ESCAPE_WAIT}초만 더 기다리겠습니다!` : `수송선이 ${ESCAPE_WAIT}초만 더 기다립니다!`} 지금 ${Math.min(st.count, ob.need)}/${ob.need}기. 이번이 마지막입니다.`, 'warn');
    sound(s, 'warn');
    return;
  }
  if (left <= 0) {
    s.outcome = 'defeat';
    s.endReason = st.count >= ob.need ? '병력은 모두 태웠지만 사령관이 철수 지점에 들어가지 못했습니다' : `철수 시간이 다 됐습니다 (${st.count}/${ob.need}기)`;
  }
}

/* ───────────── 추격 ───────────── */

/** 표적이 지금 있는 곳부터 출구까지 남은 길이 */
function remainingPath(ctx: BattleCtx, ob: ChaseDef, u: UnitState): number {
  const path = ctx.mission.map.paths.find((p) => p.id === ob.pathId);
  if (!path) return 0;
  const idx = u.order.type === 'followPath' ? u.order.index : path.points.length - 1;
  let prev = u.pos, sum = 0;
  for (let i = idx; i < path.points.length; i++) {
    const p = ctx.pointDefs.get(path.points[i]);
    if (!p) continue;
    sum += Math.sqrt(d2(prev, p.pos));
    prev = p.pos;
  }
  return sum;
}

/** 경로 전체 길이 */
export function pathLength(ctx: BattleCtx, pathId: Id): number {
  const path = ctx.mission.map.paths.find((p) => p.id === pathId);
  if (!path) return 0;
  let sum = 0;
  for (let i = 1; i < path.points.length; i++) {
    const a = ctx.pointDefs.get(path.points[i - 1]), b = ctx.pointDefs.get(path.points[i]);
    if (a && b) sum += Math.sqrt(d2(a.pos, b.pos));
  }
  return sum;
}

/** 추격 표적이 나오기 전에 기다릴 자리: 길의 이만큼 되는 곳. 출구까지 가 버리면 기지도 비고, 놓쳤을 때 되돌릴 거리도 없다 */
const CHASE_WAIT = 0.4;
function chaseWait(ctx: BattleCtx, pathId: Id): Vec2 | null {
  const path = ctx.mission.map.paths.find((p) => p.id === pathId);
  if (!path) return null;
  let left = pathLength(ctx, pathId) * CHASE_WAIT;
  for (let i = 1; i < path.points.length; i++) {
    const a = ctx.pointDefs.get(path.points[i - 1]), b = ctx.pointDefs.get(path.points[i]);
    if (!a || !b) continue;
    const d = Math.sqrt(d2(a.pos, b.pos));
    if (d >= left && d > 0) return { x: a.pos.x + (b.pos.x - a.pos.x) * (left / d), y: a.pos.y + (b.pos.y - a.pos.y) * (left / d) };
    left -= d;
  }
  return null;
}

/** 추격 표적 정보 (화면·AI 용). 아직 안 나왔거나 끝났으면 unit 이 없다 */
export interface ChaseInfo {
  unit: UnitState | null;
  /** 나오기까지 남은 초 (나왔으면 0) */
  spawnIn: number;
  /** 출구까지 남은 길과 전체 길 */
  remaining: number;
  total: number;
  /** 지금 속도로 출구까지 걸리는 초 */
  eta: number;
  exit: Vec2 | null;
  /** 표적이 나오기 전에 병력이 기다릴 자리 (5.197.3) */
  wait: Vec2 | null;
}

export function chaseInfo(s: BattleState, ctx: BattleCtx, ob: ChaseDef): ChaseInfo {
  const st = s.chase && s.chase.obId === ob.id ? s.chase : null;
  const path = ctx.mission.map.paths.find((p) => p.id === ob.pathId);
  const exitId = path?.points[path.points.length - 1];
  const exit = exitId ? ctx.pointDefs.get(exitId)?.pos ?? null : null;
  const total = pathLength(ctx, ob.pathId);
  const unit = st?.uid != null ? s.units.find((u) => u.uid === st.uid && u.hp > 0) ?? null : null;
  const spawnIn = st?.uid != null ? 0 : Math.max(0, s.objectiveStartedAt + (ob.delay ?? 0) - s.time);
  const remaining = unit ? remainingPath(ctx, ob, unit) : st?.uid != null ? 0 : total;
  const sp = unit ? Math.max(1, ob.speed * (s.time < unit.slowUntil ? unit.slowFactor : 1)) : Math.max(1, ob.speed);
  return { unit, spawnIn, remaining, total, eta: remaining / sp, exit, wait: chaseWait(ctx, ob.pathId) ?? exit };
}

/** 호위가 표적 곁에 설 자리 (표적 뒤쪽으로 부채꼴) */
function escortSlot(t: UnitState, i: number, n: number): Vec2 {
  const back = t.facing + Math.PI;
  const a = back + (n > 1 ? (i / (n - 1) - 0.5) * 2.2 : 0);
  const r = t.radius + 46;
  return { x: t.pos.x + Math.cos(a) * r, y: t.pos.y + Math.sin(a) * r };
}

function spawnSquad(s: BattleState, list: GoalSquadDef[] | undefined, at: Vec2, order: () => UnitState['order']): number[] {
  const ids = (list ?? []).flatMap((g) => Array.from({ length: g.count }, () => g.unitId));
  const out: number[] = [];
  ids.forEach((id, i) => {
    const a = (i / Math.max(1, ids.length)) * Math.PI * 2;
    const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x: at.x + Math.cos(a) * 60, y: at.y + Math.sin(a) * 60 }, order());
    if (u) out.push(u.uid);
  });
  return out;
}

function updateChase(s: BattleState, ctx: BattleCtx, ob: ChaseDef): void {
  if (!s.chase || s.chase.obId !== ob.id) s.chase = { obId: ob.id, uid: null, escorts: [], escaped: false, down: false, warned: false };
  const st = s.chase;
  if (st.escaped) {
    s.outcome = 'defeat';
    s.endReason = `표적이 빠져나갔습니다 (${ob.label})`;
    return;
  }
  if (st.down) return;
  const path = ctx.mission.map.paths.find((p) => p.id === ob.pathId);
  if (!path || path.points.length < 2) return;
  if (st.uid === null) {
    const at = s.objectiveStartedAt + (ob.delay ?? 0);
    if (s.time >= at - BOSS_ALARM && s.time - TICK < at - BOSS_ALARM) sound(s, 'warn');
    if (s.time < at) return;
    const start = ctx.pointDefs.get(path.points[0]);
    if (!start) return;
    const u = spawnUnit(s, ob.unitId, 'enemy', 'enemyAI', { ...start.pos }, { type: 'followPath', pathId: ob.pathId, index: 1, speed: ob.speed });
    if (!u) return;
    st.uid = u.uid;
    st.escorts = spawnSquad(s, ob.escorts, start.pos, () => ({ type: 'attackMove', pos: { ...start.pos } }));
    sound(s, 'wave');
    emit(s, 'ring', u.pos, '#ffb347', { life: 0.9, size: 140 });
    radio(s, '관제', `${unitById.get(ob.unitId)?.name ?? '표적'} 포착! 출구로 달아납니다. 놓치지 마십시오.`, 'warn');
    return;
  }
  const t = s.units.find((u) => u.uid === st.uid && u.hp > 0);
  // 쓰러졌거나(또는 우리 편이 됐으면) 달성
  if (!t || t.side !== 'enemy') {
    st.down = true;
    radio(s, '관제', '표적 격파! 추격 성공입니다.', 'good');
    return;
  }
  // 호위: 0.5초마다 표적 곁으로. 싸우는 중이면 그대로 둔다
  if (Math.floor(s.time * 2) !== Math.floor((s.time - TICK) * 2)) {
    const alive = st.escorts.map((id) => s.units.find((u) => u.uid === id && u.hp > 0)).filter((u): u is UnitState => !!u);
    st.escorts = alive.map((u) => u.uid);
    alive.forEach((e, i) => {
      if (e.targetUid !== null) return;
      e.order = { type: 'attackMove', pos: escortSlot(t, i, alive.length) };
    });
  }
  if (!st.warned && chaseInfo(s, ctx, ob).eta <= (ob.warnSeconds ?? CHASE_WARN)) {
    st.warned = true;
    sound(s, 'warn');
    radio(s, '관제', `${josa(unitById.get(ob.unitId)?.name ?? '표적', '이/가')} 곧 빠져나갑니다! 지금 막아야 합니다!`, 'warn');
  }
}

/** 경로 끝에 닿은 유닛이 추격 표적이면 '빠져나감'으로 적는다 (simulation.onPathEnd 가 부른다) */
export function chaseReachedExit(s: BattleState, u: UnitState): boolean {
  if (!s.chase || s.chase.uid !== u.uid || s.chase.down) return false;
  s.chase.escaped = true;
  return true;
}

/* ───────────── 보스 연전 ───────────── */

export function stagePos(ctx: BattleCtx, st: BossStageDef): Vec2 | null {
  if (typeof st.spawnAt === 'string') return ctx.pointDefs.get(st.spawnAt)?.pos ?? null;
  return st.spawnAt;
}

const gapOf = (ob: BossRushDef, i: number) => ob.stages[i]?.intermission ?? (i === 0 ? 0 : BOSS_INTERMISSION);

/** 보스 연전 정보 (화면·AI 용) */
export function bossRushInfo(s: BattleState, ob: BossRushDef): { stage: number; boss: UnitState | null; nextIn: number | null; mending?: boolean } {
  const st = s.bossRush && s.bossRush.obId === ob.id ? s.bossRush : null;
  if (!st) return { stage: 0, boss: null, nextIn: gapOf(ob, 0) };
  const boss = st.uid !== null ? s.units.find((u) => u.uid === st.uid && u.hp > 0) ?? null : null;
  return { stage: st.stage, boss, nextIn: st.nextAt !== null ? Math.max(0, st.nextAt - s.time) : null, mending: !!boss && !!st.mending };
}

function updateBossRush(s: BattleState, ctx: BattleCtx, ob: BossRushDef): void {
  if (!s.bossRush || s.bossRush.obId !== ob.id) s.bossRush = { obId: ob.id, stage: 0, uid: null, nextAt: s.objectiveStartedAt + gapOf(ob, 0) };
  const st = s.bossRush;
  if (st.stage >= ob.stages.length) return;
  if (st.uid === null) {
    if (st.nextAt === null) return;
    if (s.time >= st.nextAt - BOSS_ALARM && s.time - TICK < st.nextAt - BOSS_ALARM) sound(s, 'warn');
    if (s.time < st.nextAt) return;
    const def = ob.stages[st.stage];
    const pos = stagePos(ctx, def);
    if (!pos) { st.stage++; st.nextAt = s.time; return; } // 자리를 못 찾으면 건너뛴다 (자료 점검에서 걸러진다)
    const target = ob.targetPointId ?? ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.id ?? 'playerBase';
    const advance = () => ({ type: 'advance' as const, pointId: target });
    const u = spawnUnit(s, def.unitId, 'enemy', 'enemyAI', { ...pos }, advance());
    if (!u) { st.stage++; st.nextAt = s.time; return; }
    st.uid = u.uid;
    st.nextAt = null;
    spawnSquad(s, def.escorts, pos, advance);
    sound(s, 'wave');
    emit(s, 'flash', pos, '#ff6a4a', { life: 0.4, size: 160 });
    emit(s, 'ring', pos, '#ff6a4a', { life: 0.9, size: 200 });
    s.shake = Math.max(s.shake, 0.5);
    const name = def.label ?? unitById.get(def.unitId)?.name ?? '보스';
    radio(s, '관제', `보스 ${st.stage + 1}/${ob.stages.length}: ${name} 출현!`, 'warn');
    return;
  }
  const boss = s.units.find((u) => u.uid === st.uid && u.hp > 0);
  if (boss && boss.side === 'enemy') {
    if (!st.seen) st.seen = { at: s.time, hp: boss.hp };
    else if (s.time - st.seen.at >= MEND_WATCH) {
      st.mending = boss.hp - st.seen.hp > boss.stats.maxHp * MEND_RISE;
      st.seen = { at: s.time, hp: boss.hp };
    }
    return;
  }
  // 쓰러뜨렸다
  st.uid = null;
  st.seen = undefined; st.mending = undefined;
  st.stage++;
  s.flash = Math.max(s.flash, 0.2);
  if (st.stage >= ob.stages.length) { radio(s, '관제', '마지막 보스를 쓰러뜨렸습니다!', 'good'); return; }
  st.nextAt = s.time + gapOf(ob, st.stage);
  if (ob.mend) mendPoints(s, ctx, ob.mend);
  radio(s, '관제', `보스 격파!${ob.mend ? ` ${ob.mend.text}` : ''} 다음 보스까지 ${Math.ceil(gapOf(ob, st.stage))}초.`, 'good');
}

/** 보스를 쓰러뜨리면 버티던 지점이 숨을 돌린다 (무너진 지점은 되살리지 않는다) */
function mendPoints(s: BattleState, ctx: BattleCtx, m: NonNullable<BossRushDef['mend']>): void {
  for (const id of m.pointIds) {
    const p = s.points[id], def = ctx.pointDefs.get(id);
    if (!p || !def?.hp || !p.hp || p.hp <= 0) continue;
    p.hp = Math.max(p.hp, Math.min(def.hp, p.hp + def.hp * m.ratio));
    emit(s, 'ring', def.pos, '#7dffb0', { life: 1, size: def.radius * 2 });
  }
}
