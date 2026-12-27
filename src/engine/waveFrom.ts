/**
 * 5.167 공세가 실제로 나타나는 자리. 땅속 길(tunnelId)로 오는 공세는 출발점이 아니라 솟는 입구를 가리킨다.
 * 예고 창·화면 가장자리 표시·지도·무전이 모두 이것을 쓴다.
 */
import type { BattleCtx } from './combat';
import type { MapPointDef, Vec2, WaveDef } from './types';

type Dir = NonNullable<MapPointDef['direction']>;
const EIGHT: Dir[] = ['east', 'southEast', 'south', 'southWest', 'west', 'northWest', 'north', 'northEast'];

export interface WaveFrom { pos: Vec2 | null; direction: MapPointDef['direction']; under: boolean }

export function waveFrom(ctx: BattleCtx, w: WaveDef): WaveFrom {
  const p = ctx.pointDefs.get(w.spawnPointId);
  const exit = w.tunnelId ? ctx.mission.tunnels?.find((t) => t.id === w.tunnelId)?.b : undefined;
  if (!exit) return { pos: p?.pos ?? null, direction: p?.direction, under: false };
  const base = ctx.mission.map.points.find((q) => q.kind === 'playerBase')?.pos ?? { x: ctx.mission.map.width / 2, y: ctx.mission.map.height / 2 };
  const k = Math.round(Math.atan2(exit.y - base.y, exit.x - base.x) / (Math.PI / 4));
  return { pos: exit, direction: EIGHT[(k + 8) % 8], under: true };
}
