/**
 * 외전 아레나의 허공 다리(스텔라 브리지): 떠 있는 옛 석조 다리의 잘린 단면.
 * 땅 끝의 줄(Heightfield.brim)을 따라 가장자리 돌을 두르고, 그 아래로 다듬은 큰 돌을 층층이 쌓는다.
 * 아래로 갈수록 성기게 빠지고, 떨어져 나간 조각이 허공에 흩어진다. 화면에서 등지는 벽(북쪽을 보는 벽)은 만들지 않는다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../../engine/types';
import { inPolygon } from '../../engine/fieldWorks';
import { CELL, S, type Heightfield } from '../terrain3d';
import { cutMesh, gridIndex } from './clip';
import { carveRock, rockSkin } from './rocks';
import { fieldRng, fieldTime, instanced, trs } from './shared';

const TAU = Math.PI * 2;
/** 층마다의 높이(m). 맨 위는 처마처럼 내민 띠돌 */
const COURSE = [0.75, 1.5, 1.8, 1.5, 1.9, 1.7, 2, 1.8, 2.1];

/** 땅이 끝나는 고리들. n 은 허공 쪽을 보는 방향 */
export interface Rim { len: number; at(s: number): { x: number; z: number; nx: number; nz: number } }
export function rimsOf(hf: Heightfield): Rim[] {
  const cell = CELL, c = cutMesh(gridIndex(hf.nx, hf.nz), hf.brim!), X = (i: number) => hf.x0 + (i % hf.nx) * cell, Z = (i: number) => hf.z0 + Math.floor(i / hf.nx) * cell;
  const P = c.added.map(([a, b, t]) => ({ x: X(a) + (X(b) - X(a)) * t, z: Z(a) + (Z(b) - Z(a)) * t })), base = hf.brim!.length;
  return c.loops.map((l) => {
    const p = l.map((v) => P[v - base]), n = p.length, run = [0]; for (let i = 0; i < n; i++) run.push(run[i] + Math.hypot(p[(i + 1) % n].x - p[i].x, p[(i + 1) % n].z - p[i].z));
    const len = run[n], spot = (s: number) => { const d = ((s % len) + len) % len; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (run[m] <= d) lo = m; else hi = m - 1; } const a = p[lo], b = p[(lo + 1) % n], k = (d - run[lo]) / (run[lo + 1] - run[lo] || 1); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; };
    // 땅 세모는 위에서 보아 시계 반대로 돈다: 나가는 점에서 들어오는 점으로 갈 때 허공은 늘 같은 쪽에 있다
    return { len, at: (s) => { const q = spot(s), a = spot(s - 0.9), b = spot(s + 0.9), l2 = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { ...q, nx: -(b.z - a.z) / l2, nz: (b.x - a.x) / l2 }; } };
  });
}

/** 다듬은 돌: 모서리를 깎고 귀퉁이가 떨어져 나간 상자 (크기 1, +z 가 앞면) */
function hewn(kind: number): THREE.BufferGeometry {
  const r = fieldRng(301 + kind * 7), g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 2), p = g.attributes.position, chips = Array.from({ length: 3 }, () => ({ x: r() < 0.5 ? -0.5 : 0.5, y: r() < 0.5 ? -0.5 : 0.5, k: 0.06 + r() * 0.11 }));
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) < 0.4) x *= 2.55; if (Math.abs(y) < 0.4) y *= 2.4; if (Math.abs(z) < 0.1) z = 0.4; // 안쪽 줄을 모서리로 밀어 깎인 면을 만든다
    const ex = Math.abs(x) > 0.47, ey = Math.abs(y) > 0.47, ez = z > 0.47; if (ex && ez) { x *= 0.93; z -= 0.05; } if (ey && ez) { y *= 0.9; z -= 0.05; } if (ex && ey) { x *= 0.965; y *= 0.95; }
    for (const c of chips) if (z > 0.3) { const d = Math.hypot((x - c.x) * 1.8, y - c.y); if (d < 0.3) { z -= c.k * (1 - d / 0.3) * 1.6; y -= c.y * c.k * 0.5; } }
    p.setXYZ(i, x + Math.sin(y * 9 + kind) * 0.008, y, z + Math.sin(x * 7 + y * 5 + kind * 2) * 0.018);
  }
  const q = g.toNonIndexed(), keep: number[] = [], P = q.attributes.position, a = new THREE.Vector3(); // 뒷면은 벽에 묻힌다
  for (let i = 0; i < P.count; i += 3) { a.set(0, 0, 0); for (let j = 0; j < 3; j++) a.z += P.getZ(i + j); if (a.z < -1.45) continue; for (let j = 0; j < 3; j++) keep.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); o.computeVertexNormals();
  const N = o.attributes.normal, col = new Float32Array(keep.length); for (let i = 0; i < N.count; i++) { const k = N.getZ(i) > 0.9 || N.getY(i) > 0.8 ? 1 : 0.72, y = keep[i * 3 + 1]; col.fill(k * (0.86 + 0.18 * (y + 0.5)), i * 3, i * 3 + 3); }
  o.setAttribute('color', new THREE.BufferAttribute(col, 3)); return o;
}

