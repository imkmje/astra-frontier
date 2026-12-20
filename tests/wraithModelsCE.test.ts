/* 망령 다시 지음 (카론·에코): 얇은 천 겹 모델이 자세마다 모양 구조가 같고, 굽기·명암에 견딘다 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { shadeModel } from '../src/render3d/frontierModels';
import { bake } from '../src/render3d/bake';
import { MODELS as ECHO } from '../src/render3d/models/echo_wraiths';
import { MODELS as CHARON } from '../src/render3d/models/charon_wraiths';

const ALL = { ...ECHO, ...CHARON };
const IDS = ['cha_thrall', 'cha_bonecaster', 'cha_ossuary', 'cha_wraith', 'ech_mourner', 'ech_reaper', 'ech_lantern'];
const verts = (g: THREE.Object3D) => { let n = 0; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) n += m.geometry.attributes.position.count; }); return n; };
const positions = (g: THREE.Object3D) => { const out: number[] = []; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) out.push(...(m.geometry.attributes.position.array as Float32Array)); }); return out; };

describe('망령 모델 (카론·에코)', () => {
  it('여섯 병종 + 수행 망령이 모두 새 모델로 등록된다', () => {
    for (const id of IDS) expect(ALL[id], id).toBeTypeOf('function');
  });
  it('서기·걸음 자세마다 정점 수가 같고(자세 섞기), 걸음 한 바퀴가 이어진다', () => {
    for (const id of IDS) {
      const n = verts(ALL[id](-1));
      for (let i = 0; i < 8; i++) expect(verts(ALL[id](i / 8)), `${id} ${i}`).toBe(n);
      const a = positions(ALL[id](0)), b = positions(ALL[id](0.99999));
      let worst = 0; for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
      expect(worst, id).toBeLessThan(1e-3);
    }
  });
  it('떠 있고(발 없음) 지나치게 무겁지 않으며, 숫자가 깨지지 않는다', () => {
    for (const id of IDS) {
      const g = ALL[id](-1); g.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g);
      expect(box.min.y, id).toBeGreaterThan(0);
      expect(Number.isFinite(box.max.x + box.max.y + box.max.z), id).toBe(true);
      expect(verts(g) / 3, id).toBeLessThan(id === 'cha_ossuary' ? 6000 : 3500);
    }
  });
  it('명암·굽기를 거쳐도 반투명 넋빛과 빛나는 눈이 남는다', () => {
    for (const id of IDS) {
      const g = ALL[id](0.25); shadeModel(g);
      const m = bake(g);
      const mats = m.hull.mats as THREE.MeshStandardMaterial[];
      expect(mats.some((x) => x.transparent), id).toBe(true);
      expect(mats.some((x) => x.emissiveIntensity > 2), id).toBe(true);
      expect(m.footprint, id).toBeGreaterThan(0.3);
    }
  });
});
