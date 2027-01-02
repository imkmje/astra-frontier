/** 연습 판: 허수아비를 세워 두고 스킬과 아이템을 마음껏 시험한다. 전적에는 남지 않는다 */
import type { UnitState, Vec2 } from '../engine/types';
import { calm as soothe, feared } from './dread';
import { clearHatch, rinse, tauntOf } from './hatch';
import { cleanse } from './elements';
import { clearOutpost } from './outpost';
import { clearRelic, unblight } from './relic';
import { clearTide } from './tide';
import { clearOrbit, unecho } from './orbit';
import { clearRove } from './rove';
import { clearTrek } from './trek';
import { clearVigil, wakeUp } from './vigil';
import { clearMuster } from './muster';
import { clearErrand } from './errand';
import { clearFate } from './fate';
import { clearAnnal } from './annal';
import { clearFront, dropRocks } from './front';
import { clearRow } from './row';
import { clearSurge } from './surge';
import { clearBolt, dropRods } from './bolt';
import { clearDusk } from './dusk';
import { clearTow, pullStakes } from './tow';
import { clearGust } from './gust';
import { clearHunt } from './hunt';
import { clearBound } from './bound';
import { MAX_LEVEL } from './heroes';
import { HAVEN_POS, MAP } from './map';
import { bodyOf, give, heroOf, xpNeed, type ArenaState, type HeroSt } from './rules';

export interface Drill {
  /** 스킬 대기 시간 없음 · 쓰러지지 않음 · 적이 맞서 싸움 · 우리 편도 싸움 · 병사가 나옴 */
  free: boolean; tough: boolean; fight: boolean; mates: boolean; waves: boolean;
  /** 이어진 싸움에서 적 영웅에게 준 피해. 3초 동안 안 때리면 다음에 새로 센다 */
  sum: number; from: number; last: number; was: number;
  /** 영웅 id → 이미 자리를 잡아 준 몸 */
  placed: Map<number, number>;
  /** 영웅 id → 마지막으로 씻어 준 때의 '맞은 시각'. 한 번 맞은 뒤에는 한 번만 씻는다 */
  washed: Map<number, number>;
}
export type DrillSwitch = 'free' | 'tough' | 'fight' | 'mates' | 'waves';
/** 허수아비가 서는 자리 (두 바깥 포탑이 모두 닿지 않는 한복판)와 내가 서는 자리 */
export const DUMMY_AT: Vec2[] = [{ x: 1985, y: 500 }, { x: 2065, y: 410 }, { x: 2065, y: 590 }];
export const DRILL_AT: Vec2 = { x: 1800, y: 500 };
/** 스텔라 브리지는 그 자리가 허공 곁이라 윗길로 올리고, 솔리스 스퀘어는 큰길 높이에 맞춘다 */
const here = (p: Vec2): Vec2 => (MAP.skyway ? { x: p.x, y: p.y - 100 } : MAP.mirrors ? { x: p.x, y: p.y + MAP.mid - 500 } : p);
/** 되살아나기까지 · 안 맞은 뒤 체력을 채우기까지 · 걸린 상태를 씻기까지 (가장 긴 상태가 6초라 그보다 길게 둔다) */
const BACK = 2, REST = 3, RINSE = 8;
/** '스킬 대기 없음'이어도 이만큼은 쉰다: 소환 스킬을 연달아 눌러 병력이 끝없이 불어나지 않게 */
export const FREE_CD = 0.3;

export const newDrill = (): Drill => ({ free: false, tough: true, fight: false, mates: false, waves: false, sum: 0, from: 0, last: -99, was: 0, placed: new Map(), washed: new Map() });
/** 가만히 서 있는 허수아비인가 */
export const isDummy = (a: ArenaState, h: HeroSt): boolean => !!a.drill && !a.drill.fight && h.side === 'enemy';
/** 이어진 싸움의 피해와 초당 피해 */
export const drillRate = (d: Drill): { sum: number; rate: number } => ({ sum: Math.round(d.sum), rate: Math.round(d.sum / Math.max(1, d.last - d.from)) });

/** 공포·냉기·화상 따위를 모두 씻고, 그 영웅이 세워 둔 방벽과 포탑도 거둔다 */
const calm = (a: ArenaState, u: UnitState): void => {
  { const o = heroOf(a, u); if (o) { clearOrbit(a, o); clearRove(a, o); clearTrek(a, o); clearVigil(a, o); clearMuster(a, o); clearErrand(a, o); clearFate(a, o); clearHunt(a, o); clearBound(a, o); clearDusk(a, o); clearTow(a, o); pullStakes(a, o); clearGust(a, o); clearAnnal(a, o); clearFront(a, o); dropRocks(a, o); clearRow(a, o); clearSurge(a, o); clearBolt(a, o); dropRods(a, o); } unecho(a, u); wakeUp(a, u); }
  soothe(a, u); cleanse(a, u); const h = heroOf(a, u); rinse(a, u); unblight(a, u); if (h) { clearOutpost(a, h); clearHatch(a, h); clearRelic(a, h); clearTide(a, h); } };
