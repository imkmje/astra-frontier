/**
 * 길과 진영 광장의 포장 (1.16.0). 갈라지는 길들과 두 광장을 한 장의 그물로 만들어, 겹치거나 잘린 이음매가 없다.
 * 그물의 점마다 「가장자리까지의 거리」를 적어 두고, 경계석·닳은 돌·빠진 돌·그늘은 셰이더가 그 거리로 그린다.
 * 그림일 뿐 규칙(막힌 자리·길)과는 상관이 없다.
 */
import * as THREE from 'three';
import { type MapId, CORE_POS, MAP, MAP_H, MAP_W, TOWER_POS, laneY } from './map';
import { photoMat } from './shapes';
import { CLOUD_GLSL, fieldTime } from '../render3d/field/shared';
import type { Battle3D } from '../render3d/battle3d';

/** 월드 1 = 0.1m */
const S = 0.1, HALF = 7.4;
/** 본진 핵과 문앞 포탑 둘레 광장의 반지름, 둘을 잇는 띠의 반폭 (m). 쉼터 원과 닿지 않는 크기다 */
export const PLAZA = { core: 17, gate: 13, band: 13 } as const;

const bend = (r: number, x: number): number => Math.hypot(1, (laneY(r, x / S + 10) - laneY(r, x / S - 10)) / 20);
/** 길의 반폭 (m): 포탑 앞과 한가운데에서 둥글게 넓어진다 */
export const halfAt = (r: number, x: number): number => {
  let k = 1; for (const t of [...TOWER_POS.player, ...TOWER_POS.enemy]) if (t.road === undefined || t.road === r) k = Math.max(k, 1 + 0.55 * Math.exp(-(((x - t.x * S) / 6) ** 2)));
  return HALF * Math.max(k, 1 + 0.9 * Math.exp(-(((x - MAP_W * S / 2) / 9) ** 2)));
};
/** 둥글게 잇는 큰 값: k 안쪽으로 비슷한 두 거리를 매끄럽게 합친다 */
const join = (a: number, b: number, k: number): number => { if (k < 0.01) return Math.max(a, b); const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k / 4; };

export interface PaveAt { /** 길 가장자리까지 (m, 안쪽이 +) */ road: number; /** 길을 따라간 거리 (m) */ along: number; /** 길의 반폭 (m) */ half: number; /** 광장 가장자리까지 (m, 안쪽이 +) */ plaza: number }

/** 이 자리(m)의 포장. arc: 길마다 x 1m 마다 따라간 거리 */
export function paveAt(x: number, z: number, arc: number[][]): PaveAt {
  const from = CORE_POS.player.x * S, to = CORE_POS.enemy.x * S, cx = Math.min(to, Math.max(from, x));
  let road = -99, along = 0, half = 0, sum = 0, last = 0;
  const sway = MAP.id === 'solis' ? 0 : Math.sin(cx * 0.07) * 0.8;
  MAP.roads.forEach((_, r) => {
    // 길에 내린 수선의 발: 비탈길에서도 거리와 경계석이 길에 곧게 선다
    const mid = (v: number) => laneY(r, v / S) * S + sway, base = mid(cx) - sway; let fx = cx;
    for (let n = 0; n < 4; n++) { const k = (mid(fx + 1) - mid(fx - 1)) / 2; fx = Math.min(to, Math.max(from, fx + 0.8 * (x - fx + (z - mid(fx)) * k) / (1 + k * k))); }
    const d = halfAt(r, fx) - Math.hypot(z - mid(fx), x - fx), h = halfAt(r, fx), w = Math.exp(Math.max(-40, d) * 0.6), i = Math.min(arc[r].length - 2, Math.floor(fx));
    // 아직 갈라지지 않은 데서는 더 넓어지지 않고, 벌어질수록 갈림목이 둥글어진다
    road = r ? join(road, d, Math.min(5, Math.abs(base - last) * 0.5)) : d; last = base;
    along += (arc[r][i] + (arc[r][i + 1] - arc[r][i]) * (fx - i)) * w; half += h * w; sum += w;
  });
  let plaza = -99;
  for (const side of ['player', 'enemy'] as const) {
    const c = CORE_POS[side], t = TOWER_POS[side].find((v) => v.tier === 2)!, a = c.x * S, b = t.x * S, mz = c.y * S, on = Math.min(Math.max(a, b), Math.max(Math.min(a, b), x));
    const d = join(join(PLAZA.core - Math.hypot(x - a, z - mz), PLAZA.gate - Math.hypot(x - b, z - t.y * S), 4), PLAZA.band - Math.hypot(x - on, z - mz), 4);
    plaza = Math.max(plaza, d);
  }
  return { road, along: along / sum, half: half / sum, plaza };
}

