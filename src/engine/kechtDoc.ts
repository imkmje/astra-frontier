/**
 * 케흐트 교리 (플레이어 주력만, AI 아군 케흐트는 기본 패시브 「새 살」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 규칙은 doctrineId 로 갈라 shed.ts 가 부른다.
 * - 껍질 두르기 (kt_docCarapace): 탈피한 병력(겹껍질 거구의 껍질 포함)이 허물을 벗어 두지 않고 몸에 두른다.
 *   허물 체력만큼 SHELL_SEC 초 동안 보호막. 보호막이 깨지면 그 자리에 독 가루. 미끼 허물은 남지 않는다.
 * - 허물 진격 (kt_docThrow): 내 허물이 적을 끌지 않고, 곁(MARCH_SEEK)의 가장 가까운 땅 위 적에게 MARCH_SPEED 로 굴러가
 *   닿으면 터진다.
 * - 허물 분신 (kt_docLayers): 탈피해도 체력이 CLONE_HEAL_TO 까지만 차오른다. 그 대신 벗은 허물이 CLONE_AFTER 초 동안
 *   깨지지 않으면 그 병력 모양의 분신으로 일어나 CLONE_LIFE 초 싸운다(체력 CLONE_HP, 공격력 -CLONE_ATK,
 *   동시에 CLONE_MAX 기, 병력 상한에 들지 않음). 분신이 된 허물은 독 없이 사라진다.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, dist2 } from './combat';
import { emit, sound } from './fx';
import { blockedAt, navOf } from './nav';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, Husk, Id, MechanicOwner, UnitState, Vec2 } from './types';

export type KtDoc = 'shell' | 'march' | 'clone';
export const DOC_SHELL = 'kt_docCarapace';
export const DOC_MARCH = 'kt_docThrow';
export const DOC_CLONE = 'kt_docLayers';
const DOC_OF: Record<string, KtDoc> = { [DOC_SHELL]: 'shell', [DOC_MARCH]: 'march', [DOC_CLONE]: 'clone' };
const GREEN = '#b8e86a';
const PALE = '#d8d2b0';

/** 지금 끼운 케흐트 교리 (주력이 케흐트가 아니거나 기본 패시브면 null) */
export function ktDoctrine(s: BattleState): KtDoc | null {
  if (s.loadout.mainCommanderId !== 'kecht') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const ktDocOf = (s: BattleState, who: MechanicOwner): KtDoc | null => (who === 'player' ? ktDoctrine(s) : null);

function docState(s: BattleState): NonNullable<BattleState['ktDoc']> {
  return (s.ktDoc ??= { shells: 0, broken: 0, rolled: 0, clones: 0 });
}

/* ── 껍질 두르기 ── */
export const SHELL_SEC = 12;

const SHELL_KEY = 'ktShell';
function refresh(s: BattleState, u: UnitState): void {
  const def = unitById.get(u.defId);
  if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
}
/** 두른 껍질을 거둔다: 껍질 몫으로 남은 보호막(left)과 올려 둔 상한을 함께 */
function dropShell(s: BattleState, u: UnitState, left: number): void {
  u.shield = Math.max(0, u.shield - left);
  u.buffs = u.buffs.filter((b) => b.key !== SHELL_KEY);
  refresh(s, u);
}

/** 벗은 허물을 몸에 두른다: amt 만큼 보호막 (SHELL_SEC 초) */
export function wearShell(s: BattleState, u: UnitState, amt: number): void {
  const old = u.ktShell;
  if (old) dropShell(s, u, old.amt);
  // 보호막 상한도 함께 올린다 (상한을 넘은 보호막은 스탯을 다시 셀 때 깎여 나간다)
  u.buffs.push({ key: SHELL_KEY, until: s.time + SHELL_SEC + 1, modifiers: [{ stat: 'maxShield', op: 'add', value: amt }] });
  refresh(s, u);
  u.shield += amt;
  u.ktShell = { until: s.time + SHELL_SEC, amt };
  docState(s).shells++;
  emit(s, 'ring', u.pos, PALE, { life: 0.7, size: u.radius * 3.6 });
}

/**
 * 매 틱 (shed.updateHusks): 껍질 보호막이 깨졌으면 독 가루, 시간이 다 됐으면 남은 보호막을 거둔다.
 * cloud 는 shed 의 독 가루 놓기 (순환 import 를 피해 넘겨받는다)
 */
export function updateShells(s: BattleState, cloud: (at: Vec2) => void): void {
  for (const u of s.units) {
    const sh = u.ktShell;
    if (!sh) continue;
    if (u.hp <= 0) { u.ktShell = undefined; continue; }
    if (u.shield <= 0.5) {
      dropShell(s, u, 0);
      u.ktShell = undefined;
      docState(s).broken++;
      cloud({ x: u.pos.x, y: u.pos.y });
      emit(s, 'debris', u.pos, PALE, { count: 8, speed: 110, life: 0.6, size: 2.6 });
      emit(s, 'smoke', u.pos, GREEN, { count: 6, speed: 60, life: 1, size: 10, drag: 2 });
      sound(s, 'boomSmall', u.pos);
      continue;
    }
    sh.amt = Math.min(sh.amt, u.shield);
    if (s.time >= sh.until) {
      dropShell(s, u, sh.amt);
      u.ktShell = undefined;
      emit(s, 'debris', u.pos, PALE, { count: 4, speed: 50, life: 0.5, size: 2.2 });
    }
  }
}

/* ── 허물 진격 ── */
export const MARCH_SEEK = 320;
export const MARCH_SPEED = 45;

/**
 * 매 틱 (shed.updateHusks): 내 허물이 가장 가까운 땅 위 적에게 굴러간다. 닿은 허물을 돌려준다(부른 쪽이 깨뜨린다)
 */
export function marchHusks(s: BattleState, ctx: BattleCtx, husks: Husk[], dt: number): UnitState[] {
  const pop: UnitState[] = [];
  const nav = navOf(ctx.mission);
  const { width, height } = ctx.mission.map;
  for (const h of husks) {
    if (h.who !== 'player') continue;
    const u = s.units.find((x) => x.uid === h.uid && x.hp > 0);
    if (!u) continue;
    let foe: UnitState | null = null, bd = MARCH_SEEK * MARCH_SEEK;
    for (const e of s.units) {
      if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld) continue;
      if (unitById.get(e.defId)?.tags.includes('air')) continue;
      const d = dist2(e.pos, u.pos);
      if (d < bd) { bd = d; foe = e; }
    }
    if (!foe) continue;
    const d = Math.sqrt(bd);
    if (d <= foe.radius + u.radius + 6) { pop.push(u); continue; }
    const step = Math.min(MARCH_SPEED * dt, d - foe.radius - u.radius);
    const to = { x: Math.max(8, Math.min(width - 8, u.pos.x + ((foe.pos.x - u.pos.x) / d) * step)), y: Math.max(8, Math.min(height - 8, u.pos.y + ((foe.pos.y - u.pos.y) / d) * step)) };
    if (nav && blockedAt(nav, to)) continue;
    u.pos = to;
    u.facing = Math.atan2(foe.pos.y - u.pos.y, foe.pos.x - u.pos.x);
    h.x = to.x; h.y = to.y;
    if (!h.rolled) { h.rolled = true; docState(s).rolled++; }
    // 구르는 자국 (그림만)
    if (Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) emit(s, 'debris', u.pos, PALE, { count: 1, speed: 20, life: 0.4, size: 2 });
  }
  return pop;
}

