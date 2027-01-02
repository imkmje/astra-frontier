/**
 * 플루비아 「나눠 담기」 · 흘러듦 · 물벼락 · 얕은 여울 · 넘치는 잔 · 궁극기 「하나의 바다」 입체 연출 (그림만, 7.0)
 * 읽는 값: state.pourFx · shoals, 병력의 brimUntil, ultRuns 의 oneSea.
 *
 *  · 흐름       : 물줄기가 활처럼 휘어 몸에서 몸으로 건너간다 (합치기·나누기·흘러듦·궁극기 모두).
 *  · 합치기/나누기 : 물기둥이 솟았다 모인다 / 왕관 모양으로 튀며 벌어진다.
 *  · 스며듦      : 낮은 물마루가 둥글게 밀려 나간다.
 *  · 물벼락      : 하늘에서 굵은 물기둥이 떨어져 왕관 물보라와 물마루로 퍼진다.
 *  · 얕은 여울    : 얕은 물이 고여 잔물결이 번지고 빛방울이 오른다.
 *  · 넘치는 잔    : 아군 둘레에 물이 차올라 큰 몸은 물 껍질, 작은 몸은 도는 물방울을 두른다.
 *  · 하나의 바다   : 물길이 모두 가운데로 모여 거인이 솟고, 세 초마다 큰 파도가 둘레로 밀려 나간다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const AQUA = C(0x4fb8b0), PALE = C(0xc9f2ea), DEEP = C(0x1d5c66), GOLD = C(0xffbe6a), WET = C(0x2a4a48), POOL = C(0x58aca6);
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _u = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, order = 3) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order; }
  begin(): void { this.n = 0; }
  at(x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx * sy * sz) < 1e-7) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  /** 두 점을 잇는 물줄기 (축이 +y) */
  link(a: THREE.Vector3, b: THREE.Vector3, r: number): void { const L = _d.subVectors(b, a).length(); if (this.n >= this.max || L < 1e-3 || r < 1e-3) return; _q.setFromUnitVectors(_u, _d.divideScalar(L)); this.mesh.setMatrixAt(this.n++, _m.compose(_p.addVectors(a, b).multiplyScalar(0.5), _q, _s.set(r, L * 1.06, r))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const water = (c: number, o: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.05, metalness: 0.15, emissive: 0x2a7272, emissiveIntensity: 0.5, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false });
/** 둥근 물마루: 단면(바깥 · 높이 · 거품)을 한 바퀴 이어 붙인 매끈한 띠. 땅 높이를 따라간다 */
const PROFILE: Array<[number, number, number]> = [[-1.3, 0, 0], [-0.7, 0.16, 0], [-0.28, 0.5, 0.05], [-0.04, 0.84, 0.35], [0.2, 1, 1], [0.46, 0.9, 1], [0.3, 0.7, 0.45], [0.2, 0.4, 0.05], [0.42, 0, 0.5]];
class Crests {
  readonly mesh: THREE.Mesh; private n = 0; private readonly P = PROFILE.length; private readonly pos: THREE.BufferAttribute; private readonly nor: THREE.BufferAttribute; private readonly col: THREE.BufferAttribute; private readonly pn: Array<[number, number]>;
  constructor(mat: THREE.MeshStandardMaterial, private readonly max: number, private readonly N = 84) {
    const c = max * N * this.P, g = new THREE.BufferGeometry(), idx: number[] = []; this.pos = new THREE.BufferAttribute(new Float32Array(c * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(c * 3), 3); this.col = new THREE.BufferAttribute(new Float32Array(c * 3), 3);
    for (let w = 0; w < max; w++) for (let i = 0; i < N; i++) for (let j = 0; j < this.P - 1; j++) { const o = w * N * this.P, a = o + i * this.P + j, b = o + ((i + 1) % N) * this.P + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(idx); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', this.col); mat.vertexColors = true; mat.color.set(0xffffff);
    this.pn = PROFILE.map((_, j) => { const a = PROFILE[Math.max(0, j - 1)], b = PROFILE[Math.min(this.P - 1, j + 1)], x = -(b[1] - a[1]), y = b[0] - a[0], L = Math.hypot(x, y) || 1; return [x / L, y / L]; });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; g.setDrawRange(0, 0);
  }
  begin(): void { this.n = 0; }
  add(x: number, z: number, r: number, h: number, w: number, G: (x: number, z: number) => number, turn: number): void {
    if (this.n >= this.max || h < 0.03 || r < 0.3) return; let v = this.n++ * this.N * this.P;
    for (let i = 0; i < this.N; i++) {
      const a = i / this.N * TAU, c = Math.cos(a), s = Math.sin(a), k = h * (0.86 + 0.15 * Math.sin(a * 7 + turn) + 0.1 * Math.sin(a * 13 - turn * 1.7)), rr = r * (1 + 0.018 * Math.sin(a * 5 - turn)), y = G(x + c * rr, z + s * rr) - 0.04, curl = 1 + 0.2 * Math.sin(a * 9 + turn * 1.3);
      for (let j = 0; j < this.P; j++, v++) { const p = PROFILE[j], q = Math.max(0, rr + p[0] * k * 1.15 * w * (p[0] > 0 ? curl : 1)), f = p[2]; this.pos.setXYZ(v, x + c * q, y + p[1] * k, z + s * q); this.nor.setXYZ(v, this.pn[j][0] * c, this.pn[j][1], this.pn[j][0] * s); this.col.setXYZ(v, 0.2 + f * 0.6, 0.55 + f * 0.33, 0.52 + f * 0.33); }
    }
  }
  end(): void { this.mesh.geometry.setDrawRange(0, this.n * this.N * (this.P - 1) * 6); if (this.n) { this.pos.needsUpdate = this.nor.needsUpdate = this.col.needsUpdate = true; } }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
/** 왕관 물보라의 가지: 밑이 넓고 바깥(+x)으로 휘며 끝에 방울 */
function prongGeo(): THREE.BufferGeometry { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 0.4, 0), new THREE.Vector3(0.34, 0.78, 0), new THREE.Vector3(0.62, 1, 0)]), g = new THREE.TubeGeometry(c, 9, 0.1, 7, false), p = g.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i <= 9; i++) { const q = c.getPointAt(i / 9), k = i === 9 ? 1.1 : 1.9 - i * 0.16; for (let j = 0; j <= 7; j++) { const n = i * 8 + j; v.fromBufferAttribute(p, n).sub(q).multiplyScalar(k).add(q); p.setXYZ(n, v.x, v.y, v.z); } } g.computeVertexNormals(); return g; }

