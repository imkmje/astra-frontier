/**
 * 1.32.0 에 더한 완성품 여섯이 하는 일: 쫓는 칼날, 긴 조준경, 마르지 않는 샘, 사슬 추, 끓는 보일러, 두 번째 심장.
 * 수치는 items.ts 의 GIFT, 여기서는 언제 일어나는지만 정한다. 모두 저절로 일어나고 누르는 단추가 없다. 상태에는 수와 글자만 둔다 (이어하기).
 * 「누가 회복시켰나, 누가 묶었나」는 지금 손쓰는 영웅(diary.ts hand)을 보고 안다.
 */
import { emit } from '../engine/fx';
import type { UnitState } from '../engine/types';
import { art, doing, enter, hand } from './diary';
import { GIFT } from './items';
import { bodyOf, boost, d2, guarded, hurt, inSky, kindOf, preyOf, type ArenaState, type HeroSt, type HitFrom, type UnitInfo } from './rules';
import { away } from './phase';

const owns = (h: HeroSt | null | undefined, id: string): boolean => !!h && h.items.includes(id);
const holder = (a: ArenaState): HeroSt | null => { const n = hand(); return n === null ? null : a.heroes[n] ?? null; };

/* ───────────── 마르지 않는 샘 ───────────── */

/** 지금 손쓰는 영웅이 이 몸에 주는 회복과 보호막의 배수. 우리 편 영웅에게 줄 때만 는다 */
export function giftMul(a: ArenaState, u: UnitState): number {
  const h = holder(a); return h && h.side === u.side && owns(h, 'wellspring') && a.info.get(u.uid)?.kind === 'hero' ? 1 + GIFT.gift : 1;
}

/* ───────────── 사슬 추 ───────────── */

/** 사슬 추에 걸려 피해를 더 입는 중인가 */
export const chained = (a: ArenaState, i: UnitInfo | undefined): boolean => a.b.time < (i?.chainUntil ?? 0);
/** 느려지게 하거나 묶었다 (slow·stun·root·fear 가 부른다). 여럿이 걸어도 겹치지 않고 시간만 다시 잡힌다 */
export function chain(a: ArenaState, u: UnitState): void {
  const h = holder(a), i = a.info.get(u.uid); if (!h || h.side === u.side || i?.kind !== 'hero' || u.hp <= 0 || !owns(h, 'chainweight')) return;
  if (!chained(a, i)) emit(a.b, 'ring', u.pos, '#7fb4ff', { life: 0.45, size: 58 }); i.chainUntil = a.b.time + GIFT.chain.sec;
}

/* ───────────── 긴 조준경 ───────────── */

/** 평타의 배수: 제 사거리의 끝 가까이에 있는 적. 사거리가 짧은 영웅과 건물에는 없다 */
export function farShot(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState): number {
  const R = u.stats.attackRange, k = kindOf(a, t); if (!owns(h, 'longscope') || R < GIFT.far.least || k === 'tower' || k === 'core') return 1;
  if (d2(u.pos, t.pos) < (R * GIFT.far.from + u.radius + t.radius) ** 2) return 1;
  emit(a.b, 'spark', t.pos, '#ff8f7a', { count: 3, speed: 90, life: 0.25, size: 2.4 }); return 1 + GIFT.far.more;
}

/* ───────────── 쫓는 칼날 ───────────── */

/** 적 영웅이 쓰러졌다: 쓰러뜨리거나 도운 영웅의 발이 빨라지고 궁극기를 뺀 스킬이 일찍 돌아온다 */
export function chaseOn(a: ArenaState, v: HeroSt, ids: Iterable<number>): void {
  const was = art(); enter();
  for (const id of new Set(ids)) {
    const h = a.heroes[id], u = h && h.side !== v.side && owns(h, 'chaser') ? bodyOf(a, h) : null; if (!u) continue;
    boost(a, h, 'chaser', GIFT.chase.sec, { speed: GIFT.chase.speed }); for (let i = 0; i < 3; i++) h.cds[i] *= 1 - GIFT.chase.cut;
    emit(a.b, 'ring', u.pos, '#5fe3c4', { life: 0.5, size: 64 });
  }
  enter(was);
}

/* ───────────── 끓는 보일러 ───────────── */

