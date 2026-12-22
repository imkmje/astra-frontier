/* 5.46.1 걸어 다니는 고목: 총 쏘는 공용 동작 대신 제 팔로 앞을 후려친다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS } from '../src/render3d/models/ruen';
import { ATTACK_POSE, ATTACK_STEPS, IDLE_POSE, IDLE_STEPS, WALK_FRAMES } from '../src/render3d/frontierModels';
import { ATTACK_DUR, ATTACK_UNITS, IDLE_UNITS } from '../src/render3d/knightModel';
import { genMotionOf } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

const points = (ph: number) => {
  const g = MODELS.ru_ancient(ph), out: THREE.Vector3[] = []; g.updateMatrixWorld(true);
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  return out;
};
const step = (i: number) => points(ATTACK_POSE + i / ATTACK_STEPS);
const maxX = (v: THREE.Vector3[]) => Math.max(...v.map((p) => p.x)), maxY = (v: THREE.Vector3[]) => Math.max(...v.map((p) => p.y)), minY = (v: THREE.Vector3[]) => Math.min(...v.map((p) => p.y));

describe('걸어 다니는 고목의 후려치기', () => {
  it('공용 사격 동작을 쓰지 않고 제 공격·숨쉬기 자세를 쓴다', () => {
    expect(ATTACK_UNITS.has('ru_ancient') && IDLE_UNITS.has('ru_ancient')).toBe(true);
    expect(genMotionOf('walker', 'ru_ancient')).toBe(0);
    expect(ATTACK_DUR.ru_ancient).toBeLessThan(unitById.get('ru_ancient')!.stats.attackCooldown);
  });
  it('팔을 높이 감았다가 맞는 순간 앞으로 가장 멀리 뻗고, 발은 땅에 붙어 있다', () => {
    const rest = points(-1), wind = step(0), hit = step(2);
    expect(maxY(wind)).toBeGreaterThan(maxY(rest) + 0.03); // 손이 머리 위 잎보다 높다
    expect(maxX(hit)).toBeGreaterThan(maxX(rest) + 0.4);
    expect(maxX(hit)).toBeGreaterThan(maxX(wind) + 0.4);
    for (let i = 0; i < ATTACK_STEPS; i++) expect(Math.abs(minY(step(i)) - minY(rest))).toBeLessThan(0.03);
  });
  it('모든 자세의 점 수가 같아 부드럽게 섞인다', () => {
    const n = points(-1).length;
    for (let i = 0; i < WALK_FRAMES; i++) expect(points(i / WALK_FRAMES)).toHaveLength(n);
    for (let i = 0; i < ATTACK_STEPS; i++) expect(step(i)).toHaveLength(n);
    for (let i = 0; i < IDLE_STEPS; i++) expect(points(IDLE_POSE + i / IDLE_STEPS)).toHaveLength(n);
  });
});
