/** 우리 편 신호: 내가 단추를 누르면 컴퓨터 동료 둘이 잠시 그 뜻에 따른다. 목숨이 위태로우면 먼저 물러난다 */
import type { Vec2 } from '../engine/types';
import { josa } from '../engine/josa';
import { CAMPS, MAP_H, MAP_W, laneY, roadOf } from './map';
import { cue } from './audio';
import { bodyOf, say, type ArenaState, type HeroSt } from './rules';

export type SignalKind = 'here' | 'gather' | 'push' | 'back' | 'giant';
export interface Order { kind: SignalKind; at: number; until: number; pos: Vec2; road: number; /** 따르기로 한 영웅 id */ who: number[] }

/** name 단추 이름 · note 동료가 실제로 하는 일 (ai.ts 의 obey, 펼친 단추의 이름 아래에 뜬다) · key 글쇠 · word 동료 머리 위에 뜨는 말 · sec 이어지는 시간 */
export const SIGNALS: Record<SignalKind, { name: string; key: string; note: string; word: string; sec: number }> = {
  here: { name: '여기로', key: 'G', note: '고른 자리로 가서 지킵니다', word: '가는 중', sec: 18 },
  gather: { name: '모이자', key: 'Z', note: '내 곁에 모여 함께 싸웁니다', word: '모이는 중', sec: 14 },
  push: { name: '밀자', key: 'X', note: '내 길에서 더 과감하게 싸웁니다', word: '미는 중', sec: 25 },
  back: { name: '물러나자', key: 'C', note: '싸우지 않고 우리 포탑 뒤로 갑니다', word: '물러나는 중', sec: 7 },
  giant: { name: '거수 잡자', key: 'V', note: '대턱 거수를 함께 사냥합니다', word: '거수 사냥', sec: 35 },
};
export const SIGNAL_KEYS = Object.keys(SIGNALS) as SignalKind[];
/** 신호를 다시 보내기까지 (초) */
export const SIGNAL_CD = 3;
/** 이보다 체력이 낮은 동료는 따르지 못한다 */
const FIT = 0.35;

/** 「여기로」 자리에 이만큼 다가서면 다 온 것이다 */
export const HERE_R = 150;

const giantUp = (a: ArenaState): number => CAMPS.findIndex((c, i) => c.kind === 'giant' && a.camps[i].left > 0);

/** 신호를 보낸다. at 은 「여기로」가 가리킨 자리. 못 보냈으면 false (방금 보냈거나 판이 끝났을 때) */
export function signal(a: ArenaState, kind: SignalKind, at?: Vec2): boolean {
  const t = a.b.time, me = a.heroes[0], S = SIGNALS[kind];
  if (a.winner || t - (a.order?.at ?? -99) < SIGNAL_CD) return false;
  if (kind === 'here' && !at) return false;
  const u = bodyOf(a, me), mates = a.heroes.filter((h) => h.side === me.side && h !== me && h.ai);
  if (!mates.length) return false;
  if (kind === 'giant' && giantUp(a) < 0) { a.order = { kind, at: t, until: t, pos: { x: 0, y: 0 }, road: 0, who: [] }; say(a, a.gate && a.gate.kind !== 'giant' ? '이 관문에는 대턱 거수가 나오지 않습니다' : '거수가 아직 나오지 않았습니다', null); return false; }
  if (!u && (kind === 'gather' || kind === 'push')) { say(a, '쓰러져 있을 때는 여기로, 물러나자, 거수 신호만 보낼 수 있습니다', null); return false; }
  const able = mates.filter((h) => { const v = bodyOf(a, h); return v && (kind === 'back' || v.hp > v.stats.maxHp * FIT); });
  const spot = kind === 'here' ? { x: Math.min(MAP_W - 40, Math.max(40, at!.x)), y: Math.min(MAP_H - 40, Math.max(40, at!.y)) } : null, camp = spot ? CAMPS.findIndex((c, i) => a.camps[i].left > 0 && Math.hypot(c.pos.x - spot.x, c.pos.y - spot.y) < HERE_R) : -1;
  a.order = { kind, at: t, until: t + S.sec, pos: { ...(spot ?? u?.pos ?? CAMPS[Math.max(0, giantUp(a))].pos) }, road: u ? roadOf(u.pos) : 0, who: able.map((h) => h.id) };
  for (const h of able) { h.brain.think = 0; h.recallAt = 0; if (kind === 'giant') h.brain.hunt = giantUp(a); if (spot) h.brain.hunt = camp < 0 ? null : camp; }
  say(a, `${S.name}!`, me.side);
  for (const h of mates) if (!able.includes(h)) say(a, `${josa(h.def.name, '은/는')} ${bodyOf(a, h) ? '체력이 낮아' : '쓰러져 있어'} 못 갑니다`, null);
  cue(a, 'signal');
  return true;
}

/** 이 영웅이 지금 따르는 신호 */
export function orderFor(a: ArenaState, h: HeroSt): Order | null {
  const o = a.order; if (!o || a.b.time >= o.until || !o.who.includes(h.id)) return null;
  const u = bodyOf(a, h); if (!u || (o.kind !== 'back' && u.hp < u.stats.maxHp * 0.25)) { o.who = o.who.filter((x) => x !== h.id); return null; } // 위태로우면 신호를 놓는다
  if (o.kind === 'giant' && giantUp(a) < 0) return null;
  return o;
}
/** 모일 자리: 내가 살아 있으면 지금 내가 있는 곳, 쓰러졌으면 신호를 보낸 곳 */
export const gatherAt = (a: ArenaState, o: Order): Vec2 => bodyOf(a, a.heroes[0])?.pos ?? o.pos;
export const rallyY = (o: Order, x: number): number => laneY(o.road, x);