/** 떠 있는 돌섬: 위는 부서진 포석, 아래는 뿌리처럼 좁아지는 바위. 남은 기둥 밑동 하나 */
function isleGeo(kind: number): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [], r = fieldRng(411 + kind), rock = carveRock(71 + kind * 9, { cuts: 9, strata: 0.6, cracks: 0.8 }, 3, 'boulder'), p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.12 + 0.95 * Math.pow(Math.min(1, y / 0.86), 0.75), a = Math.atan2(p.getZ(i), p.getX(i)); p.setXYZ(i, p.getX(i) * k + (1 - y) * 0.14 * (kind ? 1 : -1), Math.min(y, 0.86 + 0.02 * Math.sin(a * 5)) * 1.5 - 1.29 - (1 - Math.min(1, y * 2)) * 0.3 * (0.5 + 0.5 * Math.sin(a * 3 + kind)), p.getZ(i) * k); }
  const c = rock.attributes.color; for (let i = 0; i < c.count; i++) { const v = 0.4 + 0.6 * Math.min(1, Math.max(0, p.getY(i) + 1.3) / 1.2); c.setXYZ(i, v, v, v); }
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, v: number) => { const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z); q.deleteAttribute('uv'); q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(v), 3)); q.computeVertexNormals(); list.push(q); };
  rock.computeVertexNormals(); list.push(rock.index ? rock.toNonIndexed() : rock);
  for (let i = 0; i < 9; i++) { const a = r() * TAU, d = r() * 0.62; put(new THREE.BoxGeometry(0.2 + r() * 0.2, 0.09 + r() * 0.05, 0.16 + r() * 0.14).rotateY(r() * 0.5).rotateX((r() - 0.5) * 0.2), Math.cos(a) * d, 0.01, Math.sin(a) * d, 0.95 + r() * 0.2); }
  put(new THREE.CylinderGeometry(0.075, 0.085, kind ? 0.55 : 0.28, 9), kind ? 0.2 : -0.25, kind ? 0.3 : 0.18, -0.15, 1.1); put(new THREE.BoxGeometry(0.24, 0.07, 0.24), kind ? 0.2 : -0.25, 0.06, -0.15, 1);
  return mergeGeometries(list)!;
}

/** 돌벽 재질: 전장의 바위 사진을 옅은 돌빛으로 물들이고, 깊어질수록 허공의 남빛에 잠기며 밑면에 별빛이 비친다 */
function wallMat(photo: THREE.Texture, mean?: number): THREE.MeshStandardMaterial {
  const m = rockSkin(photo, [1.12, 1.1, 1.36], [0.3, 0.3, 0.42], 0.4, mean), was = m.onBeforeCompile;
  m.onBeforeCompile = (sh, gl) => {
    was.call(m, sh, gl);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float low = smoothstep(-2.0, -14.0, vWp.y); diffuseColor.rgb *= mix(1.0, 0.42, low) * mix(1.0, 0.62, smoothstep(0.1, -1.3, vWp.y) * (1.0 - 0.45 * smoothstep(-1.3, -4.0, vWp.y)));
        totalEmissiveRadiance += vec3(0.05, 0.085, 0.26) * low * (0.35 + 1.6 * max(0.0, 0.15 - wn.y)) * (0.6 + lum * 2.0);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.018, 0.06), smoothstep(-12.0, -58.0, vWp.y) * 0.8);');
  };
  m.customProgramCacheKey = () => 'skyEdge';
  return m;
}

/** 물결 하나로 만든 0~1 값: 고리를 한 바퀴 돌아도 이어진다 */
const wave = (s: number, len: number, step: number, ph: number): number => { const n = Math.max(1, Math.round(len / step)), a = (s / len) * TAU; return 0.5 + 0.28 * Math.sin(a * n + ph) + 0.22 * Math.sin(a * (n * 2 + 1) + ph * 2.3); };