/** 길마다 x 1m 마다 따라간 거리 (경계석이 비탈길에서도 같은 길이로 놓이게) */
export const arcs = (): number[][] => MAP.roads.map((_, r) => { const l = [0]; for (let x = 0; x < MAP_W * S + 2; x++) l.push(l[x] + bend(r, x + 0.5)); return l; });

/** 포장이 있는 칸만 모은 그물 */
export function paveGrid(cell: number, rim: number): { pos: number[]; pave: number[]; idx: number[] } {
  const arc = arcs(), nx = Math.ceil(MAP_W * S / cell), nz = Math.ceil(MAP_H * S / cell), pos: number[] = [], pave: number[] = [], idx: number[] = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), at: PaveAt[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) at.push(paveAt(i * cell, j * cell, arc));
  const put = (k: number): number => { if (id[k] < 0) { id[k] = pos.length / 3; const p = at[k]; pos.push((k % (nx + 1)) * cell, 0, Math.floor(k / (nx + 1)) * cell); pave.push(p.road, p.along, p.half, p.plaza); } return id[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, q = [a, a + 1, a + nx + 1, a + nx + 2];
    if (!q.some((k) => Math.max(at[k].road, at[k].plaza) > -rim)) continue;
    const [A, B, C, D] = q.map(put); idx.push(A, C, B, B, C, D);
  }
  return { pos, pave, idx };
}

/** 전장마다 다른 돌빛과 덮이는 것. worn: 경계석이 빠진 비율, bury: 가장자리가 묻히는 정도, cover: 덮인 것의 색, thick: 덮인 양 */
const LOOK: Record<MapId, { stone: number; curb: string; cover: string; thick: number; worn: number; bury: number; sun: [number, number]; day: string; night: string }> = {
  horizon: { stone: 0xd8b498, curb: 'vec3(0.50, 0.33, 0.22)', cover: 'vec3(0.40, 0.19, 0.10)', thick: 0.75, worn: 0.3, bury: 0.9, sun: [-150, 34], day: 'vec3(0.295, 0.235, 0.185)', night: 'vec3(0.115, 0.085, 0.085)' },
  sylvan: { stone: 0xa2a892, curb: 'vec3(0.25, 0.27, 0.20)', cover: 'vec3(0.075, 0.125, 0.035)', thick: 0.85, worn: 0.34, bury: 0.9, sun: [-90, 60], day: 'vec3(0.215, 0.235, 0.18)', night: 'vec3(0.07, 0.075, 0.065)' },
  glacia: { stone: 0xdce2e8, curb: 'vec3(0.36, 0.41, 0.48)', cover: 'vec3(0.60, 0.68, 0.78)', thick: 0.9, worn: 0.24, bury: 0.8, sun: [-130, 60], day: 'vec3(0.42, 0.45, 0.50)', night: 'vec3(0.10, 0.105, 0.13)' },
  stellar: { stone: 0xeadcc0, curb: 'vec3(0.44, 0.38, 0.29)', cover: 'vec3(0.20, 0.19, 0.26)', thick: 0.5, worn: 0.16, bury: 0.45, sun: [-120, 60], day: 'vec3(0.26, 0.255, 0.275)', night: 'vec3(0.075, 0.06, 0.07)' },
  solis: { stone: 0xe6c690, curb: 'vec3(0.62, 0.46, 0.26)', cover: 'vec3(0.62, 0.45, 0.25)', thick: 0.45, worn: 0.05, bury: 0.2, sun: [-130, 58], day: 'vec3(0.42, 0.355, 0.26)', night: 'vec3(0.12, 0.085, 0.07)' },
};

