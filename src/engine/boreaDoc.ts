/**
 * 보레아 교리 (플레이어 주력만). 기본 패시브 「혹한 단련」은 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 얼음 참호 (bor_docDeep): 보레아의 병력이 TRENCH_WAIT 초 넘게 제자리에 서 있으면 발밑이 얼어붙어
 *   장갑 +TRENCH_ARMOR, 사거리 +TRENCH_RANGE. 그 대신 참호에서 움직이기 시작하면 UNSTUCK_TIME 초 동안 이동 -UNSTUCK_SLOW.
 * - 얼려 부수기 (bor_docWinter): 보레아의 병력이 냉기가 가득 찬(30% 느려진) 적을 맞히면 그 적이 FREEZE_TIME 초 얼어붙는다
 *   (같은 적은 FREEZE_EVERY 초에 한 번, 보스·시설 제외). 얼어붙은 적을 보레아의 병력이 직접 맞히면 얼음이 깨지며 피해 × BREAK_MUL
 *   (얼음은 풀린다). 그 대신 눈보라가 끝날 때 얼어붙음이 없다.
 * - 눈보라 행군 (bor_docAvalanche): 눈보라가 내 병력 무리를 따라 움직이며 맞붙은 적 무리를 덮고(초당 MARCH_SPEED) MARCH_DUR 배 오래 간다.
 *   그 대신 반지름이 작고(수정자 mechArea) 끝날 때 얼어붙음이 없다.
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { keyedBuff } from './fear';
import type { BattleState, MechanicOwner, UnitState } from './types';

export type BorDoc = 'trench' | 'shatter' | 'march';
const DOC_OF: Record<string, BorDoc> = { bor_docDeep: 'trench', bor_docWinter: 'shatter', bor_docAvalanche: 'march' };
/** 지금 끼운 보레아 교리 (주력이 보레아가 아니거나 기본 패시브면 null) */
export function borDoctrine(s: BattleState): BorDoc | null {
  if (s.loadout.mainCommanderId !== 'borea') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const BOR_IDS = new Set(['bor_rifle', 'bor_lancer', 'bor_mortar', 'bor_colossus']);
const mine = (u: UnitState | undefined): boolean => !!u && u.controller === 'player' && BOR_IDS.has(u.defId);
const tough = (u: UnitState): boolean => { const t = unitById.get(u.defId)?.tags ?? []; return t.includes('boss') || t.includes('structure') || u.stats.moveSpeed <= 0; };
const ICE = '#bfe8ff';

/* ── 얼음 참호 ── */
export const TRENCH_WAIT = 2;
export const TRENCH_ARMOR = 2;
export const TRENCH_RANGE = 0.1;
/** 0.25초 사이에 이만큼 넘게 움직이면 '움직였다' */
const TRENCH_STILL = 3;
export const UNSTUCK_SLOW = 0.4;
export const UNSTUCK_TIME = 1.2;
export const DUG_KEY = 'borDug';
export const UNSTUCK_KEY = 'borUnstuck';

/* ── 얼려 부수기 ── */
export const FREEZE_TIME = 1.2;
export const FREEZE_EVERY = 6;
export const BREAK_MUL = 2;
/** 냉기가 가득 찼다고 보는 느려짐 (combat.CHILL_FLOOR 와 같은 값) */
const CHILL_FULL = 0.7 + 1e-6;

/* ── 눈보라 행군 ── */
export const MARCH_SPEED = 80;
export const MARCH_DUR = 1.5;
export const MARCH_FOLLOW = 450;
/** 내 병력에서 이 거리 안의 적을 덮으러 간다 */
export const MARCH_SEEK = 350;
/** 가장 가까운 적 둘레 이만큼을 한 무리로 본다 */
const MARCH_CLUSTER = 140;

/** 눈보라 지속(초) */
export const borStormDuration = (s: BattleState, who: MechanicOwner, base: number): number => (who === 'player' && borDoctrine(s) === 'march' ? base * MARCH_DUR : base);
/** 눈보라가 끝날 때 얼어붙는 시간 (얼려 부수기·눈보라 행군: 없다) */
export function borStormFreeze(s: BattleState, who: MechanicOwner, base: number): number {
  const d = who === 'player' ? borDoctrine(s) : null;
  return d === 'shatter' || d === 'march' ? 0 : base;
}

/**
 * 눈보라 행군: 눈보라가 내 병력 무리의 앞에 선다 (매 틱).
 * 무리 가까이(MARCH_SEEK)에 적이 있으면 그 가운데 가장 많이 모인 적 위로, 없으면 무리 가운데로 간다.
 * 5.56.0: 예전에는 늘 무리 가운데 근처로 돌아와, 적 위에 불러도 적을 놓치고 내 병력 위로 물러났다.
 */
export function borStormMove(s: BattleState, who: MechanicOwner, e: { x: number; y: number }, dt: number): void {
  if (who !== 'player' || borDoctrine(s) !== 'march') return;
  let n = 0, sx = 0, sy = 0;
  const pack: UnitState[] = [];
  const R2 = MARCH_FOLLOW * MARCH_FOLLOW;
  for (const u of s.units) {
    if (u.hp <= 0 || u.controller !== 'player' || u.riftHeld || u.stats.moveSpeed <= 0) continue;
    const dx = u.pos.x - e.x, dy = u.pos.y - e.y;
    if (dx * dx + dy * dy > R2) continue;
    n++; sx += u.pos.x; sy += u.pos.y; pack.push(u);
  }
  if (!n) return;
  let tx = sx / n, ty = sy / n;
  // 무리 가까이의 적 가운데, 곁에 적이 가장 많이 모인 자리. 눈보라와 내 병력에서 멀수록 덜 고른다 (홀로 튀어나온 적을 쫓지 않게)
  const foes: Array<{ u: UnitState; near: number }> = [];
  for (const f of s.units) {
    if (f.hp <= 0 || f.side !== 'enemy' || f.riftHeld) continue;
    let near = MARCH_SEEK * MARCH_SEEK;
    for (const u of pack) near = Math.min(near, (f.pos.x - u.pos.x) ** 2 + (f.pos.y - u.pos.y) ** 2);
    if (near < MARCH_SEEK * MARCH_SEEK) foes.push({ u: f, near: Math.sqrt(near) / MARCH_SEEK });
  }
  let top = -Infinity;
  for (const f of foes) {
    let m = 0, ex = 0, ey = 0;
    for (const g of foes) {
      if ((g.u.pos.x - f.u.pos.x) ** 2 + (g.u.pos.y - f.u.pos.y) ** 2 > MARCH_CLUSTER * MARCH_CLUSTER) continue;
      m++; ex += g.u.pos.x; ey += g.u.pos.y;
    }
    ex /= m; ey /= m;
    const score = Math.min(m, 10) - 3 * f.near - 2 * Math.hypot(ex - e.x, ey - e.y) / MARCH_SEEK;
    if (score > top) { top = score; tx = ex; ty = ey; }
  }
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  if (d < 1) return;
  const k = Math.min(d, MARCH_SPEED * dt) / d;
  e.x += dx * k; e.y += dy * k;
  // 눈보라가 옮겨 가는 앞쪽으로 눈발이 쓸려 간다
  if (Math.floor(s.time * 3) !== Math.floor((s.time - dt) * 3)) emit(s, 'smoke', { x: e.x + dx / d * 60, y: e.y + dy / d * 60 }, '#e6f6ff', { count: 2, speed: 50, life: 1, size: 16, dir: Math.atan2(dy, dx), spread: 0.6, drag: 1.5 });
}

/** 얼음 참호: 0.25초마다 보레아의 병력이 서 있는지 본다 (mechanics, 눈보라 틱 곁에서) */
export function borTick(s: BattleState, dt: number): void {
  if (borDoctrine(s) !== 'trench') return;
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  for (const u of s.units) {
    if (u.hp <= 0 || !mine(u) || u.riftHeld) continue;
    const moved = u.borLX === undefined ? 0 : Math.hypot(u.pos.x - u.borLX, u.pos.y - (u.borLY ?? u.pos.y));
    u.borLX = u.pos.x; u.borLY = u.pos.y;
    const was = u.borStill ?? 0;
    if (moved > TRENCH_STILL) {
      if (was >= TRENCH_WAIT) {
        // 언 발을 빼느라 잠깐 굼뜨다
        u.buffs = u.buffs.filter((b) => b.key !== DUG_KEY);
        keyedBuff(s, u, UNSTUCK_KEY, UNSTUCK_TIME, [{ stat: 'moveSpeed', op: 'mul', value: -UNSTUCK_SLOW }]);
        emit(s, 'spark', u.pos, '#eef8ff', { count: 4, speed: 60, life: 0.4, size: 2 });
      }
      u.borStill = 0;
      continue;
    }
    u.borStill = was + 0.25;
    if (u.borStill < TRENCH_WAIT) continue;
    if (was < TRENCH_WAIT) emit(s, 'ring', u.pos, ICE, { life: 0.5, size: u.radius * 3 });
    keyedBuff(s, u, DUG_KEY, 0.4, [{ stat: 'armor', op: 'add', value: TRENCH_ARMOR }, { stat: 'attackRange', op: 'mul', value: TRENCH_RANGE }]);
  }
}

/** 얼려 부수기: 보레아 병력의 직접 공격이 얼어붙은 적을 맞힐 때 피해 배율 (얼음이 깨져 풀린다). combat.impact, 피해 전에 */
export function borBreakMul(s: BattleState, t: UnitState, owner: UnitState | undefined): number {
  if (!mine(owner) || t.side !== 'enemy' || borDoctrine(s) !== 'shatter') return 1;
  if (!(s.time < t.slowUntil && t.slowFactor <= 0) || tough(t)) return 1;
  t.slowUntil = s.time; t.slowFactor = 1;
  emit(s, 'spark', t.pos, '#ffffff', { count: 8, speed: 150, life: 0.4, size: 2.6 });
  emit(s, 'spark', t.pos, ICE, { count: 6, speed: 90, life: 0.5, size: 3.2 });
  emit(s, 'ring', t.pos, '#ffffff', { life: 0.3, size: t.radius * 3.2 });
  return BREAK_MUL;
}

/** 얼려 부수기: 보레아 병력이 냉기가 가득 찬 적을 맞힌 뒤 (냉기를 건 다음). combat.impact */
export function borAfterHit(s: BattleState, t: UnitState, owner: UnitState | undefined): void {
  if (t.hp <= 0 || !mine(owner) || t.side !== 'enemy' || borDoctrine(s) !== 'shatter' || tough(t)) return;
  if (!(s.time < t.slowUntil && t.slowFactor > 0 && t.slowFactor <= CHILL_FULL)) return;
  if (s.time < (t.borFreezeAt ?? 0)) return;
  t.borFreezeAt = s.time + FREEZE_EVERY;
  t.slowFactor = 0; t.slowUntil = s.time + FREEZE_TIME;
  t.cooldown = Math.max(t.cooldown, FREEZE_TIME);
  t.chilledUntil = Math.max(t.chilledUntil ?? 0, s.time + FREEZE_TIME);
  emit(s, 'ring', t.pos, ICE, { life: FREEZE_TIME, size: t.radius * 2.6 });
}

/** 그림 (renderer 의 바닥 층, 월드 좌표): 얼음 참호 = 서 있는 병력 발밑의 언 땅 */
export function drawBoreaDoc(ctx: CanvasRenderingContext2D, s: BattleState, px: (n: number) => number): void {
  if (borDoctrine(s) !== 'trench') return;
  ctx.save();
  let n = 0;
  for (const u of s.units) {
    if (u.hp <= 0 || !mine(u) || n > 80) continue;
    const b = u.buffs.find((x) => x.key === DUG_KEY);
    if (!b) continue;
    n++;
    const R = u.radius + 16;
    const k = Math.min(1, ((u.borStill ?? 0) - TRENCH_WAIT + 0.5) / 0.5);
    const g = ctx.createRadialGradient(u.pos.x, u.pos.y, R * 0.2, u.pos.x, u.pos.y, R);
    g.addColorStop(0, 'rgba(240,250,255,0.75)'); g.addColorStop(0.75, 'rgba(200,236,255,0.55)'); g.addColorStop(1, 'rgba(190,232,255,0)');
    ctx.globalAlpha = k; ctx.fillStyle = g;
    // 언 땅: 여섯모 얼음판
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + u.uid * 0.7;
      const x = u.pos.x + Math.cos(a) * R, y = u.pos.y + Math.sin(a) * R;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = px(1.6); ctx.globalAlpha = 0.8 * k; ctx.stroke();
    // 얼음 금 여섯 갈래
    ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = px(1.1); ctx.globalAlpha = 0.7 * k;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + u.uid * 0.7 + 0.5;
      ctx.moveTo(u.pos.x + Math.cos(a) * R * 0.35, u.pos.y + Math.sin(a) * R * 0.35);
      ctx.lineTo(u.pos.x + Math.cos(a + 0.25) * R * 0.9, u.pos.y + Math.sin(a + 0.25) * R * 0.9);
    }
    ctx.stroke();
  }
  ctx.restore();
}
