/** 5.138 부숴야 하는 목표물의 생김새 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { missions } from '../src/data/registry';
import { buildTarget } from '../src/render3d/field/targets';
import type { TargetLook } from '../src/engine/types';

const cores = missions.flatMap((m) => m.map.points.filter((p) => p.kind === 'core').map((p) => ({ m: m.id, p })));
describe('목표물 생김새', () => {
  it('부숴야 하는 목표물은 모두 이름에 맞는 모양이 있다 (진짜 전함인 「잔해 군단 핵심」만 예외)', () => {
    expect(cores.length).toBeGreaterThan(35);
    expect(cores.filter((c) => !c.p.look).map((c) => c.m)).toEqual(['mirrorTrial']);
    const want: Array<[RegExp, TargetLook[]]> = [[/알집|둥지/, ['hive', 'sac']], [/뿌리/, ['roots']], [/굴 입구/, ['burrow']], [/봉화탑/, ['beacon']], [/송신탑|증폭탑/, ['mast']], [/격납고/, ['hangar']], [/포대/, ['battery']], [/발전기|방벽$/, ['generator']], [/기관/, ['engine']], [/기지|요새|코어/, ['fort']]];
    for (const { m, p } of cores) for (const [re, looks] of want) if (p.look && re.test(p.label!)) { expect(looks, `${m} ${p.label}`).toContain(p.look); break; }
  });
  it('모양마다 크기가 자리 반지름에 맞고, 삼각형이 지나치게 많지 않으며, 깨진 점이 없다', () => {
    for (const look of ['hive', 'sac', 'roots', 'burrow', 'beacon', 'mast', 'hangar', 'battery', 'fort', 'generator', 'engine'] as const) {
      const k = buildTarget(look, 41); k.pose(3, 0.2);
      const b = new THREE.Box3().setFromObject(k.root), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
      expect(w, look).toBeGreaterThan(1.5); expect(w, look).toBeLessThan(2.8);
      expect(b.max.y, look).toBeGreaterThan(0.55); expect(b.max.y, look).toBeLessThan(2.8);
      let tri = 0; k.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const p = g.attributes.position; tri += (g.index?.count ?? p.count) / 3; for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) throw new Error(`${look} 깨진 점`); });
      expect(tri, look).toBeLessThan(12000);
    }
  });
});