/* ── 허물 분신 ── */
/** 허물 분신 교리: 탈피해도 체력은 여기까지만 차오른다 (기본 60%) */
export const CLONE_HEAL_TO = 0.5;
export const CLONE_AFTER = 5;
export const CLONE_LIFE = 20;
export const CLONE_HP = 0.5;
export const CLONE_ATK = 0.4;
export const CLONE_MAX = 6;
const CLONE_KEY = 'ktClone';

/** 분신이 될 허물에 원래 병종을 적어 둔다 */
export function markClone(h: Husk, src: Id, at: number): void {
  h.src = src;
  h.at = at;
}

const liveClones = (s: BattleState): number => s.units.reduce((n, u) => n + (u.ktClone && u.hp > 0 ? 1 : 0), 0);

/**
 * 매 틱 (shed.updateHusks): 오래 버틴 허물이 분신으로 일어난다. 분신이 된 허물을 돌려준다(부른 쪽이 독 없이 지운다)
 */
export function riseClones(s: BattleState, husks: Husk[]): Husk[] {
  const out: Husk[] = [];
  let n = -1;
  for (const h of husks) {
    if (h.who !== 'player' || !h.src || h.at === undefined || s.time - h.at < CLONE_AFTER) continue;
    const hu = s.units.find((x) => x.uid === h.uid && x.hp > 0);
    if (!hu) continue;
    if (n < 0) n = liveClones(s);
    if (n >= CLONE_MAX) break;
    const def = unitById.get(h.src);
    if (!def) continue;
    const c = spawnUnit(s, h.src, 'player', 'player', { x: hu.pos.x, y: hu.pos.y });
    if (!c) continue;
    c.echo = true;
    c.ktClone = true;
    c.expireAt = s.time + CLONE_LIFE;
    c.facing = hu.facing;
    c.buffs.push({ key: CLONE_KEY, until: 1e9, modifiers: [{ stat: 'attackDamage', op: 'mul', value: -CLONE_ATK }] });
    refreshUnitStats(c, def, s.modifiers[c.controller], s.time);
    c.hp = c.stats.maxHp * CLONE_HP;
    n++;
    docState(s).clones++;
    out.push(h);
    emit(s, 'ring', c.pos, GREEN, { life: 0.7, size: c.radius * 4 });
    emit(s, 'spark', c.pos, GREEN, { count: 10, speed: 70, life: 0.6, size: 2.4, dir: -Math.PI / 2, spread: 1.4 });
    sound(s, 'upgrade', c.pos);
  }
  return out;
}