const put = (u: UnitState, p: Vec2) => { u.pos.x = p.x; u.pos.y = p.y; u.vel.x = u.vel.y = 0; };
const spotOf = (a: ArenaState, h: HeroSt): Vec2 => here(DUMMY_AT[a.heroes.filter((x) => x.side === 'enemy').indexOf(h)]);

export function flip(a: ArenaState, k: DrillSwitch): void {
  const d = a.drill; if (!d) return;
  d[k] = !d[k];
  if (k === 'waves' && d.waves) a.nextWave = a.b.time + 1;
  if (k === 'fight' || k === 'mates') for (const h of a.heroes) if (!h.me && h.side === (k === 'fight' ? 'enemy' : 'player')) { h.ai = d[k]; h.move = { x: 0, y: 0 }; h.attack = false; h.focus = null; h.recallAt = 0; }
  // 끄면 우리 편은 본진으로, 적은 허수아비 자리로 돌아가 체력을 채운다
  if (k === 'mates' && !d.mates) a.heroes.filter((h) => h.side === 'player').forEach((h, n) => { const u = bodyOf(a, h); if (u && !h.me) { put(u, { x: HAVEN_POS.player.x + 35, y: HAVEN_POS.player.y + (n - 1) * 90 }); u.hp = u.stats.maxHp; calm(a, u); } });
  if (k === 'fight' && !d.fight) for (const h of a.heroes) { const u = bodyOf(a, h); if (u && h.side === 'enemy') { put(u, spotOf(a, h)); u.hp = u.stats.maxHp; calm(a, u); } }
}
export function levelUp(a: ArenaState, to: 'one' | 'max'): void {
  const h = a.heroes[0]; if (!a.drill) return;
  for (let n = 0; n < (to === 'max' ? MAX_LEVEL : 1) && h.level < MAX_LEVEL; n++) give(a, h, xpNeed(h.level) - h.xp, 0);
}
export const richer = (a: ArenaState): void => { if (a.drill) give(a, a.heroes[0], 0, 3000); };
/** 허수아비 앞으로 */
export function toDummies(a: ArenaState): void { const h = a.heroes[0], u = bodyOf(a, h); if (a.drill && u) { h.recallAt = 0; calm(a, u); put(u, here(DRILL_AT)); } }

export function drillStep(a: ArenaState): void {
  const d = a.drill, t = a.b.time, me = a.heroes[0]; if (!d) return;
  if (d.free) me.cds = me.cds.map((c) => Math.min(c, FREE_CD)) as HeroSt['cds'];
  for (const h of a.heroes) {
    const u = bodyOf(a, h);
    if (!u) { if (h.uid === null && (h.me || isDummy(a, h))) h.respawnAt = Math.min(h.respawnAt, t + BACK); continue; }
    if (d.placed.get(h.id) !== u.uid) { d.placed.set(h.id, u.uid); if (h.me) put(u, here(DRILL_AT)); else if (isDummy(a, h)) { put(u, spotOf(a, h)); u.facing = u.turretAngle = Math.PI; } }
    if (!isDummy(a, h) || t - h.lastHurt < REST) continue;
    // 한동안 맞지 않은 허수아비는 제자리로 돌아가 체력을 채운다.
    // 상태를 씻는 것은 맞은 뒤 한 번뿐이다: 그 뒤에 피해 없이 걸린 것(포자 속의 잠식, 공포, 분석)은 설명에 적힌 시간만큼 남아야 시험해 볼 수 있다
    u.hp = u.stats.maxHp; if (t - h.lastHurt >= RINSE && d.washed.get(h.id) !== h.lastHurt) { d.washed.set(h.id, h.lastHurt); calm(a, u); }
    const p = spotOf(a, h); if (Math.hypot(u.pos.x - p.x, u.pos.y - p.y) > 6 && !feared(a, u) && !tauntOf(a, u)) put(u, p); u.facing = u.turretAngle = Math.PI;
  }
  if (me.dealt > d.was) { if (t - d.last > REST) { d.sum = 0; d.from = t; } d.sum += me.dealt - d.was; d.last = t; }
  d.was = me.dealt;
}
