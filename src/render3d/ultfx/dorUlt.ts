/**
 * 도르 「어깨 맞대기」 · 발 구르기 · 이랑 갈기 · 새참 · 궁극기 「성문이 걷는다」 입체 연출 (그림만, 5.193)
 * 읽는 값: state.phalanxes(줄), stoneFx(자리 표시·발 구르기·새참·성문이 닫힘), furrows(이랑), ultRuns 의 gateWalk.
 *
 *  · 어깨 맞대기: 줄이 설 자리에 금빛 선이 그어지고, 밀고 나가는 동안 앞에 낮은 빛의 문살과 흙먼지가 인다.
 *  · 발 구르기  : 발밑에서 땅이 갈라져 금빛이 새고 돌조각이 튀어 오른다.
 *  · 이랑 갈기  : 흙이 두 줄로 일어나 골을 이루고, 그 사이에 새싹이 돋는다.
 *  · 새참       : 병력 머리 위에 김이 나는 둥근 빵이 떠올랐다 사라진다.
 *  · 성문이 걷는다: 땅에서 큰 성문이 솟아 쿵쿵 걸어 나가고, 끝에서 두 문짝이 힘껏 닫힌다.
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
const GOLD = C(0xffc25a), PALE = C(0xffe9b8), DUST = C(0xb8a68c), SOIL = C(0x4a3826), STEAM = C(0xf4ece0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const tint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
};

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

const join = (p: THREE.BufferGeometry[]) => mergeGeometries(p.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); return o; }), false)!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
/** 성문 기둥 (높이 1, 밑이 0): 세 토막과 금 띠. 앞이 +x */
const pillarGeo = () => join([box(0.24, 0.1, 0.24, 0, 0.05, 0, 0x9b9789), box(0.3, 0.04, 0.3, 0, 0.02, 0, 0x6d6a60), box(0.19, 0.34, 0.19, 0, 0.27, 0, 0xc4c0b2), box(0.205, 0.03, 0.205, 0, 0.455, 0, 0xd2a24a), box(0.18, 0.36, 0.18, 0, 0.65, 0, 0xb3afa1), box(0.205, 0.03, 0.205, 0, 0.845, 0, 0xd2a24a), box(0.24, 0.13, 0.24, 0, 0.925, 0, 0xc4c0b2), box(0.012, 0.26, 0.03, 0.099, 0.65, 0, 0xffd27a), box(0.012, 0.2, 0.03, 0.1, 0.27, 0, 0xffd27a)]);
/** 들보 (길이 1 이 z 방향, 밑이 0) */
const lintelGeo = () => join([box(1.5, 1, 1, 0, 0.5, 0, 0xc4c0b2), box(1.66, 0.2, 1.06, 0, 1.06, 0, 0xd2a24a), box(1.9, 0.5, 1.12, 0, 1.4, 0, 0x9b9789), box(1.4, 0.36, 0.86, 0, 1.8, 0, 0xc4c0b2), box(0.06, 0.16, 0.3, 0.78, 0.5, -0.27, 0xffd27a), box(0.06, 0.16, 0.3, 0.78, 0.5, 0.27, 0xffd27a), box(0.12, 0.6, 0.08, 0.79, 0.5, 0, 0xffe6a8)]);
/** 문짝 한 짝 (경첩이 z=0, 너비 1 이 +z, 높이 1) */
const leafGeo = () => join([box(0.1, 1, 0.98, 0, 0.5, 0.5, 0x9b9789), box(0.13, 0.86, 0.8, 0, 0.5, 0.5, 0xc4c0b2), box(0.15, 0.04, 0.86, 0, 0.78, 0.5, 0xd2a24a), box(0.15, 0.04, 0.86, 0, 0.24, 0.5, 0xd2a24a), box(0.15, 0.5, 0.05, 0, 0.51, 0.3, 0xd2a24a), box(0.15, 0.5, 0.05, 0, 0.51, 0.72, 0xd2a24a), box(0.15, 0.9, 0.03, 0, 0.5, 0.965, 0xffd27a)]);
const rockGeo = () => tint(new THREE.DodecahedronGeometry(0.5, 0), 0xb0ab9c);
const clodGeo = () => tint(new THREE.IcosahedronGeometry(0.5, 0).scale(1.3, 0.75, 1), 0x6e5438);
const sproutGeo = () => join([tint(new THREE.ConeGeometry(0.12, 0.9, 4).rotateZ(0.5).translate(0.2, 0.4, 0), 0x86b04a), tint(new THREE.ConeGeometry(0.12, 0.9, 4).rotateZ(-0.5).translate(-0.2, 0.4, 0), 0x9cc45a)]);
/** 새참: 칼집을 낸 둥근 빵 */
const breadGeo = () => join([tint(new THREE.SphereGeometry(0.5, 10, 6).scale(1.25, 0.72, 0.95), 0xc98a46), box(0.12, 0.08, 0.6, -0.25, 0.33, 0, 0xf3d9a4), box(0.12, 0.08, 0.66, 0.02, 0.36, 0, 0xf3d9a4), box(0.12, 0.08, 0.6, 0.29, 0.32, 0, 0xf3d9a4)]);