const HEAD = `varying vec4 vPave; varying vec2 vXZ; uniform sampler2D decalTex; uniform vec4 decalRect; uniform float decalOn; uniform float decalLinear;
float pvR(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float pvR2(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
// 돌 사진(9.5m 한 장)에서 큼직한 돌 여덟의 자리. 장마다 하나는 빠지고 하나는 솟는다
const vec4 PV_ST[8] = vec4[8](vec4(0.07, 0.795, 0.265, 0.945), vec4(0.48, 0.775, 0.69, 0.90), vec4(0.265, 0.665, 0.435, 0.797), vec4(0.055, 0.365, 0.26, 0.508), vec4(0.416, 0.355, 0.63, 0.512), vec4(0.70, 0.365, 0.86, 0.508), vec4(0.23, 0.16, 0.405, 0.35), vec4(0.435, 0.01, 0.635, 0.155));
float pvBox(vec2 p, vec4 b) { vec2 q = min(p - b.xy, b.zw - p) * 9.52; return min(q.x, q.y); }
`;

/** 길과 광장. junk 에 치울 것을 담아 준다 */
export function buildPaving(b3: Battle3D, junk: Array<{ dispose(): void }>): THREE.Object3D[] {
  const L = LOOK[MAP.id], fine = b3.quality !== 'low', { pos, pave, idx } = paveGrid(fine ? 1.4 : 2, 1.2), uv: number[] = [];
  for (let i = 0; i < pos.length; i += 3) { pos[i + 1] = b3.heightAt(pos[i], pos[i + 2]) + 0.07; uv.push(pos[i] * 0.105, pos[i + 2] * 0.105); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('pave', new THREE.Float32BufferAttribute(pave, 4)); g.setIndex(idx); g.computeVertexNormals();
  const m = photoMat('road', { color: 0xffffff, roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: false }, 1.6), d = b3.decals;
  const sl = Math.hypot(...L.sun), c = new THREE.Color(L.stone), f = (v: number) => v.toFixed(3), cx = CORE_POS.player.x * S, gate = TOWER_POS.player.find((t) => t.tier === 2)!.x * S - cx, bury = MAP.id === 'solis' ? '0.0' : '0.95';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, d, { fieldTime });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pave; varying vec4 vPave; varying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPave = pave; vXZ = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}${CLOUD_GLSL}`)
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
      vec3 photo = diffuseColor.rgb; float lum = dot(photo, vec3(0.3, 0.55, 0.15)), patch1 = texture2D(map, vXZ * 0.013).g, patch2 = texture2D(map, vXZ * 0.031 + 0.4).g;
      float m = vPave.x, pz = vPave.w, M = max(m, pz), yard = step(0.0, pz), aa = 0.5 * (fwidth(vXZ.x) + fwidth(vXZ.y));
      // 가장자리에서 안쪽을 보는 쪽 (거리의 기울기)
      vec2 dX = dFdx(vXZ), dY = dFdy(vXZ); float gx = dFdx(M), gy = dFdy(M), det = dX.x * dY.y - dX.y * dY.x;
      vec2 inward = vec2(gx * dY.y - gy * dX.y, gy * dX.x - gx * dY.x) / (abs(det) < 1e-9 ? 1e-9 : det); inward /= max(0.2, length(inward));
      const vec2 SUN = vec2(${f(L.sun[0] / sl)}, ${f(L.sun[1] / sl)}); vec2 tilt = vec2(0.0); float flatN = 0.0;
      // 덮인 것(모래·이끼·눈): 가장자리와 돌 틈부터 쌓인다
      vec3 cover = ${L.cover} * (0.8 + patch1 * 0.6);
      vec3 col; float a;
      if (pz < 0.0) {
        float e = clamp(1.0 - (m - 0.8) / max(1.0, vPave.z - 0.8), 0.0, 1.0);
        // 돌 윗면은 오래 남고 틈부터 묻힌다
        a = smoothstep(0.0, 0.16, lum * 1.3 + 0.55 - (e * e * 0.95 + (patch1 - 0.3) * 0.9 * e) * ${f(L.bury)}) * smoothstep(${bury === '0.0' ? '0.1, 0.2' : '0.35, 0.95'}, m);
        col = photo * vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)}) * (0.72 + patch2 * 0.8);
        // 많이 밟힌 가운데는 매끈하게 닳아 조금 밝고, 돌결도 얕다
        float tread = smoothstep(0.75, 0.15, e + (patch1 - 0.4) * 0.5); col *= mix(0.9, 1.14, tread); flatN = tread * 0.35;
        ${fine ? `vec2 tile = floor(vMapUv), tp = vMapUv - tile; float h1 = pvR2(tile), h2 = pvR2(tile + 31.0);
        if (h1 < 0.45) { // 빠진 돌: 둘레 벽의 그늘이 앉고 바닥에는 덮인 것이 고인다
          float q = pvBox(tp, PV_ST[int(h2 * 7.99)]) - lum * 0.22, wall = pvBox(tp - SUN * 0.028, PV_ST[int(h2 * 7.99)]), hole = smoothstep(0.0, 0.2, q);
          col = mix(col, cover * mix(0.22, 0.6, smoothstep(0.0, 0.22, wall)), hole * 0.92); flatN = max(flatN, hole * 0.8); }
        if (h1 > 0.3) { // 솟은 돌: 윗면이 밝고, 해를 등진 쪽에 그늘이 진다
          vec4 st = PV_ST[int(fract(h2 * 7.0 + 0.37) * 7.99)]; float q = pvBox(tp, st), top = smoothstep(0.0, 0.1, q), sh1 = smoothstep(-0.05, 0.12, pvBox(tp + SUN * 0.032, st));
          col *= mix(mix(1.0, 0.5, sh1), 1.22, top); a = max(a, top * smoothstep(0.8, 1.2, m)); }` : ''}
        float drift = smoothstep(0.28, 0.52, patch2 + e * 0.12) * smoothstep(0.3, 0.95, e) * ${f(L.thick)};
        col = mix(col, cover, clamp(drift * (1.25 - lum * 1.1) + (1.0 - smoothstep(0.05, 0.2, lum)) * 0.35 * e, 0.0, 0.95));
        // 경계석: 한 줄로 두른 긴 돌. 군데군데 빠지고 조금씩 삐뚤다
        float side = step(0.0, inward.y), cs = vPave.y / 1.9 + side * 0.43, ci = floor(cs), cf = fract(cs), r1 = pvR(ci + side * 57.0), r2 = pvR(ci * 1.7 + 9.0 + side * 31.0), cm = m - (r2 - 0.5) * ${MAP.id === 'solis' ? '0.06' : '0.34'};
        float gap = min(cf, 1.0 - cf) * 1.9, ew = max(0.07, aa), curb = smoothstep(0.0, ew, cm) * smoothstep(1.0, 1.0 - ew, cm) * smoothstep(0.03, 0.05 + ew, gap) * step(${f(L.worn)}, r1), seat = smoothstep(-0.1, 0.1, cm) * smoothstep(1.3, 1.0, cm);
        col *= mix(1.0, 0.55, seat); a = max(a, seat * step(${f(L.worn)}, r1) * 0.7);
        vec3 cc = ${L.curb} * (0.72 + r2 * 0.4) * (0.75 + lum * 0.55); cc = mix(cc, cover, smoothstep(0.62, 0.95, patch2 + r2 * 0.45) * ${f(L.thick)});
        col = mix(col, cc, curb); a = max(a, curb); flatN = max(flatN, curb * 0.7);
        tilt = (inward * smoothstep(0.7, 0.95, cm) - inward * smoothstep(0.32, 0.05, cm)) * curb * 0.55;
      } else {
        // 진영 광장: 본진(데이브레이크는 흰 돌과 금줄, 나이트폴은 검은 돌과 붉은 금)에서 문앞 포탑까지
        float foe = step(${f(MAP_W * S / 2)}, vXZ.x); vec2 q = vec2(mix(vXZ.x - ${f(cx)}, ${f(MAP_W * S - cx)} - vXZ.x, foe), vXZ.y - ${f(CORE_POS.player.y * S)});
        vec2 sc = q / mix(vec2(3.4, 2.3), vec2(2.7, 2.7), foe); sc.x += 0.5 * mod(floor(sc.y), 2.0) + foe * (pvR(floor(sc.y)) - 0.5) * 0.7; vec2 si = floor(sc), sf = fract(sc); float sr = pvR2(si + foe * 71.0);
        vec2 sq = min(sf, 1.0 - sf) * mix(vec2(3.4, 2.3), vec2(2.7, 2.7), foe); float joint = 1.0 - smoothstep(0.03, 0.06 + aa, min(sq.x, sq.y));
        col = mix(${L.day}, ${L.night}, foe) * (0.86 + sr * 0.26) * (0.8 + lum * 0.4) * (0.86 + patch1 * 0.32);
        col = mix(col, col * 0.5, joint * 0.8); flatN = 0.88; a = 0.95;
        // 테두리 돌띠
        float rim = smoothstep(1.5, 1.5 - aa - 0.05, pz); col *= mix(1.0, mix(0.84, 1.35, foe), rim);
        // 금줄(나이트폴 것은 포탑 사거리의 붉은 고리와 헷갈리지 않게 어둡다): 테두리, 본진 둘레의 햇살, 포탑 둘레의 고리, 둘을 잇는 두 줄
        float r = length(q), an = atan(q.y, q.x) * 0.15915494, n = mix(24.0, 16.0, foe), tri = abs(fract(an * n) - 0.5) * 2.0, star = mix(12.6, 15.6, mix(tri, tri * tri, foe)), w = 0.2 + aa * 0.4;
        vec2 tq = q - vec2(${f(gate)}, 0.0); float tr = mix(length(tq), (abs(tq.x) + abs(tq.y)) * 0.78, foe), // 나이트폴 포탑 둘레는 마름모: 사거리 고리와 모양이 다르다
        line = 1.0 - smoothstep(w * 0.6, w * 0.6 + aa + 0.04, abs(pz - 1.5) * 1.0);
        line = max(line, 1.0 - smoothstep(w, w + aa + 0.05, abs(r - star) * 0.62));
        line = max(line, 1.0 - smoothstep(w, w + aa + 0.04, abs(tr - 6.6)));
        line = max(line, (1.0 - smoothstep(w * 0.7, w * 0.7 + aa + 0.04, abs(abs(q.y) - 4.6))) * step(15.6, r) * step(6.6, tr) * step(q.x, ${f(gate)}));
        line *= 0.35 + 0.65 * smoothstep(0.18, 0.3, patch2 + sr * 0.15); // 닳아 끊긴 데
        col = mix(col, mix(vec3(0.50, 0.27, 0.06), vec3(0.24, 0.062, 0.03), foe) * (0.8 + lum * 0.4), line * mix(0.92, 0.7, foe));
        // 깨진 귀퉁이와 덮인 것
        float worn = smoothstep(2.6, 0.0, pz) * smoothstep(0.3, 0.62, patch2 + sr * 0.3) * ${f(L.thick)};
        col = mix(col, cover, worn * 0.8); a *= smoothstep(0.0, 0.1 + aa, pz - step(0.72, sr) * 0.5 * ${f(L.bury)}) * (1.0 - worn * 0.35);
        tilt = -inward * smoothstep(0.4, 0.05, pz) * 0.5;
      }
      // 땅과 맞닿는 곳의 그늘: 해를 등진 쪽이 짙다
      float lee = clamp(dot(inward, SUN), 0.0, 1.0), sd = smoothstep(-0.35 - lee * 0.8, 0.1, M) * (0.22 + lee * 0.42), oa = a + sd * (1.0 - a);
      diffuseColor = vec4(col * a / max(oa, 0.001) * cloudShade(vXZ), oa);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - flatN);') + '\nnormal = normalize(normal + (viewMatrix * vec4(tilt.x, 0.0, tilt.y, 0.0)).xyz);')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (decalOn > 0.5) { vec2 q = (vXZ - decalRect.xy) / decalRect.zw; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 dc = texture2D(decalTex, vec2(q.x, 1.0 - q.y)); vec3 k = decalLinear > 0.5 ? pow(dc.rgb, vec3(2.2)) * 1.6 : dc.rgb; gl_FragColor.rgb = mix(gl_FragColor.rgb, k, dc.a); } }`);
  };
  m.customProgramCacheKey = () => `pave-${MAP.id}-${fine}`;
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 1.2; junk.push(g, m); // 얼어붙은 못(1)보다 위
  return [o];
}
