/**
 * 모스 「자리 바꾸기」 · 앞에 선 이 · 이리 와 · 돌 던지기 · 불러들이기 · 궁극기 「모두의 앞에」 입체 연출 (그림만, 5.195)
 * 읽는 값: state.swapFx, boulders(남은 바위), ultRuns 의 beforeAll.
 *
 *  · 자리 바꾸기  : 두 자리에 돌 문틀이 솟고 문틈이 빛난다. 두 문 사이를 금빛 발자국 줄이 잇는다.
 *  · 도착        : 땅이 갈라지고 둘레로 돌 조각이 튀어 오른다.
 *  · 앞에 선 이   : 아군이 맞을 때 금빛 실이 모스에게 건너간다.
 *  · 이리 와      : 문짝을 찍은 자리로 고리가 거꾸로 좁아들고, 바깥에서 안으로 획이 빨려 온다.
 *  · 돌 던지기    : 모스에게서 날아온 바위가 박히고, 남은 동안 이끼 낀 채 둘레에 옅은 금빛을 두른다.
 *  · 모두의 앞에  : 돌 문짝 여덟이 모스 둘레에 서서 바깥을 본다. 받아 둔 피해만큼 문틈이 밝아지고, 끝날 때 바깥으로 쏟아져 나간다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const GOLD = C(0xffc25a), PALE = C(0xffe9b8), DUST = C(0xb8a68c);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const tint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
};
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const join = (p: THREE.BufferGeometry[]) => mergeGeometries(p.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); return o; }), false)!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
/** 문짝 (키 1, 폭 0.62, 밑이 원점, 앞이 +x): 가운데 금빛 문틈과 가로대 */
const doorGeo = () => join([
  box(0.1, 0.86, 0.62, 0, 0.43, 0, 0x9b9789), box(0.1, 0.08, 0.5, 0, 0.9, 0, 0x9b9789), box(0.1, 0.05, 0.32, 0, 0.965, 0, 0x9b9789), box(0.13, 0.76, 0.52, 0, 0.43, 0, 0xc4c0b2),
  ...[-1, 1].flatMap((f) => [box(0.012, 0.56, 0.035, f * 0.07, 0.42, 0, 0xffe2a0), box(0.012, 0.56, 0.05, f * 0.07, 0.42, 0.17, 0xd2a24a), box(0.012, 0.56, 0.05, f * 0.07, 0.42, -0.17, 0xd2a24a), box(0.012, 0.055, 0.46, f * 0.07, 0.74, 0, 0xd2a24a)]),
]);
/** 문틀 (키 1, 앞이 +x): 두 기둥과 들보 */
const frameGeo = () => join([
  box(0.16, 0.86, 0.14, 0, 0.43, 0.34, 0xc4c0b2), box(0.16, 0.86, 0.14, 0, 0.43, -0.34, 0xc4c0b2), box(0.2, 0.05, 0.18, 0, 0.1, 0.34, 0xd2a24a), box(0.2, 0.05, 0.18, 0, 0.1, -0.34, 0xd2a24a), box(0.2, 0.13, 0.98, 0, 0.92, 0, 0xb0ac9d), box(0.21, 0.03, 0.9, 0, 0.84, 0, 0xd2a24a),
]);
const chunk = (r: number, x: number, y: number, z: number, hex: number, sy = 1) => tint(new THREE.DodecahedronGeometry(r, 0).scale(1, sy, 1).translate(x, y, z), hex);
const rockGeo = () => chunk(0.5, 0, 0, 0, 0xb0ab9c);
/** 던진 바위 (반지름 1, 밑이 원점 아래): 큰 토막 셋에 이끼와 금 띠 */
const boulderGeo = () => join([
  chunk(0.92, 0, 0.55, 0, 0xb8b3a4, 0.86), chunk(0.6, 0.3, 1.02, -0.22, 0xc4c0b2, 0.8), chunk(0.62, 0.62, 0.28, 0.42, 0x9b9789), chunk(0.55, -0.66, 0.26, 0.38, 0xa8a394, 0.8), chunk(0.5, -0.58, 0.24, -0.5, 0x8d897b), chunk(0.42, 0.72, 0.24, -0.5, 0x9b9789), chunk(0.28, -0.98, 0.12, -0.02, 0x8d897b), chunk(0.26, 0.2, 0.12, 0.98, 0x8d897b),
  chunk(0.42, 0.22, 1.42, -0.18, 0x5c6a40, 0.34), chunk(0.34, -0.5, 0.86, 0.3, 0x66754a, 0.4), chunk(0.26, 0.72, 0.72, 0.38, 0x5c6a40, 0.4), chunk(0.2, -0.62, 0.6, -0.56, 0x66754a, 0.4),
  ...[0, 1, 2, 3, 4].map((i) => tint(new THREE.BoxGeometry(0.045, 0.34 - (i % 2) * 0.1, 0.045).rotateZ(0.5 - i * 0.24).translate(0.55 - i * 0.26, 0.72 + (i % 2) * 0.16, 0.78 - Math.abs(i - 2) * 0.07), 0xe0ac4c)),
]);