/** 벽·가장자리 돌·흩어진 조각·돌섬. lean: 절전 화질 */
export function skyEdge(hf: Heightfield, photo: THREE.Texture, mean: number | undefined, lean: boolean, hills: Vec2[][] = [], doors: Vec2[][] = []): THREE.Object3D[] {
  const r = fieldRng(83), mat = wallMat(photo, mean), list: THREE.Matrix4[][] = [[], [], []], tint: number[][] = [[], [], []], back: number[] = [], backN: number[] = [], E = new THREE.Euler(), Q = new THREE.Quaternion(), T = new THREE.Vector3(), Z = new THREE.Vector3();
  const stone = (x: number, y: number, z: number, face: number, sx: number, sy: number, sz: number, v: number, rx = 0, rz = 0) => { const k = Math.floor(r() * 3); list[k].push(new THREE.Matrix4().compose(T.set(x, y, z), Q.setFromEuler(E.set(rx, face, rz, 'YXZ')), Z.set(sx, sy, sz))); tint[k].push(v); };
  const top = (x: number, z: number) => hf.surfaceAt(x, z);
  rimsOf(hf).forEach((rim, q) => {
    const { len, at } = rim, outer = len > 300, ph = q * 1.7, bed = (s: number) => len < 90 ? 3.6 + 1.8 * wave(s, len, 9, ph) : 6 + 6.5 * wave(s, len, 26, ph) + 2.4 * wave(s, len, 7.5, ph + 1);
    const seen = (p: { nz: number }) => p.nz > -0.6;
    // 난간이 남은 자리의 땅 높이는 안쪽에서 잰다 (줄 위의 높이는 꺼진 칸과 섞인다)
    const deck = (p: { x: number; z: number; nx: number; nz: number }) => top(p.x - p.nx * 1.2, p.z - p.nz * 1.2);
    // 별다리가 닿는 어귀: 밟고 건너는 자리라 가장자리 돌이 바닥과 나란하다
    const gate = (p: { x: number; z: number }) => doors.some((v) => inPolygon({ x: p.x / S, y: p.z / S }, v));
    // 1) 가장자리 돌: 고리를 빙 두른다. 몇은 빠지고 몇은 기울었다. 바깥 둘레에는 낮은 난간이 토막토막 남았다
    for (let s = 0; s < len - 0.8;) {
      const L = Math.min(len - s, 1.7 + r() * 1.5), p = at(s + L / 2), y = deck(p), f = Math.atan2(p.nx, p.nz), k = r(); s += L;
      const tall = !lean && k > 0.2 && wave(s, len, 19, ph + 4) > (outer ? 0.6 : 0.82);
      if (gate(p)) { stone(p.x - p.nx * 0.3, y - 0.21, p.z - p.nz * 0.3, f, L * 0.98, 0.44, 1.15, 1.1 + r() * 0.2); continue; }
      if (k < 0.07) continue;
      const sag = k < 0.16 ? 0.12 : 0; stone(p.x - p.nx * (0.34 - sag), y + 0.02 - sag, p.z - p.nz * (0.34 - sag), f, L * 0.95, 0.44, 1.15, 1.18 + r() * 0.3, sag * 1.1, (r() - 0.5) * 0.03);
      if (tall) stone(p.x - p.nx * 0.22, y + 0.5, p.z - p.nz * 0.22, f + (r() - 0.5) * 0.06, L * 0.9, 0.5 + r() * 0.28, 0.6, 1.1 + r() * 0.3, 0, (r() - 0.5) * 0.05);
    }
    // 2) 벽: 층마다 이음매를 엇갈려 쌓는다. 버팀벽 자리는 앞으로 나오고 더 깊이 내려간다
    const pier = (s: number) => { const n = Math.max(1, Math.round(len / 17)), k = (s / len) * n; return Math.abs(k - Math.round(k)) * (len / n) < 1.5; };
    let deep = 0;
    COURSE.forEach((H, c) => {
      for (let s = c % 2 ? -1.3 : 0; s < len - 0.6;) {
        const L = c ? 2 + r() * 2.1 : 2.8 + r() * 1.6, m = s + L / 2, p = at(m); s += L; if (!seen(p)) continue;
        const butt = c > 0 && pier(m), lim = bed(m) + (butt ? 2.6 : 0), mid = deep + H / 2, slack = lim - mid; if (slack < 0) continue;
        if (c > 1 && r() < (slack < 1.8 ? 0.3 : slack < 4 ? 0.09 : 0.02)) continue; // 빠진 돌
        const loose = slack < 1.8 ? 1 : slack < 3.6 ? 0.35 : 0, push = (c ? r() * 0.22 : 0.42) + (butt ? 0.75 : 0) + loose * (r() - 0.35) * 0.7, y = deck(p) - 0.12 - mid - loose * r() * 0.45, f = Math.atan2(p.nx, p.nz);
        stone(p.x + p.nx * (push - 0.75), y, p.z + p.nz * (push - 0.75), f + (r() - 0.5) * (0.03 + loose * 0.25), L * (0.97 - loose * 0.1), H * (0.97 - loose * 0.06), 1.7, (c ? 0.72 : 1) * (0.84 + r() * 0.34), loose * (r() - 0.5) * 0.22, (r() - 0.5) * (0.015 + loose * 0.2));
      }
      deep += H;
    });
    // 3) 뒤채움: 빠진 돌 사이로 별이 비치지 않게, 한 걸음 안쪽에 어두운 돌벽을 세운다. 끝은 들쭉날쭉하다
    const n = Math.round(len / 1.5);
    for (let i = 0; i < n; i++) {
      const a = at((i / n) * len), b = at(((i + 1) / n) * len); if (!seen(a) && !seen(b)) continue;
      const ya = deck(a), yb = deck(b), da = ya - bed((i / n) * len) + 0.4 + (i % 2) * 0.9, db = yb - bed(((i + 1) / n) * len) + 0.4 + ((i + 1) % 2) * 0.9, P = (e: typeof a, y: number) => [e.x - e.nx * 0.95, y, e.z - e.nz * 0.95];
      const A = P(a, ya - 0.05), B = P(b, yb - 0.05), C = P(b, db), D = P(a, da); back.push(...A, ...B, ...C, ...A, ...C, ...D); for (const e of [a, b, b, a, b, a]) backN.push(e.nx, 0, e.nz);
    }
    // 4) 삐져나온 들보: 다리 속을 가로지르던 긴 돌
    if (!lean) for (let s = 4 + r() * 5; s < len - 3; s += 6 + r() * 9) {
      const p = at(s), d = 1.9 + r() * 2.8; if (!seen(p) || pier(s) || d > bed(s) - 1) continue; const f = Math.atan2(p.nx, p.nz), out = 1 + r() * 2, y = deck(p) - d;
      stone(p.x + p.nx * (out / 2 - 0.4), y - out * 0.05, p.z + p.nz * (out / 2 - 0.4), f, 0.75, 0.72, out + 1.6, 1.05 + r() * 0.2, 0.05 + r() * 0.1);
      if (r() < 0.6) stone(p.x + p.nx * (out * 0.4 - 0.4) - p.nz * 1.5, y, p.z + p.nz * (out * 0.4 - 0.4) + p.nx * 1.5, f, 0.75, 0.72, out * 0.7 + 1.4, 1 + r() * 0.2, 0.08);
    }
    // 5) 떨어져 나간 조각: 벽 밑동에서 멀어질수록 잘고 드물다
    for (let s = 0; s < len; s += lean ? 5 : 1.5 + r() * 1.3) {
      const p = at(s); if (!seen(p)) continue; const u = r() * r(), y = deck(p) - bed(s) - 0.6 - u * 13, k = (1.25 - u) * (0.35 + r() * 0.75), o = (r() - 0.25) * (1.6 + u * 5);
      stone(p.x + p.nx * o, y, p.z + p.nz * o, r() * TAU, k * 1.35, k * 0.8, k, 0.85 + r() * 0.35, r() * TAU, r() * TAU);
    }
  });
  // 막힌 언덕의 꼭대기: 무너진 다리 위 건물의 돌이 쌓여 있다
  for (const p of hills) { const V = p.map((v) => ({ x: v.x * S, y: v.y * S })), xs = V.map((v) => v.x), zs = V.map((v) => v.y), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    for (let i = 0; i < (lean ? 24 : 60); i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (![[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].every(([a, b]) => inPolygon({ x: x + a, y: z + b }, V))) continue; const k = 0.8 + r() * 0.9; stone(x, hf.at(x, z) + 0.12 + r() * 0.3, z, r() * TAU, k * 1.6, k * 0.7, k * 1.1, 0.8 + r() * 0.4, (r() - 0.5) * 0.5, (r() - 0.5) * 0.4); } }
  const out: THREE.Object3D[] = [], c = new THREE.Color();
  list.forEach((l, i) => { if (!l.length) return; const im = instanced(hewn(i), mat, l, false); tint[i].forEach((v, j) => im.setColorAt(j, c.setRGB(v, v, v * 1.02))); out.push(im); });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(back, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(backN, 3)); bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(back.length).fill(0.34), 3));
  const wall = new THREE.Mesh(bg, mat); wall.receiveShadow = true; out.push(wall);
  // 6) 돌섬: 다리보다 한참 아래에 떠 있어 디딜 땅으로 보이지 않는다. 북쪽 하늘에 큰 것 몇, 안쪽 허공의 깊은 곳에 작은 것 몇
  const isles: THREE.Matrix4[][] = [[], []], far = lean ? 5 : 13;
  for (let i = 0; i < far; i++) { const s = 4.5 + r() * r() * 11; isles[i % 2].push(trs(((i + 0.2 + r() * 0.6) / far) * (hf.w + 60) - 30, -13 - r() * 20 - s, -22 - r() * 62, r() * TAU, s, s * (0.8 + r() * 0.4), s * (0.7 + r() * 0.3), (r() - 0.5) * 0.24)); }
  if (!lean) for (let i = 0; i < 8; i++) { const s = 2 + r() * 3.5; isles[i % 2].push(trs(((i + 0.3 + r() * 0.4) / 8) * hf.w, -34 - r() * 16, hf.d + 6 + r() * 26, r() * TAU, s, s, s * 0.8, (r() - 0.5) * 0.3)); }
  if (!lean) rimsOf(hf).forEach((rim) => { if (rim.len > 300 || rim.len < 90) return; let x = 0, z = 0; for (let i = 0; i < 16; i++) { const p = rim.at((i / 16) * rim.len); x += p.x / 16; z += p.z / 16; } for (const [dx, dz, y, s] of [[-13, -16, -36, 2.6], [12, 8, -46, 3.4], [2, -4, -56, 2.2]]) isles[(dx & 2) >> 1].push(trs(x + dx, y, z + dz, r() * TAU, s, s, s * 0.8, 0.12)); });
  isles.forEach((l, i) => l.length && out.push(instanced(isleGeo(i), mat, l, false)));
  return out;
}

