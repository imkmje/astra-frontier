/**
 * 전장 식물 (5.42.0): 바람에 흔들리는 풀 포기, 덤불, 나무.
 * 풀은 구역(30m)마다 나눠 그려 화면 밖 구역은 그리지 않는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLANT_COLOR, PLANT_PARS, plantU } from './plantWeather';
import { CLOUD_GLSL, fieldRng, fieldTime, trs } from './shared';

/** 풀 한 포기: 뾰족한 잎 여러 장 (잎 하나 = 세모 둘) */
function tuftGeo(seed: number, blades: number): THREE.BufferGeometry {
  const r = fieldRng(seed + 5);
  const pos: number[] = [], h: number[] = [];
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const face = r() * 6.28, w = 0.05 + r() * 0.035, H = 0.34 + r() * 0.36, lean = 0.1 + r() * 0.22, la = a + (r() - 0.5);
    const wx = Math.cos(face) * w, wz = Math.sin(face) * w;
    // 밑동은 점, 가운데가 넓고 끝이 뾰족한 연 모양 잎 (세모 둘)
    const mx = x + Math.cos(la) * lean * 0.3, mz = z + Math.sin(la) * lean * 0.3, tx = x + Math.cos(la) * lean, tz = z + Math.sin(la) * lean;
    const A = [x, 0, z], C = [mx - wx, H * 0.42, mz - wz], D = [mx + wx, H * 0.42, mz + wz], T = [tx, H, tz];
    for (const [P, k] of [[A, 0], [D, 0.42], [C, 0.42], [C, 0.42], [D, 0.42], [T, 1]] as [number[], number][]) { pos.push(...P); h.push(k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('bladeH', new THREE.Float32BufferAttribute(h, 1));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

function plantMat(root: THREE.Color, grass: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fieldTime, rootTint: { value: root } }, plantU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bladeH; varying float vBh; varying vec2 vWxz; uniform float fieldTime;' + PLANT_PARS)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vec3 ip = instanceMatrix[3].xyz;
        vWxz = (modelMatrix * vec4(ip, 1.0)).xz; vWx = plantWeather(vWxz); transformed *= plantGone(vWxz);
${grass ? 'transformed.y *= 1.0 - 0.62 * vWx.y; transformed.xz *= 1.0 + 0.25 * vWx.y;' : ''}
        float gust = sin(ip.x * 0.11 + ip.z * 0.07 + fieldTime * 1.3) * 0.5 + 0.5;
        float sway = (sin(fieldTime * 2.1 + ip.x * 0.7 + ip.z * 0.5 + position.y * 1.5) * 0.35 + gust) * bladeH * bladeH * ${grass ? '0.17' : '0.05'} * (1.0 - 0.92 * vWx.x);
        transformed.x += sway; transformed.z += sway * 0.4;
        vBh = bladeH;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBh; varying vec2 vWxz; varying vec2 vWx; uniform vec3 rootTint;\n' + CLOUD_GLSL)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        diffuseColor.rgb = mix(rootTint, diffuseColor.rgb, ${grass ? 'smoothstep(0.0, 0.8, vBh)' : '0.45 + 0.55 * vBh'});${PLANT_COLOR}
        diffuseColor.rgb *= cloudShade(vWxz);`)
      // 잎 뒷면도 앞면과 같은 밝기로 (뒤집힌 면이 검게 보이지 않게)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => (grass ? 'fieldGrass' : 'fieldLeaf');
  return m;
}

export interface GrassSpec { root: number; tips: number[]; density: number }

/** 풀밭. want(x,z) = 그 자리의 풀 빽빽함(0~1) */
export function buildGrass(spec: GrassSpec, w: number, d: number, at: (x: number, z: number) => number, want: (x: number, z: number) => number, amount: number, seed: number): THREE.Group {
  const out = new THREE.Group();
  const r = fieldRng(seed);
  const geos = [tuftGeo(1, 12), tuftGeo(2, 9)];
  const mat = plantMat(new THREE.Color(spec.root), true);
  const tips = spec.tips.map((c) => new THREE.Color(c));
  const CH = 30, pad = 18, c = new THREE.Color();
  for (let cz = -pad; cz < d + pad; cz += CH) for (let cx = -pad; cx < w + pad; cx += CH) {
    const lists: Array<Array<[THREE.Matrix4, THREE.Color]>> = [[], []];
    const n = Math.round(CH * CH * spec.density * amount);
    for (let i = 0; i < n; i++) {
      const x = cx + r() * CH, z = cz + r() * CH, k = want(x, z);
      if (r() > k) continue;
      const s = (0.6 + r() * 0.55) * (0.6 + 0.5 * k);
      const patch = 0.5 + 0.5 * Math.sin(x * 0.09 + Math.sin(z * 0.06) * 2);
      c.copy(tips[Math.min(tips.length - 1, Math.floor((patch * 0.7 + r() * 0.3) * tips.length))]).multiplyScalar(0.85 + r() * 0.3);
      lists[r() < 0.5 ? 0 : 1].push([trs(x, at(x, z) - 0.04, z, r() * 6.28, s * 1.15, s, s * 1.15), c.clone()]);
    }
    lists.forEach((l, k) => {
      if (!l.length) return;
      const im = new THREE.InstancedMesh(geos[k], mat, l.length);
      l.forEach(([m, col], i) => { im.setMatrixAt(i, m); im.setColorAt(i, col); });
      im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere();
      out.add(im);
    });
  }
  return out;
}

/** 잎 뭉치: 공 껍질 위에 작은 잎 판을 흩뿌린다. 빛은 공처럼 받아 덩어리로 보인다 */
export function leafBlob(r: () => number, cx: number, cy: number, cz: number, R: number, n: number, flat = 0.75): { pos: number[]; nor: number[]; h: number[] } {
  const pos: number[] = [], nor: number[] = [], h: number[] = [];
  const nrm = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    nrm.set(r() * 2 - 1, r() * 1.7 - 0.7, r() * 2 - 1).normalize();
    p.copy(nrm).multiplyScalar(R * (0.72 + r() * 0.34)); p.y *= flat; p.x += cx; p.y += cy; p.z += cz;
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(nrm).normalize(); v.copy(nrm).cross(u).addScaledVector(nrm, 0.5).normalize();
    const s = R * (0.2 + r() * 0.16);
    const q = (a: number, b: number) => [p.x + u.x * a * s + v.x * b * s, p.y + u.y * a * s + v.y * b * s, p.z + u.z * a * s + v.z * b * s];
    const A = q(-1.3, 0), B = q(0, -0.75), C = q(1.3, 0), D = q(0, 0.75);
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    const k = Math.max(0, Math.min(1, 0.25 + nrm.y * 0.55 + r() * 0.3));
    for (let j = 0; j < 6; j++) { nor.push(nrm.x * 0.8, nrm.y * 0.8 + 0.35, nrm.z * 0.8); h.push(k); }
  }
  return { pos, nor, h };
}

export function leafGeo(blobs: Array<{ pos: number[]; nor: number[]; h: number[] }>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(blobs.flatMap((b) => b.pos), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(blobs.flatMap((b) => b.nor), 3));
  g.setAttribute('bladeH', new THREE.Float32BufferAttribute(blobs.flatMap((b) => b.h), 1));
  return g;
}

/** 덤불 (지름 약 2) */
export function bushGeo(seed: number): THREE.BufferGeometry {
  const r = fieldRng(seed + 71);
  return leafGeo(Array.from({ length: 3 }, (_, i) => leafBlob(r, (r() - 0.5) * 1.1, 0.45 + r() * 0.2, (r() - 0.5) * 1.1, 0.55 + (i === 0 ? 0.2 : 0), 46)));
}

/** 나무 (높이 약 5): 줄기 + 납작한 잎 뭉치 */
export function treeGeo(seed: number): { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } {
  const r = fieldRng(seed + 131);
  const trunks: THREE.BufferGeometry[] = [];
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), 6, 1).toNonIndexed();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const m = a.clone().add(b).multiplyScalar(0.5); trunks.push(g.translate(m.x, m.y, m.z));
  };
  const top = new THREE.Vector3((r() - 0.5) * 0.7, 2.3, (r() - 0.5) * 0.7);
  limb(new THREE.Vector3(0, -0.3, 0), top, 0.26, 0.16);
  const blobs = [leafBlob(r, top.x, 4.1, top.z, 1.25, 80, 0.6)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.28 + r() * 0.8, d = 1.1 + r() * 0.5;
    const e = new THREE.Vector3(top.x + Math.cos(a) * d, 3.0 + r() * 0.7, top.z + Math.sin(a) * d);
    limb(top, e, 0.12, 0.05);
    blobs.push(leafBlob(r, e.x, e.y + 0.35, e.z, 0.95 + r() * 0.3, 56, 0.62));
  }
  return { trunk: mergeGeometries(trunks, false)!, crown: leafGeo(blobs) };
}

/** 잎 재질 (덤불·나무). 색은 인스턴스마다 조금씩 다르다 */
export const leafMat = (root: number) => plantMat(new THREE.Color(root), false);

export function placeLeaves(geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], tints: number[], seed: number): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, list.length), r = fieldRng(seed), c = new THREE.Color();
  list.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set(tints[Math.floor(r() * tints.length)]).multiplyScalar(0.85 + r() * 0.3)); });
  im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere();
  return im;
}
