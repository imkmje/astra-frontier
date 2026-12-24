/**
 * 5.86 재질 합치기: 색·거칠기·금속성·스스로 내는 빛만 다른 재질을 하나로 묶어 한 번에 그린다.
 * 다른 값은 점마다 적어 두고 셰이더가 그것을 읽는다 → 그림은 같고 그리기 명령만 줄어든다.
 * 결(무늬 사진)·투명·양면처럼 그리는 방식이 다른 재질은 섞지 않는다.
 * 묶은 재질은 병종이 달라도 함께 쓴다 (장치가 재질을 갈아 끼우는 횟수도 준다).
 */
import * as THREE from 'three';
import type { BakedModel, BakedPart } from './bake';

type Std = THREE.MeshStandardMaterial;
const MAPS = ['alphaMap', 'aoMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap'] as const;

/** 함께 묶일 수 있는 재질끼리 같은 열쇠. 묶지 못하면 null */
export function fuseKey(m: THREE.Material): string | null {
  const s = m as Std;
  if (s.type !== 'MeshStandardMaterial' || s.transparent || s.alphaTest > 0 || s.wireframe || s.opacity !== 1 || s.userData.emblem || s.userData.trail || MAPS.some((k) => s[k])) return null;
  const rim = s.userData.rim as string | undefined;
  return [s.map?.uuid, s.bumpMap?.uuid, s.bumpMap ? s.bumpScale : 0, s.side, s.shadowSide, s.flatShading, s.depthWrite, s.depthTest, s.blending, s.toneMapped, s.fog, s.envMapIntensity,
    s.polygonOffset, s.polygonOffsetFactor, s.polygonOffsetUnits, rim, s.customProgramCacheKey()].join('|');
}

const shared = new Map<string, Std>();
/** 판이 끝나면 부른다. 나눠 쓰는 재질이 지난 판의 그리기 장치를 붙들어 판마다 장치 하나가 통째로 남던 것을 놓는다. 다음 판에서는 그대로 다시 쓴다 */
export function letGoFused(): void { for (const m of shared.values()) m.dispose(); }
function fusedMat(key: string, src: Std): Std {
  let m = shared.get(key);
  if (m) return m;
  m = src.clone();
  m.name = 'fused'; m.color.setRGB(1, 1, 1); m.emissive.setRGB(0, 0, 0); m.emissiveIntensity = 1; m.roughness = 1; m.metalness = 1; m.vertexColors = true;
  const srcKey = src.customProgramCacheKey();
  const before = src.onBeforeCompile.bind(src);
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf; attribute vec3 aEmit; varying vec2 vSurf; varying vec3 vEmit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSurf = aSurf; vEmit = aEmit;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurf; varying vec3 vEmit;')
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEmit;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
  };
  m.customProgramCacheKey = () => srcKey + '|fuse';
  shared.set(key, m);
  return m;
}

export interface Fused { geo: THREE.BufferGeometry; mats: THREE.Material[] }

/** 구운 모양의 차체·포탑에서 합칠 수 있는 재질을 합친다. 자세를 만들기 전에 부르면 휘고 섞은 자세도 같은 차례를 물려받는다 */
export function fuseModel(m: BakedModel): BakedModel {
  const one = (p: BakedPart): BakedPart => ({ ...p, ...fuse(p.geo, p.mats) });
  return { ...m, hull: one(m.hull), turret: m.turret && one(m.turret) };
}

/** 묶음 도형(재질마다 한 구간)과 재질 목록 → 합친 도형과 재질 목록. 합칠 것이 없으면 받은 그대로 */
export function fuse(geo: THREE.BufferGeometry, mats: THREE.Material[]): Fused {
  const same = { geo, mats }, G = geo.groups, n = geo.attributes.position.count;
  if (geo.index || !geo.attributes.color || G.length !== mats.length || G.reduce((a, g) => a + g.count, 0) !== n) return same;
  // 같은 열쇠끼리 모은다 (나온 차례대로)
  const by = new Map<string, number[]>();
  G.forEach((g, i) => { const k = fuseKey(mats[g.materialIndex ?? i]) ?? `solo${i}`; const l = by.get(k); if (l) l.push(i); else by.set(k, [i]); });
  if (by.size === G.length) return same;

  const from = new Uint32Array(n); // 새 차례 → 예전 점 번호
  const surf = new Float32Array(n * 2), emit = new Float32Array(n * 3), tint = new Float32Array(n * 3).fill(1);
  const groups: Array<{ start: number; count: number }> = [], next: THREE.Material[] = [];
  let at = 0;
  for (const [key, list] of by) {
    const start = at, one = mats[G[list[0]].materialIndex ?? list[0]];
    const mix = list.length > 1;
    for (const i of list) {
      const g = G[i], m = mats[g.materialIndex ?? i] as Std;
      for (let v = 0; v < g.count; v++, at++) {
        from[at] = g.start + v;
        if (!mix) continue;
        surf[at * 2] = m.roughness; surf[at * 2 + 1] = m.metalness;
        const e = m.emissiveIntensity; emit[at * 3] = m.emissive.r * e; emit[at * 3 + 1] = m.emissive.g * e; emit[at * 3 + 2] = m.emissive.b * e;
        // 점 색을 쓰지 않던 재질은 점 색 칸을 무시하고 재질 색만 쓴다 (음수 = 무시 표시)
        const s = m.vertexColors ? 1 : -1; tint[at * 3] = m.color.r * s; tint[at * 3 + 1] = m.color.g; tint[at * 3 + 2] = m.color.b;
        if (s < 0 && m.color.r === 0) tint[at * 3] = -1e-9;
      }
    }
    groups.push({ start, count: at - start });
    next.push(mix ? fusedMat(key, one as Std) : one);
  }
  const pick = (a: THREE.BufferAttribute): THREE.BufferAttribute => {
    const k = a.itemSize, src = a.array, dst = new (src.constructor as { new (n: number): typeof src })(n * k);
    for (let i = 0; i < n; i++) { const o = from[i] * k; for (let j = 0; j < k; j++) dst[i * k + j] = src[o + j]; }
    return new THREE.BufferAttribute(dst, k, a.normalized);
  };
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, pick(a as THREE.BufferAttribute));
  const c = g.attributes.color.array as Float32Array;
  for (let i = 0; i < n * 3; i += 3) {
    const plain = tint[i] < 0;
    c[i] = plain ? -tint[i] : c[i] * tint[i]; c[i + 1] = plain ? tint[i + 1] : c[i + 1] * tint[i + 1]; c[i + 2] = plain ? tint[i + 2] : c[i + 2] * tint[i + 2];
  }
  g.setAttribute('aSurf', new THREE.BufferAttribute(surf, 2)); g.setAttribute('aEmit', new THREE.BufferAttribute(emit, 3));
  groups.forEach((x, i) => g.addGroup(x.start, x.count, i));
  g.boundingBox = geo.boundingBox?.clone() ?? null; g.boundingSphere = geo.boundingSphere?.clone() ?? null;
  return { geo: g, mats: next };
}
