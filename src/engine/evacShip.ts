import type { MissionDef, Vec2 } from './types';

/**
 * 5.177 철수 작전의 수송선이 내려앉는 자리: 철수 지점 바로 바깥, 우리 기지 반대쪽. 화물칸 문은 철수 지점을 본다.
 * 굴로 빠져나가는 작전이나 철수가 없는 작전이면 null.
 */
export function evacShipSpot(mission: MissionDef): { index: number; pos: Vec2; ramp: Vec2; yaw: number } | null {
  const { objectives, map } = mission, index = objectives.findIndex((o) => o.type === 'escape'), ob = objectives[index];
  if (ob?.type !== 'escape' || ob.tunnel) return null;
  const { pos: z, radius } = ob.zone, base = map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: map.height / 2 };
  const a = Math.atan2(z.y - base.y, z.x - base.x), far = radius + 62;
  const pos = { x: Math.min(map.width - 90, z.x + Math.cos(a) * far), y: Math.min(map.height - 90, Math.max(90, z.y + Math.sin(a) * far)) };
  const yaw = Math.atan2(pos.y - z.y, pos.x - z.x);
  return { index, pos, yaw, ramp: { x: pos.x - Math.cos(yaw) * 85, y: pos.y - Math.sin(yaw) * 85 } };
}