export function makeDorUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(60, ringT, true, true, 6), glows = new Sprites(160, dot, false, true, 9), pools = new Sprites(110, dot, true, false, 4), dust = new Sprites(260, puffT, false, false, 7);
  const lines = new Beams(420, band, false, 10), sparks = new Sparks(260, dot, true);
  const paint = (k = 0.5) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05, emissive: 0x2a2010, emissiveIntensity: k, flatShading: true, vertexColors: true });
  const pillar = new Prop(pillarGeo(), paint(), 8), lintel = new Prop(lintelGeo(), paint(), 4), leaf = new Prop(leafGeo(), paint(), 8), rock = new Prop(rockGeo(), paint(), 220), clod = new Prop(clodGeo(), paint(0.2), 520), sprout = new Prop(sproutGeo(), paint(), 160), bread = new Prop(breadGeo(), paint(), 40);
  const props = [pillar, lintel, leaf, rock, clod, sprout, bread], sprites = [rings, glows, pools, dust];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), lines.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), runs = st.ultRuns?.filter((r) => r.kind === 'gateWalk') ?? [];
      if (!st.phalanxes?.length && !st.stoneFx?.length && !st.furrows?.length && !runs.length && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) lines.add(ax, ay, az, bx, by, bz, w * k, col, 1); };

      // 어깨 맞대기: 앞줄 자리의 선 · 밀 때 앞에 서는 빛의 문살과 흙먼지
      for (const p of st.phalanxes ?? []) {
        const c = Math.cos(p.ang), n = Math.sin(p.ang), push = t >= p.goAt && t < p.backAt, on = smooth((t - p.at) / 0.4) * smooth((p.until - t) / 0.4), H = p.half * S + 1.2, x = p.x * S + c * 1.7, z = p.y * S + n * 1.7, N = Math.max(4, Math.round(H * 2 / 2.4));
        const pt = (q: number, f = 0): [number, number] => [x - n * H * q + c * f, z + c * H * q + n * f];
        for (let i = 0; i < N; i++) { const [ax, az] = pt(-1 + 2 * i / N), [bx, bz] = pt(-1 + 2 * (i + 1) / N); line(ax, G(ax, az) + 0.22, az, bx, G(bx, bz) + 0.22, bz, push ? 0.5 : 0.32, GOLD, on); line(ax, G(ax, az) + 0.26, az, bx, G(bx, bz) + 0.26, bz, 0.13, PALE, on); }
        for (let i = 0; i <= N; i++) { // 문살: 설 때는 낮고, 밀 때는 어깨 높이까지 오른다
          const q = -1 + 2 * i / N, [ax, az] = pt(q), y = G(ax, az), h = (push ? 2.5 : 1) * on * (0.85 + 0.15 * Math.sin(t * 7 + i)); line(ax, y + 0.2, az, ax, y + 0.2 + h, az, push ? 0.24 : 0.15, GOLD, on);
          pools.add(ax, y + 0.08, az, 3.4, GOLD, (push ? 0.34 : 0.2) * on);
        }
        if (push) for (let i = 0; i < N * 2 * n3; i++) { const q = -1 + 2 * (i + 0.5) / (N * 2 * n3), g = (t * 1.9 + hash(i, 3)) % 1, [ax, az] = pt(q, 0.4 + g * 1.2); dust.add(ax, G(ax, az) + 0.4 + g * 1.6, az, 1.8 + 3 * g, DUST, 0.6 * (1 - g) * on); if (hash(i, Math.floor(t * 14)) > 0.86) sparks.emit(ax, G(ax, az) + 0.3, az, c * 6 + (hash(i, 5) - 0.5) * 5, 4 + 3 * hash(i, 7), n * 6 + (hash(i, 9) - 0.5) * 5, 0.4, 0.6, PALE); }
        if (push && once(`p:${p.id}`)) vfx.kick = Math.max(vfx.kick, 0.05);
      }
      // 이랑: 골 하나에 두둑 두 줄, 가운데 새싹
      for (const f of st.furrows ?? []) {
        const x = f.x * S, z = f.y * S, dx = f.x2 * S - x, dz = f.y2 * S - z, L = Math.hypot(dx, dz) || 1, R = f.half * S, nx = -dz / L, nz = dx / L, up = (v: number) => smooth((t - f.at - v * 0.45) / 0.22), end = smooth((f.until - t) / 0.7), rows = 2, N = Math.min(40, Math.round(L / 0.62));
        for (let i = 0; i < N; i++) {
          const v = (i + 0.5) / N, k = up(v) * end; if (k <= 0) continue;
          for (let r = -rows; r <= rows; r += 2) { const o = r / rows * R * 0.82 + (hash(i, r + 5) - 0.5) * 0.7, px = x + dx * v + nx * o, pz = z + dz * v + nz * o, s = 0.7 + 0.75 * hash(i, r + 9); clod.put(px, G(px, pz) - 0.1 + 0.16 * k, pz, s * 1.2, s * 0.85 * k, s * 1.15, hash(i, r + 2) * 0.7, hash(i, r + 4) * TAU, hash(i, r + 6) * 0.6); }
          const mx = x + dx * v, mz = z + dz * v; if (i % 3 === 0) pools.add(mx, G(mx, mz) + 0.05, mz, R * 2.7, SOIL, 0.5 * k);
          if (i % 2) { const o = (hash(i, 21) - 0.5) * R * 0.7, px = mx + nx * o, pz = mz + nz * o, g = smooth((t - f.at - v * 0.45 - 0.5) / 0.9) * end; sprout.put(px, G(px, pz) + 0.04, pz, g * 0.95, g * 0.95, g * 0.95, 0, hash(i, 2) * TAU, Math.sin(t * 2.2 + i) * 0.1); }
          const g = (t - f.at - v * 0.45) / 0.6; if (g > 0 && g < 1) for (const e of [-1, 1]) { const px = mx + nx * R * e * (0.6 + 0.5 * g), pz = mz + nz * R * e * (0.6 + 0.5 * g); dust.add(px, G(px, pz) + 0.5 + g * 1.4, pz, 2 + 2.4 * g, DUST, 0.6 * (1 - g)); }
        }
        const g = (t - f.at) / 0.55; if (g > 0 && g < 1) { const px = x + dx * g, pz = z + dz * g, py = G(px, pz); glows.add(px, py + 0.8, pz, 5, GOLD, 0.8); for (let j = 0; j < 3; j++) sparks.emit(px, py + 0.4, pz, nx * (hash(j, t * 60) - 0.5) * 14, 6 + 4 * hash(j, 3), nz * (hash(j, t * 60) - 0.5) * 14, 0.5, 0.7, PALE); }
      }
      for (const f of st.stoneFx ?? []) {
        const age = t - f.at, x = f.x * S, z = f.y * S, y = G(x, z), sd = f.x * 0.13 + f.y * 0.37, key = `${f.kind}:${f.at.toFixed(3)}:${f.x | 0}:${f.y | 0}`; if (age < 0) continue;
        if (f.kind === 'mark') { if (age > 0.7) continue; const q = age / 0.7; rings.add(x, y + 0.2, z, (f.r * S * 2 + 1.6) * (1.5 - 0.5 * smooth(q)), GOLD, 1.5 * (1 - q), 0); glows.add(x, y + 1 + q * 2.4, z, 2.6 * (1 - q), PALE, 0.7 * (1 - q)); }
        else if (f.kind === 'stomp') {
          if (age > 1.1) continue; const R = f.r * S, q = Math.min(1, age / 0.4), k = 1 - smooth((age - 0.25) / 0.8);
          rings.add(x, y + 0.2, z, R * 2 * smooth(q), GOLD, 1.8 * (1 - q), 0); if (age < 0.25) glows.add(x, y + 0.8, z, 6 * (1 - age / 0.25), PALE, 0.9);
          for (let i = 0; i < 6; i++) { // 갈라진 금
            const a = sd + i / 6 * TAU; let px = x, pz = z; for (let j = 1; j <= 3; j++) { if (j / 3 > q + 0.34) break; const b = a + (hash(i, j + sd) - 0.5) * 0.7, r = R * 0.92 * j / 3, qx = x + Math.cos(b) * r, qz = z + Math.sin(b) * r; line(px, G(px, pz) + 0.14, pz, qx, G(qx, qz) + 0.14, qz, 0.4 - j * 0.08, GOLD, k); px = qx; pz = qz; }
          }
          for (let i = 0; i < Math.round(9 * n3) + 3; i++) { const a = sd * 3 + i * 2.4, r = R * (0.35 + 0.6 * hash(i, sd)), v = 5 + 5 * hash(i, 4), h = v * age - 11 * age * age, px = x + Math.cos(a) * r * (0.6 + 0.4 * q), pz = z + Math.sin(a) * r * (0.6 + 0.4 * q), s = (0.45 + 0.55 * hash(i, 8)) * smooth((1.1 - age) / 0.3); if (h > -0.3) rock.put(px, G(px, pz) + Math.max(0.1, h), pz, s, s, s, age * 5 + i, i, age * 4); }
          for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + sd, r = R * smooth(age / 0.6); dust.add(x + Math.cos(a) * r, y + 0.5 + age, z + Math.sin(a) * r, 2.4 + 2.4 * age, DUST, 0.6 * k * (1 - age / 1.1)); }
          if (once(key)) vfx.kick = Math.max(vfx.kick, 0.045);
        } else if (f.kind === 'snack') {
          if (age > 1.7) continue; const u = f.uid !== undefined ? st.units.find((v) => v.uid === f.uid) : undefined, ux = (u?.pos.x ?? f.x) * S, uz = (u?.pos.y ?? f.y) * S, top = G(ux, uz) + 4.6 + smooth(age / 0.4) * 1.1, k = smooth(age / 0.2) * smooth((1.7 - age) / 0.35), s = 1.15 * k;
          bread.put(ux, top, uz, s, s, s, 0.35, 0.5 + age * 0.9, 0); glows.add(ux, top, uz, 5 * k, GOLD, 0.5 * k); if (age < 0.6) rings.add(ux, G(ux, uz) + 0.2, uz, 6 * smooth(age / 0.6), PALE, 1.2 * (1 - age / 0.6), 0);
          for (let i = 0; i < 3; i++) { const g = (age * 0.9 + i / 3) % 1; dust.add(ux + Math.sin(g * 5 + i * 2) * 0.35, top + 0.6 + g * 1.9, uz, 0.7 + g, STEAM, 0.5 * (1 - g) * k); }
        } else { // 성문이 닫히는 순간
          if (age > 1.2) continue; const a = f.ang ?? 0, R = f.r * S, q = smooth(age / 0.5);
          rings.add(x, y + 0.24, z, R * 3.4 * q, GOLD, 2.2 * (1 - age / 0.8), 0); rings.add(x, y + 0.24, z, R * 2.3 * q, PALE, 1.6 * (1 - age / 0.6), 0); if (age < 0.3) glows.add(x, y + 5, z, 22 * (1 - age / 0.3), PALE, 1);
          for (let i = 0; i < Math.round(30 * n3) + 8; i++) { const b = a + (hash(i, 2) - 0.5) * 2.6, r = R * (0.3 + 1.5 * q * (0.5 + 0.5 * hash(i, 6))), px = x + Math.cos(b) * r, pz = z + Math.sin(b) * r, g = age / 1.2; dust.add(px, G(px, pz) + 0.7 + g * 3, pz, 4 + 4 * g, DUST, 0.75 * (1 - g)); const h = (6 + 9 * hash(i, 9)) * age - 12 * age * age, s = 0.5 + 0.9 * hash(i, 11); if (h > -0.3) rock.put(px, G(px, pz) + Math.max(0.15, h), pz, s, s, s, age * 6 + i, i, age * 3); }
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.16); for (let j = 0; j < 40 * n3; j++) { const b = a + (hash(j, 5) - 0.5) * 2.2, v = 10 + 14 * hash(j, 3); sparks.emit(x, y + 1 + 6 * hash(j, 1), z, Math.cos(b) * v, 3 + 7 * hash(j, 7), Math.sin(b) * v, 0.7, 1, j % 3 ? GOLD : PALE); } }
        }
      }
      for (const r of runs) {
        if (r.kind !== 'gateWalk') continue;
        const c = Math.cos(r.ang), n = Math.sin(r.ang), x = (r.x + c * r.gone) * S, z = (r.y + n * r.gone) * S, H = r.half * S, tall = H * 1.02, age = t - r.start, up = smooth(age / r.rise), out = smooth((r.until - t) / 0.55), sink = (1 - up * out) * tall * 1.35;
        const walk = r.shutAt === undefined && age > r.rise, w = walk ? (age - r.rise) / 0.8 * Math.PI : 0, y = G(x, z) - sink, ry = -r.ang, at2 = (f: number, l: number): [number, number] => [x + c * f - n * l, z + n * f + c * l];
        // 기둥: 번갈아 들렸다 쿵 놓인다
        for (const s of [-1, 1]) {
          const ph = s > 0 ? Math.sin(w) : -Math.sin(w), lift = walk ? Math.max(0, ph) * 1.1 : 0, [px, pz] = at2(walk ? ph * 0.8 : 0, s * H * 0.94); pillar.put(px, y + lift, pz, H * 1.0, tall, H * 1.0, 0, ry, 0);
          if (walk && ph < 0.25 && ph > -0.5) for (let i = 0; i < 4; i++) { const a = i * 1.57 + w, d = H * 0.3 * (1 + (0.25 - ph)); dust.add(px + Math.cos(a) * d, G(px, pz) + 0.7, pz + Math.sin(a) * d, 3.6, DUST, 0.55); }
          glows.add(px + c * H * 0.16, y + tall * 0.65 + lift, pz + n * H * 0.16, 3.4, GOLD, 0.5 * up * out);
        }
        const rock1 = walk ? Math.sin(w) * 0.035 : 0; lintel.put(x, y + tall * 0.94, z, H * 0.17, tall * 0.15, H * 2.3, rock1, ry, 0); glows.add(x + c * H * 0.3, y + tall * 1.01, z + n * H * 0.3, 5, PALE, 0.75 * up * out);
        // 두 문짝: 걷는 동안 활짝 열려 있다가 끝에서 닫힌다
        const shut = r.shutAt === undefined ? 0 : smooth((t - r.shutAt) / 0.14), open = 1.15 * (1 - shut) + (walk ? Math.sin(w * 2) * 0.05 : 0);
        for (const s of [-1, 1]) { const [px, pz] = at2(H * 0.06, s * H * 0.86); leaf.put(px, y + tall * 0.03, pz, H * 0.6, tall * 0.88, H * 0.86, 0, ry + (s > 0 ? Math.PI + open : -open), 0); }
        // 문 사이의 금빛 막
        const k = up * out; for (let i = -4; i <= 4; i++) { const [px, pz] = at2(0, i / 4.6 * H * 0.8), h = tall * (0.62 + 0.14 * Math.sin(t * 3 + i * 1.7)); line(px, y + 0.3, pz, px, y + h, pz, 0.34, i % 2 ? GOLD : PALE, k * (0.5 + 0.3 * Math.sin(t * 5 + i))); }
        const gy = G(x, z); pools.add(x, gy + 0.08, z, H * 3.4, GOLD, 0.4 * k); if (age < r.rise + 0.3 || out < 1) for (let i = 0; i < 16 * n3 + 4; i++) { const [px, pz] = at2((hash(i, 3) - 0.5) * H * 0.9, (hash(i, 7) - 0.5) * H * 2.5), g = (t * 1.5 + hash(i, 1)) % 1; dust.add(px, G(px, pz) + 0.6 + g * 2.6, pz, 3 + 3.6 * g, DUST, 0.75 * (1 - g)); }
        const beat = Math.floor((age - r.rise) / 0.8); if (walk && once(`g:${r.start}:${beat}`)) vfx.kick = Math.max(vfx.kick, 0.07);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); lines.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
