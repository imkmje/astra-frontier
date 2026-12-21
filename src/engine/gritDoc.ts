/**
 * 그리트 교리 (플레이어 주력만, AI 아군 그리트는 기본 패시브 「덧댄 장갑」).
 * 기본 패시브는 수정자(비용 -10%)뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 고철 껴입기 (grt_docSalvage): 쓰러진 내 그리트 병력의 잔해를 곁(WEAR_R)의 그리트 병력 가운데 가장 다친 하나가 덧대 입는다.
 *   최대 체력의 WEAR_HEAL 를 되찾고 장갑 +1 (한 병력에 WEAR_MAX 겹까지, 쓰러질 때까지). 잔해는 그대로 남는다.
 * - 고철 지뢰 (grt_docOverbuilt): 쓰러진 병력의 잔해에 적이 다가오면(MINE_TRIGGER) MINE_FUSE 초 뒤 터져, 둘레 BLAST_R 의 적에게
 *   BLAST_BASE + 그 병력 자재 비용 × BLAST_PER 피해 (보스는 BLAST_BOSS 배). 터진 잔해는 사라져 재조립·궁극기에 쓸 수 없다.
 * - 재기동 (grt_docRivet): 쓰러진 그리트 생산 병력이 잔해로 남았다가 RISE_DELAY 초 뒤 그 자리에서 체력 RISE_HP 로 저절로 일어선다.
 *   한 번 일어선 병력은 다시 일어서지 않는다(평범한 잔해). 재조립 충전은 RISE_RECHARGE 배로 느려진다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea } from './combat';
import { emit, sound } from './fx';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_WEAR = 'grt_docSalvage';
export const DOC_MINE = 'grt_docOverbuilt';
export const DOC_RISE = 'grt_docRivet';
export const GRT_IDS = ['grt_scrapper', 'grt_buggy', 'grt_crane', 'grt_hulk'];
export const GRT_COLOR = '#ffb347';

export type GrtDoc = 'wear' | 'mine' | 'rise';
const DOC_OF: Record<string, GrtDoc> = { [DOC_WEAR]: 'wear', [DOC_MINE]: 'mine', [DOC_RISE]: 'rise' };
/** 지금 끼운 그리트 교리 (주력이 그리트가 아니거나 기본 패시브면 null) */
export function grtDoctrine(s: BattleState): GrtDoc | null {
  return s.loadout.mainCommanderId === 'grit' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const grtDocOf = (s: BattleState, who: MechanicOwner): GrtDoc | null => (who === 'player' ? grtDoctrine(s) : null);

export function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 고철 껴입기 ── */
export const WEAR_R = 150;
export const WEAR_HEAL = 0.35;
export const WEAR_MAX = 4;
const PLATE_KEY = 'grtPlate';

/** combat.leaveWreck 앞: 껴입기 (잔해는 그대로 남는다. 쓸 만한 판만 떼어 간다) */
export function wearWreck(s: BattleState, dead: UnitState, who: MechanicOwner): boolean {
  if (grtDocOf(s, who) !== 'wear') return false;
  let best: UnitState | null = null;
  let bk = Infinity;
  const r2 = WEAR_R * WEAR_R;
  for (const u of s.units) {
    if (u === dead || u.hp <= 0 || u.controller !== who || !GRT_IDS.includes(u.defId) || u.echo) continue;
    if ((u.pos.x - dead.pos.x) ** 2 + (u.pos.y - dead.pos.y) ** 2 > r2) continue;
    // 가장 다친 병력 (체력 비율), 같으면 덜 껴입은 쪽
    const k = u.hp / Math.max(1, u.stats.maxHp) + (u.grtPlates ?? 0) * 0.01;
    if (k < bk) { bk = k; best = u; }
  }
  if (!best) return false;
  const plates = Math.min(WEAR_MAX, (best.grtPlates ?? 0) + 1);
  if (plates !== best.grtPlates) {
    best.grtPlates = plates;
    best.buffs = best.buffs.filter((b) => b.key !== PLATE_KEY);
    best.buffs.push({ key: PLATE_KEY, until: 1e9, modifiers: [{ stat: 'armor', op: 'add', value: plates }] });
    const def = unitById.get(best.defId);
    if (def) refreshUnitStats(best, def, s.modifiers[best.controller], s.time);
  }
  best.hp = Math.min(best.stats.maxHp, best.hp + best.stats.maxHp * WEAR_HEAL);
  // 쇳조각이 날아가 붙는다
  const a = Math.atan2(best.pos.y - dead.pos.y, best.pos.x - dead.pos.x);
  const d = Math.hypot(best.pos.x - dead.pos.x, best.pos.y - dead.pos.y);
  emit(s, 'debris', dead.pos, '#8a7a62', { count: 5, speed: Math.max(80, d * 2.2), life: 0.45, size: 2.5, dir: a, spread: 0.5, drag: 1 });
  emit(s, 'spark', best.pos, GRT_COLOR, { count: 6, speed: 90, life: 0.35, size: 2.2 });
  emit(s, 'ring', best.pos, GRT_COLOR, { life: 0.35, size: best.radius * 2.6 });
  tally(s, 'wear');
  return false;
}

/* ── 고철 지뢰 ── */
export const BLAST_R = 90;
export const BLAST_BASE = 80;
export const BLAST_PER = 0.8;
export const BLAST_BOSS = 0.5;
/** 잔해에 적이 이만큼(몸 둘레 더하기) 다가오면 · 이만큼 뒤에 터진다 */
export const MINE_TRIGGER = 45;
export const MINE_FUSE = 0.6;

/** 잔해 하나가 터지는 피해 */
export function blastDamage(defId: string): number {
  return Math.round(BLAST_BASE + (unitById.get(defId)?.cost.alloy ?? 0) * BLAST_PER);
}

/** 잔해를 터뜨린다 */
export function blastWrecks(s: BattleState, ctx: BattleCtx, picked: Array<{ defId: string; pos: Vec2 }>): void {
  for (const w of picked) {
    damageArea(s, ctx, 'player', w.pos, BLAST_R, blastDamage(w.defId), 0.5, null, 2, BLAST_BOSS);
    emit(s, 'flash', w.pos, '#fff0c8', { life: 0.12, size: BLAST_R * 0.5 });
    emit(s, 'ring', w.pos, GRT_COLOR, { life: 0.45, size: BLAST_R * 2 });
    emit(s, 'ember', w.pos, GRT_COLOR, { count: 8, speed: 170, life: 0.6, size: 3 });
    emit(s, 'debris', w.pos, '#6e604c', { count: 7, speed: 200, life: 0.8, size: 3 });
    emit(s, 'smoke', w.pos, '#3c342c', { count: 3, speed: 50, life: 1.2, size: 16, drag: 1.2 });
  }
  if (picked.length) { sound(s, picked.length >= 3 ? 'boomBig' : 'boomSmall', picked[0].pos); s.shake = Math.min(1, s.shake + 0.06 + picked.length * 0.03); }
  tally(s, 'blast', picked.length);
}

type Wreck = { defId: string; pos: Vec2; at: number; rise?: number; boom?: number };
/** 매 틱 (재조립 장치 갱신): 적이 다가온 잔해에 불이 붙고, MINE_FUSE 초 뒤 터진다. 터진 잔해는 사라진다 */
export function mineWrecks(s: BattleState, ctx: BattleCtx, wrecks: Wreck[], dt: number): Wreck[] {
  if (Math.floor(s.time * 5) !== Math.floor((s.time - dt) * 5)) {
    for (const w of wrecks) {
      if (w.boom !== undefined) continue;
      for (const e of s.units) {
        if (e.side !== 'enemy' || e.hp <= 0) continue;
        if ((e.pos.x - w.pos.x) ** 2 + (e.pos.y - w.pos.y) ** 2 > (MINE_TRIGGER + e.radius) ** 2) continue;
        w.boom = s.time + MINE_FUSE;
        emit(s, 'spark', w.pos, '#ffe28a', { count: 5, speed: 70, life: 0.3, size: 2 });
        break;
      }
    }
  }
  const due = wrecks.filter((w) => w.boom !== undefined && w.boom <= s.time);
  if (!due.length) return wrecks;
  blastWrecks(s, ctx, due);
  return wrecks.filter((w) => !due.includes(w));
}

/* ── 재기동 ── */
export const RISE_DELAY = 5;
export const RISE_HP = 0.3;
export const RISE_RECHARGE = 2;

/** leaveWreck: 이 잔해가 언제 일어설지 (일어서지 않으면 undefined) */
export function riseAt(s: BattleState, u: UnitState, who: MechanicOwner): number | undefined {
  if (grtDocOf(s, who) !== 'rise' || u.grtRisen || u.expireAt !== undefined) return undefined;
  return s.time + RISE_DELAY;
}

/** 매 틱 (재조립 장치 갱신): 때가 된 잔해를 일으킨다 */
export function riseWrecks(s: BattleState, who: MechanicOwner, wrecks: Wreck[]): Wreck[] {
  if (!wrecks.some((w) => w.rise !== undefined && w.rise <= s.time)) return wrecks;
  const keep: typeof wrecks = [];
  for (const w of wrecks) {
    if (w.rise === undefined || w.rise > s.time) { keep.push(w); continue; }
    const u = spawnUnit(s, w.defId, 'player', who, w.pos);
    if (!u) continue;
    u.grtRisen = true;
    u.hp = u.stats.maxHp * RISE_HP;
    emit(s, 'spark', w.pos, GRT_COLOR, { count: 10, speed: 120, life: 0.45, size: 2.6, drag: 2 });
    emit(s, 'ring', w.pos, GRT_COLOR, { life: 0.5, size: u.radius * 3 });
    emit(s, 'smoke', w.pos, '#5b5650', { count: 2, speed: 30, life: 0.9, size: 9, drag: 1.2 });
    tally(s, 'rise');
  }
  return keep;
}

/** 재조립 충전 시간 배율 */
export function grtRechargeMul(s: BattleState, who: MechanicOwner): number {
  return grtDocOf(s, who) === 'rise' ? RISE_RECHARGE : 1;
}
