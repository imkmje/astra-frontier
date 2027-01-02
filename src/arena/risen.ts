/**
 * 일어서는 거수: 판이 길어진 뒤에 쓰러뜨린 대턱 거수는 쓰러뜨린 편으로 다시 일어나, 병사들과 함께 적 포탑으로 걸어간다.
 * 서로 쓰러뜨리기만 되풀이하는 긴 판에 길을 뚫어 주는 몫이다. 움직이고 싸우는 것은 공성병과 같고(sim.ts troopStep), 아래만 다르다.
 *  - 숲의 거수 자리에서 일어나므로 먼저 가까운 길로 내려온다
 *  - 영웅의 피해가 병사에게 더 들어가는 몫(troopCut)이 없고, 밀리거나 끌리지 않으며, 묶이는 시간이 짧다
 *  - 어느 영웅의 것도 아니라 「군락 점령」으로 빼앗을 수 없다
 */
import { emit, sound } from '../engine/fx';
import { clearLine, findPath, navOf } from '../engine/nav';
import type { Side, UnitState, Vec2 } from '../engine/types';
import { ARENA_MISSION, MAP_W, dirOf, laneY, roadOf } from './map';
import { josa } from '../engine/josa';
import { cue } from './audio';
import { BEASTS, addUnit, dist, say, type ArenaState, type UnitInfo } from './rules';

export const RISE = {
  /** 판이 이만큼(초) 지난 뒤에 쓰러뜨린 거수만 */ from: 720,
  /** 쓰러져 누워 있는 시간 · 몸을 일으키는 시간 */ wait: 1.9, sec: 1.8,
  armor: 40, speed: 74, /** 건물에 주는 피해의 배수 */ raze: 1.5, /** 묶이는 시간의 몫 */ stun: 0.5, xp: 90, gold: 120,
};
export interface Rising { side: Side; at: number; pos: Vec2; hp: number; atk: number }

/** 이제부터 잡는 거수는 일어서나. 관문과 연습 판에서는 일어서지 않는다 */
export const willRise = (a: ArenaState, t = a.b.time): boolean => !a.gate && !a.drill && t >= RISE.from;
export const isRisen = (i: UnitInfo | undefined): boolean => !!i?.risen;
export const stirring = (a: ArenaState, i: UnitInfo): boolean => !!i.risen && a.b.time < i.risen.at + RISE.sec;
/** 일어선 만큼 0~1 (그림) */
export const stirAt = (a: ArenaState, i: UnitInfo): number => (i.risen ? Math.min(1, (a.b.time - i.risen.at) / RISE.sec) : 1);

/** 거수가 쓰러졌다: 쓰러뜨린 편으로 일어설 차례를 적어 둔다 */
export function bury(a: ArenaState, t: UnitState, side: Side): void {
  if (willRise(a)) (a.rises ??= []).push({ side, at: a.b.time + RISE.wait, pos: { ...t.pos }, hp: t.stats.maxHp, atk: t.stats.attackDamage });
}
export function riseStep(a: ArenaState): void {
  if (!a.rises?.length || a.winner) return; const now = a.b.time;
  for (const r of a.rises) {
    if (now < r.at) continue; const B = BEASTS.giant, road = roadOf(r.pos);
    const u = addUnit(a, B.def, r.side, r.side === 'player' ? 'allyAI' : 'enemyAI', r.pos, { kind: 'siege', hero: null, armor: RISE.armor, xp: RISE.xp, gold: RISE.gold, splash: 0, lane: 0, road, risen: { at: now } }, { hp: r.hp, atk: r.atk, cd: B.cd, range: B.range, speed: RISE.speed, body: B.body });
    u.facing = u.turretAngle = r.side === 'player' ? 0 : Math.PI;
    const us = r.side === 'player', c = us ? '#58b7ff' : '#ff6a4d';
    say(a, `${josa(B.name, '이/가')} ${us ? '우리' : '적의'} 편으로 일어섰습니다. ${us ? '적' : '우리'} 포탑으로 걸어갑니다`, r.side); cue(a, 'giant', r.pos); sound(a.b, 'thrust', r.pos);
    emit(a.b, 'ring', r.pos, c, { life: 1, size: 200 }); emit(a.b, 'ember', r.pos, c, { count: 24, speed: 120, life: 1.3, size: 3.2 });
  }
  a.rises = a.rises.filter((r) => now < r.at);
}
/** 아직 길에 오르지 않았으면 갈 곳 쪽으로 (바위는 돌아간다). 길에 올랐으면 null: 병사처럼 길을 따라간다 */
export function toRoad(u: UnitState, i: UnitInfo): Vec2 | null {
  const road = i.road ?? 0; if (!i.risen || i.risen.on) return null;
  if (Math.abs(laneY(road, u.pos.x) - u.pos.y) < 50) { i.risen.on = true; return null; }
  const x = Math.max(300, Math.min(MAP_W - 300, MAP_W / 2 + dirOf(u.side) * 60)), to = { x, y: laneY(road, x) }, nav = navOf(ARENA_MISSION);
  const p = nav && !clearLine(nav, u.pos, to) ? findPath(nav, u.pos, to)?.find((v) => dist(v, u.pos) > 30) ?? to : to, l = dist(p, u.pos) || 1;
  return { x: (p.x - u.pos.x) / l, y: (p.y - u.pos.y) / l };
}