export function makeMosUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(50, ringT, true, true, 6), glows = new Sprites(90, dot, false, true, 9), pools = new Sprites(60, dot, true, false, 4), dust = new Sprites(160, puffT, false, false, 7);
  const lines = new Beams(420, band, false, 10), light = new Beams(90, band, true, 9), sparks = new Sparks(240, dot, true);
  const paint = (k: number) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04, emissive: 0x3a2c12, emissiveIntensity: k, flatShading: true, vertexColors: true });
  const door = new Prop(doorGeo(), paint(0.7), 24), frame = new Prop(frameGeo(), paint(0.6), 30), rock = new Prop(rockGeo(), paint(0.35), 160), boulder = new Prop(boulderGeo(), paint(0.25), 10);
  const props = [door, frame, rock, boulder], sprites = [rings, glows, pools, dust];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), lines.mesh, light.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'beforeAll');
      if (!st.swapFx?.length && !st.boulders?.length && !run && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera); light.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) lines.add(ax, ay, az, bx, by, bz, w * k, col, 1); };
      const posOf = (uid: number | undefined, x: number, y: number) => { const u = uid === undefined ? undefined : st.units.find((v) => v.uid === uid); return u ? { x: u.pos.x * S, z: u.pos.y * S } : { x: x * S, z: y * S }; };
      /** 튀어 오르는 돌 조각 */
      const chips = (x: number, z: number, R: number, b: number, n: number, seed: number, v0 = 6) => { const y = G(x, z); for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, v = v0 * (0.7 + 0.8 * hash(i, 4)), h = v * b - 12 * b * b, r = R * (0.55 + 0.35 * hash(i, 9) + b * 0.8 * hash(i, 6)), s2 = 0.45 + 0.75 * hash(i, 8); if (h > -0.3 && b < 1.2) rock.put(x + Math.cos(a) * r, y + Math.max(0.1, h), z + Math.sin(a) * r, s2, s2, s2, b * 5 + i, i, b * 4); } };
      const puffs = (x: number, z: number, R: number, g: number, n: number, k: number) => { if (g <= 0 || g >= 1) return; const y = G(x, z); for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, r = R * (0.6 + 0.65 * smooth(g)); dust.add(x + Math.cos(a) * r, y + 0.6 + g * 1.8, z + Math.sin(a) * r, 3 + 3.2 * g, DUST, k * (1 - g)); } };

      for (const f of st.swapFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at.toFixed(3)}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'swap') {
          if (age > 1.1 || f.x2 === undefined || f.y2 === undefined) continue; const x2 = f.x2 * S, z2 = f.y2 * S, ry = -Math.atan2(z2 - z, x2 - x), len = Math.hypot(x2 - x, z2 - z), H = 3 + R * 2.2;
          const up = smooth(age / 0.14) * smooth((1.1 - age) / 0.3); // 두 자리의 문틀: 솟았다 가라앉는다
          for (const [px, pz, a] of [[x, z, ry], [x2, z2, ry]] as const) { const gy = G(px, pz); frame.put(px, gy - (1 - up) * H * 0.6, pz, H, H * (0.4 + 0.6 * up), H, 0, a, 0); for (let i = -2; i <= 2; i++) { const o = i * H * 0.1, qx = px + Math.sin(a) * o, qz = pz + Math.cos(a) * o; line(qx, gy + 0.2, qz, qx, gy + H * (0.68 + 0.08 * Math.sin(t * 20 + i * 2)), qz, 0.34, i % 2 ? GOLD : PALE, up * (1 - smooth(age / 0.8))); } pools.add(px, gy + 0.08, pz, H * 2.4, GOLD, 0.5 * up); }
          const n = Math.min(26, Math.max(3, Math.floor(len / 1.7))), ux = (x2 - x) / (len || 1), uz = (z2 - z) / (len || 1); // 발자국 줄
          for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, k = smooth((age - q * 0.18) / 0.06) * (1 - smooth((age - 0.35 - q * 0.3) / 0.3)), side = i % 2 ? 0.55 : -0.55, px = x + (x2 - x) * q - uz * side, pz = z + (z2 - z) * q + ux * side, gy = G(px, pz) + 0.2; line(px - ux * 0.5, gy, pz - uz * 0.5, px + ux * 0.5, gy, pz + uz * 0.5, 0.62, i % 2 ? GOLD : PALE, k); }
          const k = 1 - smooth(age / 0.3); if (k > 0 && len > 2) light.add(x, y + 1.6, z, x2, G(x2, z2) + 1.6, z2, 2.4 * k, GOLD, 0.8 * k);
          if (once(key)) for (let j = 0; j < 16 * n3; j++) { const b = hash(j, 2) * TAU, e = j % 2; sparks.emit(e ? x : x2, (e ? y : G(x2, z2)) + 1.2, e ? z : z2, Math.cos(b) * 5, 4 + 4 * hash(j, 7), Math.sin(b) * 5, 0.5, 0.8, j % 3 ? GOLD : PALE); }
        } else if (f.kind === 'land') {
          if (age > 1.8) continue; const q = age / 0.55;
          if (q < 1) { rings.add(x, y + 0.24, z, R * 2.1 * smooth(q), GOLD, 2.2 * (1 - q), 0); rings.add(x, y + 0.26, z, R * 1.5 * smooth(q * 1.3), PALE, 1.8 * (1 - q), 0); glows.add(x, y + 1, z, R * 1.5 * (1 - q), PALE, 0.8); }
          puffs(x, z, R * 0.8, age / 0.85, 12, 0.7); chips(x, z, R * 0.75, age, Math.floor(16 * n3) + 5, f.x, 7);
          const k = 1 - smooth((age - 0.9) / 0.9); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.35 * hash(i, 5), r0 = R * 0.24, r1 = R * (0.62 + 0.36 * hash(i, 3)) * smooth(age / 0.12), rm = (r0 + r1) / 2, am = a + 0.18 * (hash(i, 8) - 0.5) * 2, px = x + Math.cos(am) * rm, pz = z + Math.sin(am) * rm; line(x + Math.cos(a) * r0, y + 0.18, z + Math.sin(a) * r0, px, G(px, pz) + 0.18, pz, 0.36, GOLD, k); const ex = x + Math.cos(a) * r1, ez = z + Math.sin(a) * r1; line(px, G(px, pz) + 0.18, pz, ex, G(ex, ez) + 0.18, ez, 0.24, PALE, k); }
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.1); for (let j = 0; j < 22 * n3; j++) { const b = hash(j, 2) * TAU; sparks.emit(x, y + 0.6, z, Math.cos(b) * 9, 4 + 5 * hash(j, 7), Math.sin(b) * 9, 0.6, 0.8, GOLD); } }
        } else if (f.kind === 'take') {
          if (age > 0.45 || f.x2 === undefined || f.y2 === undefined) continue; const a = posOf(f.uid, f.x, f.y), k = 1 - smooth(age / 0.45), x2 = f.x2 * S, z2 = f.y2 * S, ay = G(a.x, a.z) + 1.4, by = G(x2, z2) + 2.4; let lx = a.x, ly = ay, lz = a.z;
          for (let i = 1; i <= 5; i++) { const q = i / 5, px = a.x + (x2 - a.x) * q, pz = a.z + (z2 - a.z) * q, py = ay + (by - ay) * q + Math.sin(q * Math.PI) * 1.3; line(lx, ly, lz, px, py, pz, 0.24, i % 2 ? GOLD : PALE, k); lx = px; ly = py; lz = pz; }
          const q = smooth(age / 0.3); glows.add(a.x + (x2 - a.x) * q, ay + (by - ay) * q + Math.sin(q * Math.PI) * 1.3, a.z + (z2 - a.z) * q, 2.2, PALE, 0.9 * k); rings.add(a.x, G(a.x, a.z) + 0.2, a.z, (R + 1) * 2, GOLD, 0.9 * k, 0);
        } else if (f.kind === 'come') {
          if (age > 1.3) continue; const c = posOf(f.uid, f.x, f.y), cx = c.x, cz = c.z, cy = G(cx, cz);
          for (let i = 0; i < 3; i++) { const q = (age - i * 0.16) / 0.6; if (q > 0 && q < 1) rings.add(cx, cy + 0.24, cz, R * 2 * (1 - 0.85 * smooth(q)), GOLD, 1.2 * smooth(q * 5) * (1 - q * q), 0); }
          for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + 0.13, q = (age - 0.25 * hash(i, 2)) / 0.65; if (q <= 0 || q >= 1) continue; const r = R * (1 - 0.8 * smooth(q)), l = R * 0.16, x1 = cx + Math.cos(a) * r, z1 = cz + Math.sin(a) * r, x3 = cx + Math.cos(a) * (r + l), z3 = cz + Math.sin(a) * (r + l); line(x1, G(x1, z1) + 0.5, z1, x3, G(x3, z3) + 0.5, z3, 0.42, i % 2 ? GOLD : PALE, Math.sin(q * Math.PI)); }
          puffs(cx, cz, 3, age / 0.7, 8, 0.6); const k = 1 - smooth(age / 0.9); light.add(cx, cy, cz, cx, cy + 9, cz, 2.6 * k, GOLD, 0.7 * k); if (once(key)) vfx.kick = Math.max(vfx.kick, 0.07);
        } else if (f.kind === 'rock') {
          if (age > 1.3) continue; const hit = 0.14; puffs(x, z, R * 0.85, (age - hit) / 0.8, 14, 0.75); if (age > hit) { chips(x, z, R * 0.7, age - hit, Math.floor(18 * n3) + 5, f.y, 7); const g = (age - hit) / 0.5; if (g < 1) rings.add(x, y + 0.24, z, R * 2.15 * smooth(g), GOLD, 2 * (1 - g), 0); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.11); for (let j = 0; j < 14 * n3; j++) { const b = hash(j, 2) * TAU; sparks.emit(x, y + 0.6, z, Math.cos(b) * 8, 4 + 4 * hash(j, 7), Math.sin(b) * 8, 0.5, 0.7, GOLD); } } }
        } else if (f.kind === 'gather') {
          if (age > 0.9) continue; const q = age / 0.9, k = 1 - q; rings.add(x, y + 0.22, z, R * 2 * (1 - 0.7 * smooth(q)), GOLD, 1.7 * k, 0); pools.add(x, y + 0.08, z, R * 2.2, GOLD, 0.5 * k); if (f.x2 !== undefined && f.y2 !== undefined) { const x2 = f.x2 * S, z2 = f.y2 * S; rings.add(x2, G(x2, z2) + 0.22, z2, 9 * smooth(q * 1.6), PALE, 1.7 * k, 0); pools.add(x2, G(x2, z2) + 0.08, z2, 13, GOLD, 0.6 * k); }
        } else if (age < 1.2) { // 돌려주기: 문짝 여덟이 바깥으로 쏟아져 나간다
          const q = age / 0.45, k = 1 - smooth((age - 0.3) / 0.5); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.at * 0.35, r = 4.6 + (R - 4.6) * smooth(q), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, H = 5 * k; door.put(px, G(px, pz), pz, H, H, H * 1.3, 0, -a, -0.5 * smooth(q)); if (q < 1) light.add(x + Math.cos(a) * 3, y + 1.6, z + Math.sin(a) * 3, px, G(px, pz) + 1.6, pz, 2.6 * (1 - q), PALE, 0.9); }
          if (q < 1.4) { const g = q / 1.4; rings.add(x, y + 0.26, z, R * 2.1 * smooth(g), PALE, 2.6 * (1 - g), 0); rings.add(x, y + 0.24, z, R * 1.7 * smooth(g), GOLD, 2.2 * (1 - g), 0); glows.add(x, y + 2, z, 26 * (1 - g), PALE, 0.8 * (1 - g)); }
          puffs(x, z, R * 0.8, age / 1.1, 18, 0.7); chips(x, z, R * 0.7, age, Math.floor(26 * n3) + 6, 1, 9); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.24); for (let j = 0; j < 50 * n3; j++) { const b = hash(j, 2) * TAU, v = 10 + 12 * hash(j, 6); sparks.emit(x, y + 1.4, z, Math.cos(b) * v, 5 + 7 * hash(j, 7), Math.sin(b) * v, 0.8, 1, j % 2 ? GOLD : PALE); } }
        }
      }

      // 남은 바위: 날아와 박히고, 사라질 때 땅으로 꺼진다
      for (const b of st.boulders ?? []) {
        const age = t - b.at, left = b.until - t, x = b.x * S, z = b.y * S, y = G(x, z), W = (b.r - 30) * S * 0.25, f = st.swapFx?.find((v) => v.kind === 'rock' && v.at === b.at && v.x === b.x), q = Math.min(1, age / 0.14); if (age < 0) continue;
        const from = f?.x2 !== undefined && f.y2 !== undefined ? { x: f.x2 * S, z: f.y2 * S } : { x: x - 6, z: z - 4 }, sink = 1 - smooth(left / 0.5), fall = 1 - q;
        boulder.put(x + (from.x - x) * fall * 0.6, y - W * 0.22 + fall * 13 - sink * W * 2, z + (from.z - z) * fall * 0.6, W, W, W, fall * 2.5, b.x * 0.7, fall * 1.6);
        if (q >= 1) { const k = (1 - sink) * smooth((age - 0.2) / 0.4); pools.add(x, y + 0.08, z, b.r * S * 2.2, GOLD, 0.3 * k); rings.add(x, y + 0.2, z, b.r * S * 2, GOLD, (0.55 + 0.12 * Math.sin(t * 2.4)) * k, t * 0.1); }
      }

      if (run && run.kind === 'beforeAll') {
        const age = t - run.start, left = run.until - t, x = run.x * S, z = run.y * S, y = G(x, z), full = Math.min(1, run.bank / 2500), k = smooth(left / 0.25);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.35, u = smooth((age - i * 0.05) / 0.35) * k, r = 4.6 + 0.25 * Math.sin(t * 1.6 + i), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, gy = G(px, pz), H = 4.4; if (u <= 0) continue;
          door.put(px, gy - (1 - u) * H, pz, H, H, H * 0.95, 0, -a, 0); const ox = Math.cos(a) * 0.5, oz = Math.sin(a) * 0.5; line(px + ox, gy + H * 0.16, pz + oz, px + ox, gy + H * 0.7, pz + oz, 0.2 + 0.4 * full, PALE, u * (0.6 + 0.4 * full)); glows.add(px + ox, gy + H * 0.45, pz + oz, 2.4 + 3.4 * full, GOLD, (0.25 + 0.45 * full) * u); }
        pools.add(x, y + 0.08, z, 17 + 6 * full, GOLD, (0.4 + 0.3 * full) * k); rings.add(x, y + 0.2, z, run.radius * S * 2, GOLD, (0.5 + 0.5 * full) * k, -t * 0.06); if (left < 1.2) rings.add(x, y + 0.22, z, run.radius * S * 2 * (left / 1.2), PALE, 1.5, 0);
        if (once(`front:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.12);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); light.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); lines.dispose(); light.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
