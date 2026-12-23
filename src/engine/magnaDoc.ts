/**
 * 마그나 교리 (플레이어 주력만, AI 아군 마그나는 기본 패시브 「고물상 장부」).
 * 기본 패시브는 수정자(체력 +6%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 거대 자석이 하는 일을 바꾼다 (mechanics.fireMagnet).
 * - 고철 요새 (mag_docHaul): 자석이 세운 포탑·벽이 무너지지 않고 부서질 때까지 남는다(noExpire). 한 번에 FORT_MAX 개까지,
 *   넘으면 가장 오래된 것부터 무너진다. 대신 적 중장갑을 끌어오지 않는다.
 * - 끌어모으기 (mag_docForge): 자석이 아무것도 세우지 않는 대신 둘레(pullRadius + PULL_MORE)의 적을 모두(보스·시설·열차 제외)
 *   가운데로 끌어와 묶고, PULL_BASE + 빨아들인 쇳덩이 무게 × PULL_PER(최대 PULL_CAP) 피해. 충전 PULL_RECHARGE 배.
 * - 거인 조립 (mag_docMagnet): 자석이 포탑·벽 대신 고철 거인(mag_golem)을 GOLEM_BASE + 쇳덩이 무게 GOLEM_PER 마다 하나(최대 GOLEM_MAX)
 *   세운다. 거인은 체력 GOLEM_HP 로 서서 GOLEM_LIFE 초 싸우고 무너진다. 대신 고물 게가 5기 모여도 합쳐지지 않고, 충전이 GOLEM_RECHARGE 배 느리다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit } from './combat';
import { plainMech } from './docMastery';
import { emit } from './fx';
import { spawnUnit } from './spawn';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';

export const DOC_FORT = 'mag_docHaul';
export const DOC_PULL = 'mag_docForge';
export const DOC_GOLEM = 'mag_docMagnet';
const COLOR = '#ffcf5a';

export type MagDoc = 'fort' | 'pull' | 'golem';
const DOC_OF: Record<string, MagDoc> = { [DOC_FORT]: 'fort', [DOC_PULL]: 'pull', [DOC_GOLEM]: 'golem' };
/** 지금 끼운 마그나 교리 (주력이 마그나가 아니거나 기본 패시브면 null) */
export function magDoctrine(s: BattleState): MagDoc | null {
  return s.loadout.mainCommanderId === 'magna' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const magDocOf = (s: BattleState, who: MechanicOwner): MagDoc | null => (who === 'player' ? magDoctrine(s) : null);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 고철 요새 ── */
export const FORT_MAX = 6;
/** 숙련 「고철 산」이 늘려 준 시설 수 (3점마다 1). 교리마다 다르게 쓴다 */
export const scrapMountain = (maxBuilds: number): number => Math.max(0, maxBuilds - (plainMech('magna', 'magnet')?.maxBuilds ?? maxBuilds));

/** fireMagnet 에서 세운 시설마다: 무너지지 않게 하고, 넘치면 가장 오래된 것을 무너뜨린다 */
export function fortify(s: BattleState, u: UnitState, more = 0): void {
  u.noExpire = true;
  const forts = s.units.filter((x) => x.noExpire && x.hp > 0 && x.controller === u.controller).sort((a, b) => a.spawnedAt - b.spawnedAt || a.uid - b.uid);
  for (let i = 0; i < forts.length - FORT_MAX - more; i++) {
    forts[i].hp = 0;
    emit(s, 'smoke', forts[i].pos, '#5a4a3a', { count: 5, speed: 50, life: 1.1, size: forts[i].radius, drag: 1 });
    emit(s, 'debris', forts[i].pos, '#8a7a62', { count: 5, speed: 90, life: 0.6, size: 2.5 });
  }
  tally(s, 'fort');
}

/* ── 끌어모으기 ── */
export const PULL_MORE = 40;
export const PULL_DIST = 170;
export const PULL_STUN = 1.5;
export const PULL_BASE = 40;
export const PULL_PER = 8;
export const PULL_CAP = 160;
export const PULL_RECHARGE = 0.7;

/** 끌어모으기로 끌려오는 적: 보스·시설·열차가 아닌 모든 적 */
export function pullAllTargets(s: BattleState, pos: Vec2, radius: number): UnitState[] {
  const r2 = radius * radius;
  return s.units.filter((u) => {
    if (u.side !== 'enemy' || u.hp <= 0 || (u.pos.x - pos.x) ** 2 + (u.pos.y - pos.y) ** 2 > r2) return false;
    const def = unitById.get(u.defId);
    return !!def && def.stats.moveSpeed > 0 && !def.tags.some((t) => t === 'boss' || t === 'structure' || t === 'train');
  });
}

/** 끌려온 적에게 주는 피해 */
/** 「고철 산」 한 단(3점)마다 끌어모으기 피해가 이만큼 는다 */
export const PULL_MASTERY = 0.12;
export function pullDamage(scrap: number, more = 0): number {
  return (PULL_BASE + Math.min(PULL_CAP, scrap * PULL_PER)) * (1 + PULL_MASTERY * more);
}

/** fireMagnet 끝에서: 끌려온 적 피해 */
export function pullHurt(s: BattleState, ctx: BattleCtx, pulled: UnitState[], scrap: number, more = 0): void {
  const dmg = pullDamage(scrap, more);
  for (const u of pulled) {
    damageUnit(s, ctx, u, dmg, null, 3);
    emit(s, 'spark', u.pos, COLOR, { count: 3, speed: 80, life: 0.3, size: 2 });
  }
  tally(s, 'pulled', pulled.length);
}

/* ── 거인 조립 ── */
export const GOLEM_ID = 'mag_golem';
export const GOLEM_BASE = 1;
export const GOLEM_PER = 12;
export const GOLEM_MAX = 2;
/** 자석 충전이 이만큼 느리다 */
export const GOLEM_RECHARGE = 1.2;
export const GOLEM_LIFE = 15;
/** 「고철 산」 한 단(3점)마다 거인이 이만큼 더 버틴다 (초) */
export const GOLEM_MASTERY = 2;
/** 세운 거인의 처음 체력 (최대 체력 비율) */
export const GOLEM_HP = 0.7;

export function golemCount(scrap: number): number {
  return Math.min(GOLEM_MAX, GOLEM_BASE + Math.floor(scrap / GOLEM_PER));
}

/** fireMagnet 의 포탑·벽 대신: 고철 거인을 세운다 (blocked 는 막힌 땅인가) */
export function buildGolems(s: BattleState, pos: Vec2, scrap: number, face: number, who: MechanicOwner, blocked: (p: Vec2) => boolean, more = 0): number {
  const n = golemCount(scrap);
  let built = 0;
  for (let i = 0; i < n; i++) {
    const a = face + Math.PI / 2 + i * Math.PI;
    const d = n === 1 ? 0 : 50;
    const at = { x: pos.x + Math.cos(a) * d, y: pos.y + Math.sin(a) * d };
    if (blocked(at)) continue;
    const g = spawnUnit(s, GOLEM_ID, 'player', who, at);
    if (!g) continue;
    g.expireAt = s.time + GOLEM_LIFE + GOLEM_MASTERY * more;
    g.hp = g.stats.maxHp * GOLEM_HP;
    g.facing = face;
    built++;
    emit(s, 'smoke', at, '#5a4a3a', { count: 8, speed: 70, life: 1.2, size: g.radius, drag: 1 });
    emit(s, 'debris', at, '#8a7a62', { count: 8, speed: 120, life: 0.6, size: 3 });
    emit(s, 'ring', at, COLOR, { life: 0.7, size: g.radius * 4 });
  }
  tally(s, 'golem', built);
  return built;
}

/** updateMerges: 거인 조립 교리면 내 고물 게는 합쳐지지 않는다 */
export function mergeBlocked(s: BattleState, u: UnitState): boolean {
  return u.controller === 'player' && magDoctrine(s) === 'golem';
}

/** 자석 충전 시간 배율 */
export function magRechargeMul(s: BattleState, who: MechanicOwner): number {
  const d = magDocOf(s, who);
  return d === 'pull' ? PULL_RECHARGE : d === 'golem' ? GOLEM_RECHARGE : 1;
}