/** 김을 뿜는 중인가: 마지막으로 싸운 뒤 calm 초 안. 하늘이나 다른 차원에 있을 때는 쉰다 */
export const steaming = (a: ArenaState, h: HeroSt, u: UnitState): boolean => owns(h, 'boiler') && a.b.time - (h.foughtAt ?? -99) < GIFT.steam.calm && !inSky(a, u) && !away(a, u) && !guarded(a, u);
/** 1초마다 둘레의 적에게 최대 체력에 따른 피해. 포탑은 이것으로 나를 노리지 않고, 잠든 괴수는 깨우지 않는다 */
export function steam(a: ArenaState, h: HeroSt, u: UnitState): void {
  const b = a.b, S = GIFT.steam; if (!owns(h, 'boiler') || b.time < (h.steamAt ?? 0) || !steaming(a, h, u)) return;
  h.steamAt = b.time + 1; const dmg = u.stats.maxHp * S.hp, was = art(); enter();
  for (const t of [...preyOf(a, h.side)]) {
    const i = a.info.get(t.uid)!, k = i.kind; if (k === 'tower' || k === 'core' || k === 'plant' || k === 'husk' || k === 'decor' || i.wall !== undefined || i.peg !== undefined || guarded(a, t) || k === 'beast' && i.rage == null || d2(t.pos, u.pos) > (S.r + t.radius) ** 2) continue;
    hurt(a, t, dmg, { hero: h.id, uid: h.uid, echo: true, sear: true, steam: true });
  }
  enter(was);
  // 흰 김이 바깥으로 번진다 (이그나의 불길은 붉고 땅에 남는다)
  for (let n = 0; n < 8; n++) { const w = n * Math.PI / 4 + b.time, l = S.r * (n % 2 ? 0.85 : 0.5); emit(b, 'smoke', { x: u.pos.x + Math.cos(w) * l, y: u.pos.y + Math.sin(w) * l }, '#dfe6ea', { count: 1, speed: 26, life: 0.8, size: 9, drag: 1.5 }); }
}

/* ───────────── 두 번째 심장 ───────────── */

/** 처형, 균열, 남의 쉼터에서 입는 피해는 버티지 못한다 */
const beyond = (from: HitFrom): boolean => !!from.burn || from.hero === null && from.uid === null;
/** 쓰러질 피해를 버틴다. 버텼으면 체력 1을 남기고 보호막을 두른다. 남은 피해는 이 한 번에 한해 사라진다 */
export function secondWind(a: ArenaState, h: HeroSt, u: UnitState, i: UnitInfo, from: HitFrom): boolean {
  const now = a.b.time; if (!owns(h, 'secondheart') || now < (h.heartAt ?? 0) || beyond(from)) return false;
  h.heartAt = now + GIFT.heart.wait; const hp = u.stats.maxHp * GIFT.heart.shield * doing(h.id, () => giftMul(a, u));
  i.cocoon = { hp, max: hp, at: now, until: now + GIFT.heart.sec, brace: true };
  emit(a.b, 'ring', u.pos, '#ffd98a', { life: 0.7, size: 76 }); emit(a.b, 'ember', u.pos, '#ffd98a', { count: 10, speed: 70, life: 0.8, size: 2.8 }); return true;
}

/* ───────────── 화면의 글 ───────────── */

/** 이름표 곁에 붙는 글 */
export function gearWord(a: ArenaState, h: HeroSt, u: UnitState): string {
  const i = a.info.get(u.uid), now = a.b.time, l: string[] = [];
  if (i?.cocoon?.brace && i.cocoon.hp > 0 && now < i.cocoon.until) l.push('두 번째 심장'); if (chained(a, i)) l.push('사슬 추'); if (h.boosts.some((x) => x.id === 'chaser' && x.until > now)) l.push('추격'); return l.join(' · ');
}
/** 이 물건이 다시 일어나기까지 남은 시간(초). 기다리는 중이 아니면 0. 가방 칸에 적는다 */
export const waitOf = (a: ArenaState, h: HeroSt, id: string | undefined): number => Math.max(0, Math.ceil((id === 'secondheart' ? h.heartAt ?? 0 : id === 'bulwark' ? h.wardAt : 0) - a.b.time));
