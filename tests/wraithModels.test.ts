/** 오연·리엔 망령 병력 모양 (다시 지음): 덩어리 대신 얇은 천 면으로 지은 두건 망령 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MODELS as OY } from '../src/render3d/models/oyeon_wraiths';
import { MODELS as RI } from '../src/render3d/models/rien_wraiths';
import { shadeModel } from '../src/render3d/frontierModels';
import { unitById } from '../src/data/registry';

const ALL = { ...OY, ...RI };
const IDS = ['oy_keener', 'oy_chain', 'oy_bearer', 'rie_wisp', 'rie_resonator', 'rie_chorus', 'rie_requiem'];
const PH = [-1, 0, 0.125, 0.25, 0.5, 0.875];

/** 정점 수 (재질별): 자세마다 같아야 섞어 그릴 수 있다 */
function vertsByMat(g: THREE.Object3D): string {
  const m = new Map<THREE.Material, number>();
  g.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) m.set(me.material as THREE.Material, (m.get(me.material as THREE.Material) ?? 0) + (me.geometry.index ? me.geometry.index.count : me.geometry.attributes.position.count)); });
  return [...m.values()].join(',');
}

describe('오연·리엔 망령 병력 모양', () => {
  it('일곱 병종 모두 실제 병종이고 모양이 있다', () => {
    for (const id of IDS) { expect(unitById.get(id), id).toBeTruthy(); expect(ALL[id], id).toBeTypeOf('function'); }
  });
  it('자세마다 점 개수가 같다 (모프 섞기) · 한 바퀴 돌면 처음 자세로 돌아온다', () => {
    for (const id of IDS) {
      const base = vertsByMat(ALL[id](-1));
      for (const ph of PH) expect(vertsByMat(ALL[id](ph)), `${id} ${ph}`).toBe(base);
      const a = new THREE.Box3().setFromObject(ALL[id](0)), b = new THREE.Box3().setFromObject(ALL[id](0.9999));
      expect(a.max.distanceTo(b.max), id).toBeLessThan(0.02);
    }
  });
  it('떠 있다: 옷자락 끝이 땅을 뚫지 않는다 (사슬만 땅에 끌린다)', () => {
    for (const id of IDS) for (const ph of PH) {
      const box = new THREE.Box3().setFromObject(ALL[id](ph));
      expect(box.min.y, `${id} ${ph}`).toBeGreaterThan(-0.1);
    }
  });
  it('재질은 모두 제 색을 지킨다(kit) · 빛나는 눈이 있다 · 명암을 넣어도 깨지지 않는다', () => {
    for (const id of IDS) {
      const g = ALL[id](0.25);
      let glow = 0;
      g.traverse((o) => {
        const me = o as THREE.Mesh; if (!me.isMesh) return;
        const mat = me.material as THREE.MeshStandardMaterial;
        expect(mat.userData.kit, id).toBe(true);
        if (mat.emissiveIntensity > 1.5) glow++;
      });
      expect(glow, id).toBeGreaterThan(1);
      expect(() => shadeModel(g), id).not.toThrow();
    }
  });
  it('몸집: 오연 보병은 사람 키쯤, 큰 병력은 위에서 본 폭에 견줘 너무 길쭉하지 않다', () => {
    for (const id of ['oy_keener', 'oy_chain', 'rie_wisp']) {
      const s = new THREE.Box3().setFromObject(ALL[id](-1)).getSize(new THREE.Vector3());
      expect(s.y, id).toBeGreaterThan(1.8); expect(s.y, id).toBeLessThan(2.6);
    }
    for (const [id, max] of [['oy_bearer', 3.5], ['rie_resonator', 1.2], ['rie_chorus', 2.3], ['rie_requiem', 1.5]] as const) {
      const s = new THREE.Box3().setFromObject(ALL[id](-1)).getSize(new THREE.Vector3());
      expect(s.y / Math.max(s.x, s.z), id).toBeLessThan(max);
    }
  });
});
