/**
 * 원작에서 지휘만 하고 싸움터에 나서지 않던 사령관에게 아레나용 병력 정의를 만들어 준다.
 * 이 파일은 아레나에서만 불러오므로 본편의 병력 목록에는 아무것도 더해지지 않는다.
 */
import { unitById } from '../data/registry';
import { HEROES } from './heroes';

for (const h of Object.values(HEROES)) {
  if (!h.born || unitById.has(h.unitId)) continue;
  const base = unitById.get(h.melee ? 'hlv_hero' : 'tr_hero')!;
  unitById.set(h.unitId, {
    ...base, id: h.unitId, name: h.name,
    projectile: !h.melee ? { style: h.born.style, speed: h.born.speed, color: h.color, trailLength: h.born.trail ?? 10 } : { ...base.projectile, color: h.color },
  });
}
