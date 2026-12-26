/**
 * 전장 바위 (5.42.0): 깎인 큰 바위·절벽 판·잔돌.
 * 둥근 덩어리를 평면으로 잘라 면을 만들고, 모서리는 살짝 닳게 한 뒤,
 * 지형의 바위 사진을 세 방향에서 입혀 땅과 같은 돌로 보이게 한다. 윗면에는 이끼·눈·재가 앉는다.
 */
import * as THREE from 'three';
import { CLOUD_GLSL, FIELD_LEAN, fieldRng, fieldTime } from './shared';

export interface RockStyle {
  /** 잘라 낼 면 수 (많을수록 각지다) */
  cuts: number;
  /** 가로 지층 턱의 세기 0~1 */
  strata: number;
  /** 세로 틈의 세기 0~1 */
  cracks: number;
}

/** 바닥 y=0, 높이 1, 반지름 약 1 로 맞춘 바위 */
export function carveRock(seed: number, st: RockStyle, detail: number, kind: 'boulder' | 'cliff'): THREE.BufferGeometry {
  const r = fieldRng(seed + 17);
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const planes = Array.from({ length: st.cuts }, () => {
    const n = new THREE.Vector3(r() - 0.5, (r() - (kind === 'cliff' ? 0.5 : 0.3)) * (kind === 'cliff' ? 0.25 : 0.9), r() - 0.5).normalize();
    return { n, c: 0.52 + r() * 0.3 };
  });
  const ph = Array.from({ length: 6 }, () => r() * 6.28);
  const v = new THREE.Vector3();
  const cav = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(1 + 0.13 * Math.sin(v.x * 2.9 + ph[0]) * Math.sin(v.y * 2.4 + ph[1]) + 0.09 * Math.sin(v.z * 4.1 + ph[2]));
    for (const p of planes) { const d = v.dot(p.n); if (d > p.c) v.addScaledVector(p.n, (p.c - d) * 0.94); }
    const ang = Math.atan2(v.z, v.x);
    let k = 1;
    if (st.strata) { const s = Math.sin(v.y * 8.5 + ph[3] + 0.5 * Math.sin(ang * 2)); k += st.strata * 0.05 * Math.sign(s) * Math.min(1, Math.abs(s) * 2.2); }
    let crack = 0;
    if (st.cracks) { const s = Math.abs(Math.sin(ang * 3.5 + ph[4] + Math.sin(v.y * 3 + ph[5]) * 0.35)); crack = Math.max(0, 1 - s / 0.26); k -= st.cracks * 0.13 * crack; }
    k += 0.018 * Math.sin(v.x * 13 + ph[1]) * Math.sin(v.y * 11 + ph[2]) * Math.sin(v.z * 12 + ph[0]);
    v.x *= k; v.z *= k;
    v.y = Math.max(v.y, kind === 'cliff' ? -0.75 : -0.4);
    if (kind === 'cliff') v.y = Math.min(v.y, 0.62 + 0.06 * Math.sin(ang * 2 + ph[0]));
    pos.setXYZ(i, v.x, v.y, v.z);
    cav[i] = crack * st.cracks;
  }
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  g.translate(0, -bb.min.y, 0); g.scale(1, 1 / (bb.max.y - bb.min.y), 1);
  // 모서리가 닳은 느낌: 면 방향과 둥근 방향을 섞는다
  g.computeVertexNormals();
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const sum = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${Math.round(pos.getX(i) * 400)},${Math.round(pos.getY(i) * 400)},${Math.round(pos.getZ(i) * 400)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i); const s = sum.get(k) ?? new THREE.Vector3(); s.add(v.fromBufferAttribute(nor, i)); sum.set(k, s); }
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const s = sum.get(key(i))!.clone().normalize();
    v.fromBufferAttribute(nor, i).multiplyScalar(0.5).addScaledVector(s, 0.5);
    if (v.lengthSq() < 1e-6) v.set(0, 1, 0); else v.normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    const y = pos.getY(i);
    const ao = (0.5 + 0.5 * Math.min(1, y * 2.6)) * (1 - 0.55 * cav[i]); // 땅에 닿는 곳·틈은 어둡게
    const band = 1 + st.strata * 0.12 * Math.sin(y * 17 + ph[3]);
    col.set([ao * band, ao * band, ao * band * 0.99], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}

/** 지형의 바위 사진을 세 방향에서 입히는 재질. cap = 윗면에 앉는 이끼·눈·재 색 */
export function rockSkin(photo: THREE.Texture, tint: [number, number, number], cap: [number, number, number], capK: number, mean = 0.156): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
  const lean = FIELD_LEAN.rock, axis = (k: string, uv: string) => (lean ? `if (bw.${k} > 0.0) ph += texture2D(rockPhoto, vWp.${uv} * 0.075).rgb * bw.${k};` : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { rockPhoto: { value: photo }, rockTint: { value: new THREE.Vector3(...tint) }, rockGain: { value: 0.156 / Math.max(0.005, mean) }, capTint: { value: new THREE.Vector3(...cap) }, capK: { value: capK }, fieldTime });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        mat4 fm = modelMatrix;
        #ifdef USE_INSTANCING
          fm = modelMatrix * instanceMatrix;
        #endif
        vWp = (fm * vec4(position, 1.0)).xyz; vWn = normalize(mat3(fm) * normal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D rockPhoto; uniform vec3 rockTint; uniform float rockGain; uniform vec3 capTint; uniform float capK;\n' + CLOUD_GLSL)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 wn = dot(vWn, vWn) > 1e-8 ? normalize(vWn) : vec3(0.0, 1.0, 0.0);
        vec3 bw = pow(abs(wn), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        ${lean ? `bw = max(bw - 0.05, 0.0); bw /= (bw.x + bw.y + bw.z); vec3 ph = vec3(0.0); ${axis('x', 'zy')} ${axis('y', 'xz')} ${axis('z', 'xy')}` : `vec3 ph = texture2D(rockPhoto, vWp.zy * 0.075).rgb * bw.x + texture2D(rockPhoto, vWp.xz * 0.075).rgb * bw.y + texture2D(rockPhoto, vWp.xy * 0.075).rgb * bw.z;`}
        ph *= rockGain; // 사진마다 다른 밝기를 고른다
        float lum = dot(ph, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb *= mix(vec3(0.36), mix(vec3(lum), ph, 0.5), 0.62) * rockTint;
        float capA = smoothstep(0.55, 0.85, wn.y + (lum - 0.18) * 0.9) * capK;
        diffuseColor.rgb = mix(diffuseColor.rgb, capTint * (0.55 + lum * 2.2) * vColor.r, capA);
        diffuseColor.rgb *= cloudShade(vWp.xz);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        // 사진의 밝기를 요철로 바꿔 가까이서도 거친 돌로 보이게 한다
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
        float dhx = dFdx(lum) * 0.05, dhy = dFdy(lum) * 0.05;
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        // 점보다 작은 돌에서는 기울기가 0 이 되어 방향을 구할 수 없다 → 원래 방향을 그대로 쓴다
        vec3 bn = abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2);
        float bl = dot(bn, bn);
        if (bl > 1e-18 && bl < 1e18) normal = bn * inversesqrt(bl);`)
      // 어떤 경우에도 계산 불능 값이 빛 번짐으로 퍼지지 않게 한다
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n        if (!(dot(gl_FragColor.rgb, vec3(1.0)) < 1e4)) gl_FragColor.rgb = diffuseColor.rgb * 0.3;');
  };
  m.customProgramCacheKey = () => (lean ? 'fieldRockLean' : 'fieldRock');
  return m;
}
