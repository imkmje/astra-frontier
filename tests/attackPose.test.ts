/* 5.108.1 공격 자세를 지어 놓고도 등록하지 않아 화면에 안 나오는 병력이 없는지, 떠다니는 병력이 떨지 않는지 본다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ATTACK_UNITS } from '../src/render3d/knightModel';
import { classify, strideOf } from '../src/render3d/units3d';
import { unitById } from '../src/data/registry';

const MODS = import.meta.glob<{ MODELS: Record<string, (ph: number) => THREE.Group> }>('../src/render3d/models/{mos,sigur,muyoung,riko,rael,velken,lethe,meridia,nadir,hagen,viator,ivar,nubi,tamar,irma,rahun,dor,kaya,canon}.ts', { eager: true });
const points = (g: THREE.Object3D): number[] => {
  g.updateMatrixWorld(true); const out: number[] = [], v = new THREE.Vector3();
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z); } });
  return out;
};

describe('공격 자세 등록 (5.108.1)', () => {
  it('제 공격 자세가 있는 병력은 모두 등록돼 있고, 등록된 병력은 자세가 실제로 바뀐다', () => {
    const bad: string[] = [];
    for (const mod of Object.values(MODS)) for (const [id, fn] of Object.entries(mod.MODELS)) {
      if (!unitById.has(id)) continue;
      const a = points(fn(-1)), b = points(fn(3.34));
      expect(b.length, id).toBe(a.length);
      let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
      if (d > 0.05 !== ATTACK_UNITS.has(id)) bad.push(`${id} 자세 차이 ${d.toFixed(2)} · 등록 ${ATTACK_UNITS.has(id)}`);
    }
    expect(bad).toEqual([]);
  });
  it('떠서 가는 보병은 일렁임이 1초에 두 번을 넘지 않는다', () => {
    const bad: string[] = [];
    for (const [id, def] of unitById) {
      const { kind } = classify(def); if (kind !== 'soldier' || def.visual.locomotion !== 'hover' || !/^(rl|lt|md|nd|cn|cc|tn|au)_/.test(id)) continue;
      const hz = (def.stats.moveSpeed * 0.1) / (strideOf(kind, def)! * 1.25);
      if (hz > 2) bad.push(`${id} ${hz.toFixed(1)}회`);
    }
    expect(bad).toEqual([]);
  });
});