/** 허공의 하늘: 앞뒤로 겹친 별구름과 별. 깊이가 다른 겹이라 시점이 움직이면 서로 어긋난다 */
export function deepSky(w: number, d: number, lean: boolean): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { fieldTime },
    vertexShader: 'varying vec3 vP; void main() { vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: /* glsl */ `varying vec3 vP; uniform float fieldTime;
      float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      float star(vec2 p, float cell, float keep, float size) {
        vec2 g = p / cell, i = floor(g), c = vec2(h(i + 3.1), h(i + 17.7)) * 0.7 + 0.15; float on = step(keep, h(i + 51.3)), tw = 0.7 + 0.3 * sin(fieldTime * (0.6 + h(i) * 1.6) + h(i + 9.0) * 6.28);
        return on * tw * smoothstep(size, 0.0, length(fract(g) - c)) * (0.4 + 0.6 * h(i + 77.0));
      }
      void main() {
        vec3 v = normalize(vP - cameraPosition); vec2 k = v.xz / max(0.2, -v.y), a = vP.xz, b = a + k * 90.0, c = a + k * 260.0;
        // 먼 구름: 크게 굽이치는 옅은 띠. 가까운 구름: 그 앞을 가리는 어두운 먼지와 가장자리의 빛
        vec2 q = c * 0.006; float m = n(q + 4.0) * 0.6 + n(q * 2.7 + 9.0) * 0.4;
        float band = exp(-pow((c.y * 0.8 + c.x * 0.3 + 40.0) / 150.0 + (m - 0.5) * 1.6, 2.0));
        vec3 col = mix(vec3(0.004, 0.006, 0.02), vec3(0.016, 0.022, 0.07), m);
        col += band * m * m * mix(vec3(0.034, 0.022, 0.11), vec3(0.014, 0.06, 0.11), n(q * 1.3 + 30.0)) + band * smoothstep(0.55, 0.85, m) * vec3(0.06, 0.03, 0.035);
        col += star(c, 9.0, 0.45, 0.07) * vec3(0.6, 0.7, 1.0) * 0.7 * (0.5 + band) + star(c + 40.0, 26.0, 0.55, 0.05) * vec3(1.0, 0.9, 0.74) * 1.6;
        ${lean ? '' : `vec2 e = b * 0.013; float s = n(e + 2.0) * 0.55 + n(e * 2.6 + 5.0) * 0.3 + n(e * 6.1) * 0.15, dust = smoothstep(0.5, 0.72, s);
        col = mix(col, vec3(0.010, 0.012, 0.036), dust * 0.55) + smoothstep(0.4, 0.52, s) * (1.0 - dust) * vec3(0.012, 0.015, 0.05);`}
        col += star(a, 6.0, 0.72, 0.06) * vec3(0.8, 0.88, 1.0) * 1.1;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w + 900, d + 900).rotateX(-Math.PI / 2), mat);
  o.position.set(w / 2, -70, d / 2); o.renderOrder = -5; o.frustumCulled = false; return o;
}
