import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bake } from '../src/render3d/bake';
import { fuse, fuseKey, fuseModel } from '../src/render3d/fuse';

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
function rig(mats: THREE.Material[]): THREE.Group {
  const g = new THREE.Group();
  mats.forEach((m, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); b.position.x = i * 2; g.add(b); });
  return g;
}

describe('5.86 재질 합치기', () => {
  it('색·거칠기만 다른 재질은 한 묶음이 되고, 투명·양면·문장은 그대로 남는다', () => {
    const emblem = std({ color: 1 }); emblem.userData.emblem = true;
    const m = bake(rig([std({ color: 0xff0000, roughness: 0.2 }), std({ transparent: true, opacity: 0.5 }), std({ color: 0x00ff00, metalness: 0.7 }), std({ side: THREE.DoubleSide }), emblem]), { bare: true });
    expect(m.hull.mats).toHaveLength(5);
    const f = fuseModel(m);
    expect(f.hull.mats).toHaveLength(4);
    expect(f.hull.mats).toContain(emblem);
    expect(f.hull.geo.attributes.position.count).toBe(m.hull.geo.attributes.position.count);
    expect(f.hull.geo.groups.reduce((a, g) => a + g.count, 0)).toBe(m.hull.geo.attributes.position.count);
  });
  it('점마다 적힌 값이 원래 재질의 값과 같다', () => {
    const A = std({ color: 0x804020, roughness: 0.3, metalness: 0.9, vertexColors: true }), B = std({ color: 0x000000, roughness: 0.8, metalness: 0.1, emissive: 0x3366ff, emissiveIntensity: 0.9 });
    const n = 6, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3).map((_, i) => i);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
    geo.addGroup(0, 3, 0); geo.addGroup(3, 3, 1);
    const f = fuse(geo, [A, B]), at = (k: string, i: number) => Array.from({ length: f.geo.attributes[k].itemSize }, (_, j) => f.geo.attributes[k].getComponent(i, j));
    expect(f.mats).toHaveLength(1);
    at('color', 0).forEach((v, j) => expect(v).toBeCloseTo(A.color.toArray()[j] * 0.5, 5)); // 점 색을 쓰던 재질은 곱해진다
    at('color', 4).forEach((v) => expect(v).toBeCloseTo(0, 5)); // 쓰지 않던 재질은 재질 색만
    expect(at('aSurf', 1)[0]).toBeCloseTo(0.3); expect(at('aSurf', 5)[1]).toBeCloseTo(0.1);
    at('aEmit', 3).forEach((v, j) => expect(v).toBeCloseTo(B.emissive.toArray()[j] * 0.9, 5));
    expect(at('position', 4)).toEqual([12, 13, 14]);
  });
  it('테두리 빛 색이 다르거나 무늬 사진이 다르면 섞지 않는다', () => {
    const a = std({}), b = std({}), c = std({ map: new THREE.Texture() });
    expect(fuseKey(a)).toBe(fuseKey(b)); expect(fuseKey(a)).not.toBe(fuseKey(c));
    b.userData.rim = 'ff0000:1'; expect(fuseKey(a)).not.toBe(fuseKey(b));
  });
  it('합친 재질의 셰이더가 점마다 적힌 값을 실제로 읽는다', () => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(18), 3));
    geo.addGroup(0, 3, 0); geo.addGroup(3, 3, 1);
    const m = fuse(geo, [std({ color: 1 }), std({ color: 2 })]).mats[0], sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(sh as never, null as never);
    for (const k of ['= vEmit;', 'roughnessFactor = vSurf.x', 'metalnessFactor = vSurf.y']) expect(sh.fragmentShader).toContain(k);
    expect(sh.vertexShader).toContain('vSurf = aSurf');
  });
});