export function makePluviaUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex();
  const rings = new Sprites(220, ringT, true, true, 6), glows = new Sprites(200, dot, false, true, 9), pools = new Sprites(260, dot, true, false, 4);
  const beams = new Beams(300, band, true, 9), sparks = new Sparks(520, dot, true);
  const W = water(0x7cc6bd, 0.66), F = new THREE.MeshStandardMaterial({ color: 0xd8efea, roughness: 0.55, emissive: 0x3c6462, emissiveIntensity: 0.3 }), shell = water(0xaee6de, 0.34);
  const ball = new Prop(new THREE.SphereGeometry(1, 12, 9), W, 700), foam = new Prop(new THREE.SphereGeometry(1, 7, 5), F, 700), pipe = new Prop(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), W.clone(), 700), crest = new Crests(water(0xffffff, 0.8), 12), prong = new Prop(prongGeo(), W.clone(), 260), skin = new Prop(new THREE.SphereGeometry(1, 16, 12), shell, 60, 5);
  const props = [ball, foam, pipe, crest, prong, skin], sprites = [rings, glows, pools];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>(), A = new THREE.Vector3(), B = new THREE.Vector3();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'oneSea');
      const held = !!st.shoals?.length || st.units.some((u) => (u.brimUntil ?? 0) > t);
      if (!st.pourFx?.length && !run && !held && sparks.live === 0) { group.visible = false; return; }
      group.visible = true; for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const spray = (key: string, x: number, y: number, z: number, n: number, sp: number, up = 1) => { if (once(key)) for (let i = 0; i < n * n3; i++) { const a = hash(i, x) * TAU, v = sp * (0.35 + hash(i, 2)); sparks.emit(x, y, z, Math.cos(a) * v, (2 + hash(i, 4) * sp) * up, Math.sin(a) * v, 0.45 + hash(i, 6) * 0.45, 0.22 + hash(i, 7) * 0.12, i % 9 ? PALE : GOLD, 1, 11, 0.5, 0.05); } };
      /** 왕관 물보라: 반지름 r, 높이 h */
      const crown = (x: number, y: number, z: number, r: number, h: number, n: number, seed: number) => { if (h > 0.02) for (let i = 0; i < n; i++) { const a = (i + hash(i, seed) * 0.5) / n * TAU, k = h * (0.7 + hash(i, seed + 3) * 0.6), cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r; prong.at(cx, y, cz, k * 0.9, k, k * 1.2, 0, -a, 0); foam.at(cx + Math.cos(a) * k * 0.6, y + k * 1.04, cz + Math.sin(a) * k * 0.6, 0.1 + k * 0.045, 0.12 + k * 0.05, 0.1 + k * 0.045); } };
      /** 둥글게 밀려 나가는 물마루 */
      const wave = (x: number, z: number, r: number, h: number, w = 1) => crest.add(x, z, r, h, w, G, x + r * 0.35);
      const column = (x: number, y0: number, y1: number, z: number, r: number, seed: number) => { const n = 6; for (let i = 0; i < n; i++) { const q = i / n, w = (k: number) => Math.sin(k * 9 - t * 14 + seed) * r * 0.1; A.set(x + w(q), y0 + (y1 - y0) * q, z + w(q + 0.3)); B.set(x + w(q + 1 / n), y0 + (y1 - y0) * (q + 1 / n), z + w(q + 1 / n + 0.3)); pipe.link(A, B, r * (1 - q * 0.15)); } };

      for (const f of st.pourFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S, id = `${f.kind}:${f.at}:${f.x}:${f.y}`;
        if ((f.kind === 'flow' || (f.kind === 'inflow' && f.tx !== undefined)) && age < 0.75) {
          // 활처럼 휘어 건너가는 물줄기: 앞머리가 먼저 닿고 꼬리가 따라온다
          const target = f.uid === undefined ? undefined : st.units.find((u) => u.uid === f.uid), tx = (target?.pos.x ?? f.tx!) * S, tz = (target?.pos.y ?? f.ty!) * S, ty = G(tx, tz), L = Math.hypot(tx - x, tz - z), h = 1.2 + L * 0.22, big = f.kind === 'flow' ? 0.3 + R * 0.28 : 0.2, head = smooth(age / 0.42), tail = smooth((age - 0.22) / 0.45), N = 10;
          const pt = (q: number, o: THREE.Vector3) => o.set(x + (tx - x) * q, y + (ty - y) * q + 0.7 + Math.sin(q * Math.PI) * h, z + (tz - z) * q);
          if (head > tail + 0.01) { for (let i = 0; i < N; i++) { const a = tail + (head - tail) * i / N, b = tail + (head - tail) * (i + 1) / N; pt(a, A); pt(b, B); pipe.link(A, B, big * (0.45 + 0.55 * (i + 1) / N)); } pt(head, A); ball.at(A.x, A.y, A.z, big * 1.5, big * 1.3, big * 1.5); pt(tail, B); ball.at(B.x, B.y, B.z, big * 0.5, big * 0.5, big * 0.5); for (let i = 0; i < 4; i++) { pt(Math.max(0, head - 0.1 - i * 0.12), A); foam.at(A.x + (hash(i, 1) - 0.5) * big * 3, A.y + (hash(i, 2) - 0.3) * big * 3, A.z + (hash(i, 3) - 0.5) * big * 3, big * 0.25, big * 0.25, big * 0.25); } }
          if (age > 0.4) { spray(id, tx, ty + 1, tz, 9, 3.4); rings.add(tx, ty + 0.18, tz, 1.4 + smooth((age - 0.4) / 0.35) * 2.6, f.kind === 'inflow' ? PALE : AQUA, 0.8 * (1 - smooth((age - 0.45) / 0.3)), 0); }
        }
        if (f.kind === 'inflow' && age < 0.7) { const k = 1 - smooth(age / 0.7); crown(x, y + 0.02, z, R * (0.5 + smooth(age / 0.3) * 0.7), (0.5 + R * 0.5) * Math.sin(Math.min(1, age / 0.5) * Math.PI), 7, f.at); pools.add(x, y + 0.07, z, R * 3.4, WET, 0.4 * k); }
        else if (f.kind === 'merge' && age < 1.2) {
          const r = R + 0.2, up = smooth(age / 0.35) * (1 - smooth((age - 0.45) / 0.3)), k = 1 - smooth((age - 0.5) / 0.7); column(x, y, y + 5.2 * up, z, r * 0.75 * (1 - smooth((age - 0.4) / 0.35)) + 0.02, f.at);
          if (age > 0.3) { const q = smooth((age - 0.3) / 0.5); crown(x, y, z, r * (0.9 + q * 1.3), 1.8 * Math.sin(Math.min(1, (age - 0.3) / 0.65) * Math.PI), 12, f.at); wave(x, z, r + q * 2.6, 0.55 * (1 - q)); spray(id, x, y + 1.6, z, 34, 6); } pools.add(x, y + 0.07, z, r * 5, WET, 0.45 * k); rings.add(x, y + 0.2, z, r * 2 + smooth(age / 0.6) * 4, PALE, 0.7 * k, 0); glows.add(x, y + 1.8, z, 3.2, AQUA, 0.5 * up);
        } else if (f.kind === 'split' && age < 1) { const q = smooth(age / 0.45), r = R * (0.5 + q * 1.5); crown(x, y, z, r, 2.3 * Math.sin(Math.min(1, age / 0.6) * Math.PI), 14, f.at); wave(x, z, R + q * 2.4, 0.6 * (1 - q)); spray(id, x, y + 1.2, z, 30, 7); pools.add(x, y + 0.07, z, R * 5, WET, 0.45 * (1 - smooth((age - 0.4) / 0.6))); rings.add(x, y + 0.2, z, R * 2 + q * 5, AQUA, 0.8 * (1 - q), 0); }
        else if (f.kind === 'seep' && age < 0.9) { const q = smooth(age / 0.5), k = 1 - smooth((age - 0.35) / 0.4); wave(x, z, R * (0.15 + 0.85 * q), 1.35 * k); wave(x, z, R * 0.7 * q, 0.7 * k); rings.add(x, y + 0.2, z, R * 2 * q, AQUA, 0.8 * k, 0); pools.add(x, y + 0.06, z, R * 2.3 * q, WET, 0.45 * k); spray(id, x, y + 0.6, z, 26, 9); }
        else if (f.kind === 'fall' && age < 1.9) {
          const r = Math.min(2.5, R * 0.42), hit = 0.16, top = y + 26, down = y + 26 * (1 - smooth(age / hit)), end = smooth((age - 0.42) / 0.25);
          if (end < 1) { column(x, Math.max(y, down), top * (1 - end) + y * end + 0.1, z, r * (1 - end * 0.7), f.at); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + age * 5, yy = y + ((i * 0.37 - age * 3.2) % 1 + 1) % 1 * 16 * (1 - end); A.set(x + Math.cos(a) * r * 1.15, yy, z + Math.sin(a) * r * 1.15); B.set(x + Math.cos(a + 0.3) * r * 1.1, yy + 4, z + Math.sin(a + 0.3) * r * 1.1); pipe.link(A, B, 0.2 * (1 - end)); } glows.add(x, y + 2, z, r * 4, PALE, 0.55 * (1 - end)); }
          if (age > hit) { const a = age - hit, q = smooth(a / 0.55), k = 1 - smooth((a - 0.35) / 0.55); crown(x, y, z, r + R * 0.5 * q, 4 * Math.sin(Math.min(1, a / 0.8) * Math.PI), 18, f.at); crown(x, y, z, r * 0.8 + R * 0.2 * q, 5.4 * Math.sin(Math.min(1, a / 0.6) * Math.PI), 11, f.at + 5); wave(x, z, R * (0.25 + 0.75 * q), 1.9 * k); wave(x, z, R * 0.65 * smooth((a - 0.12) / 0.6), 1 * k); rings.add(x, y + 0.2, z, R * 2 * q, PALE, 0.8 * k, 0); spray(id, x, y + 1, z, 70, 12); if (once(`k${id}`)) vfx.kick = Math.max(vfx.kick, 0.14); }
          pools.add(x, y + 0.06, z, R * 2.2 * smooth(age / 0.5), WET, 0.5 * (1 - smooth((age - 1.1) / 0.8)));
        } else if (f.kind === 'brim' && age < 1.2) { const q = smooth(age / 0.5), k = 1 - smooth((age - 0.45) / 0.7), N = 18; for (let i = 0; i < N; i++) { const a = i / N * TAU + age * 1.5, px = x + Math.cos(a) * R * q, pz = z + Math.sin(a) * R * q, yy = G(px, pz) + 0.3 + smooth(age / 0.9) * 2.2; ball.at(px, yy, pz, 0.26 * k, 0.4 * k, 0.26 * k); } rings.add(x, y + 0.2, z, R * 2 * q, AQUA, 0.85 * k, 0); rings.add(x, y + 0.22, z, R * 1.4 * q, PALE, 0.6 * k, 0); pools.add(x, y + 0.06, z, R * 2, POOL, 0.2 * k); }
        else if (f.kind === 'sea' && age < 2.2) { const q = smooth(age / 0.7), k = 1 - smooth((age - 0.7) / 0.9); wave(x, z, R * (1 - q * 0.86), 1.7 * k); wave(x, z, R * (1 - smooth((age - 0.15) / 0.7) * 0.86) * 0.7, 1.2 * k); const up = smooth((age - 0.3) / 0.4) * (1 - smooth((age - 0.9) / 0.5)); column(x, y, y + 11 * up, z, 2.5 * up, f.at); if (age > 0.6) { const c = age - 0.6; crown(x, y, z, 2.6 + smooth(c / 0.7) * 3.4, 5.5 * Math.sin(Math.min(1, c / 0.95) * Math.PI), 20, f.at); spray(id, x, y + 4, z, 90, 12); if (once(`k${id}`)) vfx.kick = Math.max(vfx.kick, 0.26); } rings.add(x, y + 0.2, z, R * 2 * (1 - q * 0.8), PALE, 0.8 * k, 0); glows.add(x, y + 4, z, 9, AQUA, 0.45 * up); }
        else if (f.kind === 'surge' && age < 1.1) { const q = smooth(age / 0.65), k = 1 - smooth((age - 0.4) / 0.45); wave(x, z, 2 + (R - 2) * q, 2.9 * k, 1.1); wave(x, z, 1.5 + (R - 2) * 0.66 * q, 1.6 * k); rings.add(x, y + 0.22, z, R * 2 * q, PALE, 0.75 * k, 0); pools.add(x, y + 0.06, z, R * 2.2 * q, WET, 0.45 * k); spray(id, x, y + 1, z, 50, 12); if (once(`k${id}`)) vfx.kick = Math.max(vfx.kick, 0.12); }
        else if (f.kind === 'ebb' && age < 1.5) { const q = smooth(age / 0.7), k = 1 - smooth((age - 0.5) / 0.6); crown(x, y, z, 2 + R * 0.5 * q, 5 * Math.sin(Math.min(1, age / 0.9) * Math.PI), 20, f.at); wave(x, z, R * q, 1.8 * k); wave(x, z, R * 0.6 * q, 1.2 * k); rings.add(x, y + 0.2, z, R * 2 * q, AQUA, 0.8 * k, 0); pools.add(x, y + 0.06, z, R * 2, WET, 0.45 * k); spray(id, x, y + 3, z, 80, 11); if (once(`k${id}`)) vfx.kick = Math.max(vfx.kick, 0.16); }
      }

      // 얕은 여울: 얕게 고인 물과 번지는 잔물결
      for (const p of st.shoals ?? []) {
        const age = t - p.at, x = p.x * S, z = p.y * S, R = p.r * S * smooth(age / 0.6), k = smooth(age / 0.4) * smooth((p.until - t) / 0.7), y = G(x, z);
        pools.add(x, y + 0.07, z, R * 2.15, POOL, 0.55 * k); pools.add(x, y + 0.08, z, R * 1.5, DEEP, 0.3 * k); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R * 0.72 * Math.sqrt((i + 1) / 9), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; pools.add(px, G(px, pz) + 0.09, pz, R * 0.8, POOL, 0.34 * k); }
        rings.add(x, y + 0.16, z, R * 2, AQUA, 0.8 * k, 0); for (let i = 0; i < 7; i++) { const c = (t * 0.55 + hash(i, 5)) % 1, s = Math.floor(t * 0.55 + hash(i, 5)), a = hash(i, s % 17) * TAU, d = R * 0.78 * Math.sqrt(hash(i + 3, s % 13)), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; rings.add(px, G(px, pz) + 0.17, pz, R * (0.1 + c * 0.55), PALE, 0.6 * k * (1 - c), 0); }
        const n = Math.round(p.r * S * 2.2); for (let i = 0; i < n; i++) { const a = i / n * TAU, w = 0.97 + 0.03 * Math.sin(t * 2.4 + i * 1.7), px = x + Math.cos(a) * R * w, pz = z + Math.sin(a) * R * w; foam.at(px, G(px, pz) + 0.08, pz, 0.16 * k, 0.07 * k, 0.26 * k, 0, -a, 0); } for (let i = 0; i < 12; i++) { const c = (t * 0.5 + i * 0.37) % 1, a = i * 2.4 + 1, d = R * 0.8 * hash(i, 9), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; ball.at(px, G(px, pz) + 0.2 + c * 2, pz, 0.12 * k * (1 - c), 0.16 * k * (1 - c), 0.12 * k * (1 - c)); }
      }
      // 넘치는 잔을 받은 병력: 보호막이 있으면 물 껍질, 없으면 도는 물방울
      for (const u of st.units) {
        const left = (u.brimUntil ?? 0) - t; if (left <= 0 || u.hp <= 0) continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S, k = smooth(left / 0.4), big = u.shield > 0 && u.buffs.some((b) => b.key === 'plBrim');
        if (big) { const q = 1 + Math.sin(t * 3 + u.uid) * 0.03, w = 1.2 + r * 1.15; skin.at(x, y + w * 0.95, z, w * q * k, w * 1.15 * (2 - q) * k, w * q * k); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 1.3; foam.at(x + Math.cos(a) * w * 1.02, y + w * (0.95 + 0.35 * Math.sin(a * 2 + t)), z + Math.sin(a) * w * 1.02, 0.1 * k, 0.1 * k, 0.1 * k); } rings.add(x, y + 0.15, z, w * 2, AQUA, 0.6 * k, 0); }
        else { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + t * 5.5, d = r + 0.5; ball.at(x + Math.cos(a) * d, y + 1.1 + Math.sin(t * 4 + i * 2) * 0.25, z + Math.sin(a) * d, 0.17 * k, 0.17 * k, 0.17 * k); } rings.add(x, y + 0.14, z, (r + 0.5) * 2, PALE, 0.5 * k, 0); }
      }
      // 하나의 바다: 거인의 발밑에 늘 물이 일렁인다
      if (run && run.kind === 'oneSea') { const u = st.units.find((o) => o.uid === run.uid), x = (u?.pos.x ?? run.x) * S, z = (u?.pos.y ?? run.y) * S, y = G(x, z), age = t - run.start, k = smooth((age - 0.5) / 0.5) * smooth((run.until - t) / 0.4); pools.add(x, y + 0.07, z, 13, POOL, 0.5 * k); pools.add(x, y + 0.08, z, 9, DEEP, 0.35 * k); for (let i = 0; i < 4; i++) { const c = (t * 0.7 + i / 4) % 1; rings.add(x, y + 0.18, z, 5 + c * 10, AQUA, 0.7 * k * (1 - c), 0); } wave(x, z, 3.6 + Math.sin(t * 2.6) * 0.3, 0.9 * k); }
      if (burst.size > 300) burst.clear();
      sparks.tick(dt, ctx.camera); for (const p of props) p.end(); for (const p of sprites) p.end(); beams.end();
    },
    dispose(): void { for (const p of props) p.dispose(); for (const o of [...sprites, beams, sparks]) o.dispose(); disposeTex(dot, ringT, band); },
  };
  return vfx;
}
