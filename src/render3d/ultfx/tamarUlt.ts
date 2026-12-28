/**
 * 폭풍족 「정전기」 · 타마르 「바람 부르기」 · 작살 세례 · 돛 펴기 · 회오리 · 궁극기 「폭풍 전선」 입체 연출 (그림만, 5.190)
 * 읽는 값: state.winds, twisters, harpoons, stormFx (짧은 그림), units 의 volt, ultRuns 의 stormFront.
 *
 *  · 정전기   : 전기가 가득 찬 병력 둘레에 가는 번개가 튀고, 옮겨붙을 때는 꺾인 번개가 적 사이를 잇는다.
 *  · 바람길   : 길게 휘는 바람 줄기와 돛천 조각이 흐르고, 양옆 가장자리에 화살촉이 바람 쪽으로 달린다. 폭풍의 눈은 둥글게 감아 돈다.
 *  · 작살 세례: 구리 작살이 비스듬히 내리꽂히고, 줄이 가운데로 팽팽히 당겨진다.  · 돛 펴기: 돛대가 솟아 돛이 활짝 부푼다.
 *  · 회오리   : 감아 오르는 바람띠 세 층, 널조각과 돌이 돌고, 속에서 번개가 친다.
 *  · 폭풍 전선: 먹구름 벽이 빗발을 뿌리며 밀려가고, 앞에서는 흙먼지가 일며, 벼락이 잇달아 떨어진다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const VOLT = C(0x2f8dff), PALE = C(0x9ad8ff), WHITE = C(0xffffff), AIR = C(0xd6ecf4), COPPER = C(0xd08a52), DUST = C(0xb9a585), DARK = C(0x1b1d21), CLOUD = C(0x4a4d52), CLOUD2 = C(0x74797f), RAIN = C(0xa9c4d8), GOLD = C(0xffd08a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const std = (color: number, r: number, em = 0, ei = 0, vc = false, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: metal, emissive: em, emissiveIntensity: ei, flatShading: true, vertexColors: vc, side: THREE.DoubleSide });
const tint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!o.attributes.uv) o.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return o;
};
const join = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts, false)!;

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 띠: 점들을 따라 폭 w(i) 로 */
function ribbon(path: Array<[number, number, number]>, w: (q: number) => number, tilt: number): THREE.BufferGeometry {
  const v: number[] = [], ix: number[] = [];
  path.forEach(([x, y, z], i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, k = w(i / (path.length - 1)); v.push(x - dz / l * k, y + tilt * k, z + dx / l * k, x + dz / l * k, y - tilt * k, z - dx / l * k); if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o - 1, o + 1, o); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** 바람 줄기: +x 로 길게 뻗어 느슨히 휜다 (길이 10) */
const streamGeo = () => ribbon(Array.from({ length: 22 }, (_, i) => { const q = i / 21; return [-5 + q * 10, Math.sin(q * 4) * 0.25, Math.sin(q * 5.6) * 0.42] as [number, number, number]; }), (q) => 0.17 * Math.sin(Math.PI * Math.min(1, q * 0.97 + 0.02)) ** 0.8, 0.8);
/** 감아 오르는 띠: 반지름 1, 높이 1, 한 바퀴 남짓. 위로 갈수록 벌어진다 */
const coilGeo = () => join([0, 1, 2].map((k) => ribbon(Array.from({ length: 34 }, (_, i) => { const q = i / 33, a = q * 7.4 + k * TAU / 3, r = 0.34 + 0.66 * q ** 1.25; return [Math.cos(a) * r, q, Math.sin(a) * r] as [number, number, number]; }), (q) => 0.012 + 0.04 * Math.sin(Math.PI * q) ** 0.8, 0.22)));
/** 가장자리 화살촉 (바닥에 눕는다, +x) */
const chevGeo = () => { const s = new THREE.Shape([[0.6, 0], [-0.3, 0.5], [-0.62, 0.5], [0.1, 0], [-0.62, -0.5], [-0.3, -0.5]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
/** 구리 작살: 촉이 원점, 자루가 위로 (길이 약 6) */
const harpoonGeo = () => join([tint(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 6).translate(0, 3, 0), 0x6e4a30), tint(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 7).translate(0, 1.2, 0), 0xc27a42), tint(new THREE.ConeGeometry(0.34, 1.3, 4).rotateX(Math.PI).translate(0, 0.45, 0), 0xd08a4c), ...[0, 1, 2].map((i) => tint(new THREE.ConeGeometry(0.11, 0.8, 4).rotateZ(-2.6).translate(0.36, 1.0, 0).rotateY(i / 3 * TAU), 0xc27a42)), tint(new THREE.TorusGeometry(0.24, 0.07, 5, 10).translate(0, 5.4, 0), 0xc27a42), ...[1.9, 3.1, 4.3].map((y) => tint(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 6).translate(0, y, 0), 0xc9b285))]);
/** 부푼 네모 돛: 너비 2, 높이 1, +x 로 부푼다. 붉은 띠 하나 */
function sailGeo(): THREE.BufferGeometry {
  const v: number[] = [], col: number[] = [], a = C(0xe4d2a8), b = C(0xb04c30), at = (u: number, w: number) => [Math.sin(u * Math.PI) ** 0.7 * Math.sin((w * 0.85 + 0.1) * Math.PI) * 0.42, 1 - w, (u - 0.5) * 2 * (0.86 + 0.14 * w)];
  for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { const p = at(i / 8, j / 7), q = at((i + 1) / 8, j / 7), r = at((i + 1) / 8, (j + 1) / 7), s = at(i / 8, (j + 1) / 7), c = j === 2 || j === 3 ? b : a; v.push(...p, ...q, ...r, ...p, ...r, ...s); for (let k = 0; k < 6; k++) col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
/** 돛대: 높이 1 */
const mastGeo = () => join([tint(new THREE.CylinderGeometry(0.016, 0.028, 1, 7).translate(0, 0.5, 0), 0x6e4a30), ...[0.12, 0.5, 0.93].map((y) => tint(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 7).translate(0, y, 0), 0xc27a42)), ...[[0.9, 0.3], [0.52, 0.42]].map(([y, w]) => tint(new THREE.CylinderGeometry(0.012, 0.012, w * 2, 5).rotateX(Math.PI / 2).translate(0, y, 0), 0x4c3220))]);

export function makeTamarUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(40, ringT, true, true, 6), glows = new Sprites(170, dot, false, true, 9), pools = new Sprites(60, dot, true, false, 4), dust = new Sprites(200, puffT, false, false, 7), cloud = new Sprites(300, puffT, false, false, 8);
  const volts = new Beams(700, band, false, 10), halos = new Beams(260, band, true, 9), ropes = new Beams(200, band, false, 8), sparks = new Sparks(320, dot, true);
  const stream = new Prop(streamGeo(), std(0xe4f3f8, 0.7, 0x7fb4c8, 0.5), 110, false), coils = new Prop(coilGeo(), std(0xb9c6cc, 0.8, 0x4a6470, 0.3), 16), chev = new Prop(chevGeo(), new THREE.MeshBasicMaterial({ color: 0x2f86ac, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), 90, false);
  const rag = new Prop(tint(new THREE.PlaneGeometry(1, 0.55, 3, 1), 0xd8c49a), std(0xffffff, 0.9, 0, 0, true), 50), plank = new Prop(tint(new THREE.BoxGeometry(1.7, 0.14, 0.36), 0x7a5638), std(0xffffff, 0.9, 0, 0, true), 40), rock = new Prop(new THREE.DodecahedronGeometry(0.42, 0), std(0x877c6c, 0.95), 40);
  const harpoon = new Prop(harpoonGeo(), std(0xffffff, 0.45, 0, 0, true, 0.35), 30), mast = new Prop(mastGeo(), std(0xffffff, 0.8, 0, 0, true), 4), sail = new Prop(sailGeo(), std(0xffffff, 0.9, 0x3a2c18, 0.5, true), 8);
  const props = [stream, coils, chev, rag, plank, rock, harpoon, mast, sail], sprites = [rings, glows, pools, dust, cloud];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), halos.mesh, volts.mesh, ropes.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'stormFront');
      let live = 0; for (const u of st.units) if (u.hp > 0 && (u.volt ?? 0) >= 1) live++;
      if (!live && !st.winds?.length && !st.twisters?.length && !st.stormFx?.length && !run && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); volts.begin(ctx.camera); halos.begin(ctx.camera); ropes.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; }, beat = Math.floor(t * 18);
      const spray = (x: number, y: number, z: number, n: number, v0: number, up: number, col: THREE.Color, sd: number) => { for (let j = 0; j < Math.ceil(n * n3); j++) { const a = hash(j, sd) * TAU, v = v0 * (0.5 + hash(j, 3) * 0.8); sparks.emit(x, y, z, Math.cos(a) * v, up * (0.5 + hash(j, 5) * 0.8), Math.sin(a) * v, 0.35 + hash(j, 7) * 0.4, 0.45, j % 3 ? col : WHITE, 1.3, 16, 1, 0.8); } };
      // 보통 섞기 띠는 밝기를 낮추면 검어지므로, 옅어질 때는 폭을 줄인다
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) volts.add(ax, ay, az, bx, by, bz, w * Math.min(1, 0.25 + 0.75 * k), col, 1); };
      const rope = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) ropes.add(ax, ay, az, bx, by, bz, w * Math.min(1, 0.2 + 0.8 * k), col, 1); };
      /** 꺾인 번개: 번지는 빛 · 푸른 테 · 흰 심. seed 가 바뀌면 모양이 바뀐다 */
      const bolt = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, jag: number, w: number, k: number, seed: number, fork = 0): void => {
        let px = ax, py = ay, pz = az;
        for (let i = 1; i <= n; i++) {
          const q = i / n, e = i === n ? 0 : jag, x = ax + (bx - ax) * q + (hash(i, seed) - 0.5) * e, y = ay + (by - ay) * q + (hash(i, seed + 7) - 0.5) * e * 0.8, z = az + (bz - az) * q + (hash(i, seed + 13) - 0.5) * e;
          halos.add(px, py, pz, x, y, z, w * 6.5, VOLT, 0.55 * k); line(px, py, pz, x, y, z, w * 2.5, VOLT, k); line(px, py, pz, x, y, z, w, WHITE, k);
          if (fork && i < n - 1 && hash(i, seed + 21) < fork) { const fx = x + (hash(i, seed + 23) - 0.5) * jag * 3.4, fz = z + (hash(i, seed + 25) - 0.5) * jag * 3.4, fy = y + (by - ay) / n * 1.3; line(x, y, z, fx, fy, fz, w * 1.7, VOLT, k); line(x, y, z, fx, fy, fz, w * 0.6, WHITE, k); }
          px = x; py = y; pz = z;
        }
      };

      // 전기가 가득 찬 병력: 몸을 감는 가는 번개와 발치의 푸른 빛
      { let c = 0; const cap = ctx.heavy ? 34 : 18;
        for (const u of st.units) { if (u.hp <= 0 || (u.volt ?? 0) < 1 || c >= cap) continue; c++;
          const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), R = Math.max(0.9, u.radius * S * 0.85), H = ctx.topOf(u), b = Math.floor(t * 9 + u.uid * 0.37), a = hash(b, u.uid) * TAU, h = H * (0.25 + 0.55 * hash(b, u.uid + 3)), a2 = a + 1.1 + hash(b, u.uid + 5);
          pools.add(x, y + 0.09, z, R * 2.9, VOLT, 0.34 + 0.1 * Math.sin(t * 9 + u.uid)); glows.add(x, y + H * 0.55, z, R * 2.2, VOLT, 0.3);
          bolt(x + Math.cos(a) * R, y + h, z + Math.sin(a) * R, x + Math.cos(a2) * R, y + h + (hash(b, u.uid + 9) - 0.5) * H * 0.7, z + Math.sin(a2) * R, 4, 0.55, 0.085, 0.95, b + u.uid);
        } }

      // 바람길
      for (const w of st.winds ?? []) {
        const age = t - w.at, on = smooth(age / 0.5) * smooth((w.until - t) / 0.7), x0 = w.x * S, z0 = w.y * S;
        if (w.eye) { // 폭풍의 눈: 둥글게 감아 도는 바람벽, 안은 고요하다
          const R = w.half * S, y0 = G(x0, z0), n = Math.round(34 * n3) + 10;
          for (let i = 0; i < n; i++) { const a = i / n * TAU + t * (0.9 + 0.35 * hash(i, 2)), r = R * (0.97 + 0.07 * Math.sin(t * 1.3 + i * 2)), px = x0 + Math.cos(a) * r, pz = z0 + Math.sin(a) * r, s = (0.75 + 0.4 * hash(i, 4)) * on; stream.put(px, G(px, pz) + 0.7 + (i % 4) * 1.15 + Math.sin(t * 2 + i) * 0.3, pz, s, s * 1.5, s, 0, -a - Math.PI / 2, 0.05); }
          for (let i = 0; i < 26 * n3; i++) { const a = hash(i, 5) * TAU + t * 0.8, r = R * (0.96 + 0.1 * hash(i, 6)), px = x0 + Math.cos(a) * r, pz = z0 + Math.sin(a) * r; dust.add(px, G(px, pz) + 0.8, pz, 3 + hash(i, 7) * 1.5, DUST, 0.32 * on); }
          for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * 0.55, px = x0 + Math.cos(a) * R, pz = z0 + Math.sin(a) * R; chev.put(px, G(px, pz) + 0.16, pz, 1.2 * on, 1, 1.2 * on, 0, -a - Math.PI / 2, 0); }
          rings.add(x0, y0 + 0.2, z0, R * 2, AIR, 0.9 * on, 0); pools.add(x0, y0 + 0.08, z0, R * 1.9, PALE, 0.13 * on); continue;
        }
        const c = Math.cos(w.ang), s = Math.sin(w.ang), L = w.len * S, H = w.half * S, open = smooth(age / 0.55), fast = w.push ? 1.5 : 1, at = (f: number, l: number): [number, number] => [x0 + c * f - s * l, z0 + s * f + c * l];
        const n = Math.round(30 * n3) + 8;
        for (let i = 0; i < n; i++) { const q = (t * (0.62 + 0.2 * hash(i, 1)) * fast + hash(i, 2)) % 1, f = q * L, l = ((i * 7 % n) / (n - 1) - 0.5) * 2 * H * 0.86 + Math.sin(q * 6 + i) * 0.6; if (f > L * open) continue; const [px, pz] = at(f, l), k = Math.sin(q * Math.PI) ** 0.6 * on, len = (0.75 + 0.55 * hash(i, 3)); stream.put(px, G(px, pz) + 0.7 + hash(i, 4) * 2.8, pz, len * k, k * 1.35, (i % 2 ? 1 : -1) * k * 1.2, 0, -w.ang, Math.sin(q * 5 + i) * 0.07); }
        // 양옆 가장자리 화살촉: 어디까지가 바람길인지
        for (const e of [-1, 1]) for (let i = 0; i < 13; i++) { const f = ((i + t * 2.4 * fast) % 13) / 13 * L; if (f > L * open) continue; const [px, pz] = at(f, e * H), k = 1.35 * on * smooth(f / 4) * smooth((L - f) / 4); chev.put(px, G(px, pz) + 0.16, pz, k, 1, k, 0, -w.ang, 0); }
        for (let i = 0; i < 22 * n3; i++) { const q = (t * 0.7 * fast + hash(i, 8)) % 1, [px, pz] = at(q * L * open, (hash(i, 9) - 0.5) * 2 * H); dust.add(px, G(px, pz) + 0.7, pz, 1.8 + q * 2, DUST, 0.2 * Math.sin(q * Math.PI) * on); }
        for (let i = 0; i < 9 * n3; i++) { const q = (t * 0.55 * fast + hash(i, 11)) % 1, [px, pz] = at(q * L * open, (hash(i, 12) - 0.5) * 1.7 * H), k = 0.8 * Math.sin(q * Math.PI) * on; rag.put(px, G(px, pz) + 1.2 + Math.sin(q * 9 + i) * 0.7 + hash(i, 13) * 1.6, pz, k, k, k, t * 7 + i, t * 3 + i, Math.sin(t * 8 + i) * 0.8); }
        if (w.attack) for (let i = 0; i < 7; i++) { const q = (t * 0.6 + i / 7) % 1, [px, pz] = at(q * L, (hash(i, 14) - 0.5) * 1.6 * H); glows.add(px, G(px, pz) + 1.4, pz, 2.2, GOLD, 0.6 * Math.sin(q * Math.PI) * on); }
        if (age < 0.6) { const [px, pz] = at(L * open, 0); for (let i = -3; i <= 3; i++) { const [qx, qz] = at(L * open, i / 3 * H); dust.add(qx, G(qx, qz) + 1.2, qz, 4.5, AIR, 0.6 * (1 - age / 0.6)); } if (once(`w:${w.id}`)) { vfx.kick = Math.max(vfx.kick, 0.03); spray(px, G(px, pz) + 1, pz, 8, 6, 5, AIR, 3); } }
      }

      // 회오리
      for (const w of st.twisters ?? []) {
        const x = w.x * S, z = w.y * S, y = G(x, z), R = w.r * S, age = t - w.at, on = smooth(age / 0.5) * smooth((w.until - t) / 0.6), H = 13 * on, sway = (h: number): [number, number] => [Math.sin(t * 1.7 + h * 2.6) * 1.1 * h, Math.cos(t * 1.4 + h * 2.2) * 1.1 * h];
        for (let k = 0; k < 4; k++) { const [ox, oz] = sway(k / 3), r = R * (0.62 + 0.13 * k) * on; coils.put(x + ox * 0.6, y - 0.1 + (k % 2) * 0.5, z + oz * 0.6, r, H * (0.8 + 0.1 * k), r, ox * 0.018, -t * (5.2 - k * 0.7) + k * 1.6, -oz * 0.018); }
        for (let i = 0; i < 42 * n3; i++) { const h = ((i + 0.5) / (42 * n3) + t * 0.22) % 1, a = -t * 4.2 + i * 2.4, r = R * (0.22 + 0.62 * h ** 1.2), [ox, oz] = sway(h); dust.add(x + ox + Math.cos(a) * r, y + 0.6 + h * H * 0.92, z + oz + Math.sin(a) * r, 2.4 + h * 3.4, i % 3 ? DUST : CLOUD2, 0.42 * on * Math.sin(Math.PI * (0.12 + h * 0.8))); }
        for (let i = 0; i < 14 * n3; i++) { const h = 0.12 + 0.75 * ((hash(i, 3) + t * 0.13) % 1), a = -t * (3.4 + hash(i, 5)) + i * 1.9, r = R * (0.4 + 0.6 * h), [ox, oz] = sway(h), px = x + ox + Math.cos(a) * r, pz = z + oz + Math.sin(a) * r; (i % 2 ? plank : rock).put(px, y + 0.6 + h * H * 0.85, pz, on, on, on, t * 5 + i, a, t * 4 + i); }
        for (let i = 0; i < 12; i++) { const a = -t * 3 + i / 12 * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; dust.add(px, G(px, pz) + 0.7, pz, 3.4, DUST, 0.5 * on); }
        if (Math.floor(t * 6 + w.id) % 3 === 0) { const b = Math.floor(t * 6 + w.id), a = hash(b, 2) * TAU, a2 = hash(b, 4) * TAU; bolt(x + Math.cos(a) * R * 0.6, y + H * 0.85, z + Math.sin(a) * R * 0.6, x + Math.cos(a2) * R * 0.4, y + H * (0.15 + 0.3 * hash(b, 6)), z + Math.sin(a2) * R * 0.4, 7, 1.5, 0.15, 0.9, beat); glows.add(x, y + H * 0.5, z, 9, PALE, 0.2); }
        rings.add(x, y + 0.2, z, R * 2, AIR, 0.8 * on, 0); pools.add(x, y + 0.09, z, R * 2.1, DARK, 0.42 * on);
      }

      for (const f of st.stormFx ?? []) {
        const age = t - f.at, u = f.uid === undefined ? undefined : st.units.find((q) => q.uid === f.uid), x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), key = `${f.kind}:${f.at.toFixed(3)}:${f.uid ?? (f.x | 0) * 4096 + (f.y | 0)}:${(f.x2 ?? 0) | 0}`;
        if (f.kind === 'arc') {
          if (age < 0 || age > 0.34) continue; const x2 = f.x2! * S, z2 = f.y2! * S, y2 = G(x2, z2), k = 1 - smooth((age - 0.12) / 0.22), d = Math.hypot(x2 - x, z2 - z);
          bolt(x, y + 1.7, z, x2, y2 + 1.5, z2, Math.max(4, Math.min(9, Math.round(d / 1.4))), 1.5, 0.17, k, beat + (f.x2! | 0), 0.35); glows.add(x2, y2 + 1.5, z2, 3.8, VOLT, 0.6 * k); glows.add(x2, y2 + 1.5, z2, 1.5, WHITE, 0.8 * k); pools.add(x2, y2 + 0.1, z2, 5, VOLT, 0.5 * k);
          if (once(key)) spray(x2, y2 + 1.5, z2, 7, 9, 5, PALE, f.x2! | 0);
        } else if (f.kind === 'harpoon') { // f.at 은 닿는 때: 0.3초 전부터 하늘에서 비스듬히
          const R = f.r * S, a = (f.k ?? 0) * 1.7 + 0.5, lx = 0.42, dx = Math.cos(a) * lx, dz = Math.sin(a) * lx;
          if (age < 0) { const q = Math.min(1, -age / 0.32); if (-age < 0.32) { const h = q * 34; harpoon.put(x + dx * h, y + h, z + dz * h, 1.25, 1.25, 1.25, Math.atan(dz) , 0, -Math.atan(dx)); rope(x + dx * (h + 6), y + h + 6, z + dz * (h + 6), x + dx * (h + 22), y + h + 22, z + dz * (h + 22), 0.3, AIR, 0.7); } rings.add(x, y + 0.2, z, R * 2, COPPER, 0.8 * smooth((age + 0.7) / 0.3), 0); continue; }
          if (age < 1.5) { const sink = smooth((age - 1.05) / 0.45), k = 1.25, qv = Math.sin(age * 60) * 0.08 * Math.max(0, 1 - age / 0.25); harpoon.put(x, y - 0.5 - sink * 6, z, k, k, k, Math.atan(dz) + qv, 0, -Math.atan(dx) + qv); const cx = f.x2! * S, cz = f.y2! * S; if (age < 0.8 && Math.hypot(cx - x, cz - z) > 1) { const tx = x + dx * 6, ty = y + 5.6, tz = z + dz * 6, sag = Math.max(0, 1 - age / 0.2) * 1.8; for (let i = 0; i < 6; i++) { const p = i / 6, q = (i + 1) / 6, g = (v: number) => sag * Math.sin(v * Math.PI); rope(tx + (cx - tx) * p, ty + (G(cx, cz) + 1.2 - ty) * p - g(p), tz + (cz - tz) * p, tx + (cx - tx) * q, ty + (G(cx, cz) + 1.2 - ty) * q - g(q), tz + (cz - tz) * q, 0.22, GOLD, 1 - smooth((age - 0.5) / 0.3)); } } }
          if (age < 0.6) { const g = age / 0.6; for (let j = 0; j < 7; j++) { const b = j / 7 * TAU; dust.add(x + Math.cos(b) * (0.8 + g * R * 0.8), y + 0.8 + g, z + Math.sin(b) * (0.8 + g * R * 0.8), 2.4 + 3.6 * g, DUST, 0.7 * (1 - g)); } rings.add(x, y + 0.2, z, R * 2.2 * smooth(g * 1.5), COPPER, 1.5 * (1 - g), 0); }
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.03); spray(x, y + 0.6, z, 12, 8, 9, COPPER, f.x | 0); }
        } else if (f.kind === 'charge') { if (age < 0 || age > 0.7) continue; const H = u ? ctx.topOf(u) : 3, k = 1 - age / 0.7, R = Math.max(1, f.r * S); for (let i = 0; i < 2; i++) { const a = i * Math.PI + age * 9; bolt(x + Math.cos(a) * R, y + 0.2, z + Math.sin(a) * R, x + Math.cos(a + 1.6) * R * 0.7, y + H * 1.15, z + Math.sin(a + 1.6) * R * 0.7, 5, 0.8, 0.12, k, beat + i * 5 + (f.uid ?? 0)); } glows.add(x, y + H * 0.6, z, R * 4, PALE, 0.7 * k); }
        else if (f.kind === 'sail') { // 돛대가 솟고 돛이 펼쳐진다
          if (age > 2.1) continue; const R = f.r * S, up = smooth(age / 0.3), out = smooth((age - 1.6) / 0.45), H = 13 * up * (1 - out), o1 = smooth((age - 0.2) / 0.3), face = -1.05, wv = Math.sin(t * 6) * 0.04;
          mast.put(x, y, z, 13, H, 13, 0, face, 0); for (const [b, h, w, q] of [[0.52, 0.38, 3.9, o1], [0.1, 0.42, 5.2, smooth((age - 0.32) / 0.3)]] as const) sail.put(x + Math.cos(face) * 0.2, y + H * (b + h * (1 - q)), z - Math.sin(face) * 0.2, 6.5 * q * (1 + wv) * (1 - out), H * h * q, w * (1 - out), 0, face, 0);
          for (let i = 0; i < 2; i++) { const q = (age - 0.25 - i * 0.18) / 0.8; if (q > 0 && q < 1) rings.add(x, y + 0.2, z, R * 2.1 * smooth(q), i ? PALE : GOLD, 1.7 * (1 - q), 0); } pools.add(x, y + 0.08, z, R * 2, PALE, 0.32 * smooth(age / 0.3) * (1 - smooth((age - 1.2) / 0.8)));
          if (age > 0.25 && age < 1) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = (age - 0.25) / 0.75, r = R * 0.95 * smooth(q); dust.add(x + Math.cos(a) * r, y + 0.8, z + Math.sin(a) * r, 3.2, AIR, 0.55 * (1 - q)); }
          if (age > 0.25 && once(key)) { vfx.kick = Math.max(vfx.kick, 0.03); spray(x, y + 8, z, 26, 13, 5, PALE, 9); }
        } else if (f.kind === 'lift') { if (age < 0 || age > 0.6) continue; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU, g = age / 0.6; dust.add(f.x * S + Math.cos(a) * (0.5 + g * 1.8), y + 0.6 + g * 1.4, f.y * S + Math.sin(a) * (0.5 + g * 1.8), 1.8 + 2 * g, DUST, 0.65 * (1 - g)); } }
        else if (f.kind === 'bolt') { // 하늘에서 꽂히는 큰 벼락
          if (age < 0 || age > 1.6) continue; const R = f.r * S, k = (1 - smooth((age - 0.14) / 0.24)) * (0.7 + 0.3 * Math.sin(age * 90)), ox = (hash(f.k ?? 0, 3) - 0.5) * 12, oz = -4 - hash(f.k ?? 0, 5) * 8;
          if (age < 0.4) { bolt(x + ox, y + 42, z + oz, x, y, z, 13, 3.6, 0.42, k, beat + (f.k ?? 0) * 31, 0.4); glows.add(x, y + 2, z, 12, PALE, 0.5 * k); glows.add(x, y + 1, z, 4.5, WHITE, 0.8 * k); pools.add(x, y + 0.1, z, R * 4, PALE, 0.5 * k); }
          if (age < 0.6) { const g = age / 0.6; rings.add(x, y + 0.2, z, R * 3 * smooth(g * 1.4), PALE, 1.8 * (1 - g), 0); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; dust.add(x + Math.cos(a) * (0.6 + g * R), y + 0.8 + g * 1.4, z + Math.sin(a) * (0.6 + g * R), 2.4 + 3.2 * g, DUST, 0.7 * (1 - g)); } }
          pools.add(x, y + 0.07, z, R * 2, DARK, 0.6 * (1 - smooth((age - 0.8) / 0.8))); if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.07); spray(x, y + 0.8, z, 26, 15, 13, PALE, (f.x | 0) + (f.k ?? 0)); }
        }
      }

      if (run) { // 폭풍 전선: 밀려가는 먹구름 벽
        const age = t - run.start, c = Math.cos(run.ang), s = Math.sin(run.ang), x0 = run.x * S, z0 = run.y * S, L = run.reach * S, H = run.half * S, f0 = run.gone * S, on = smooth(age / 0.45) * smooth((L - f0) / 7 + 0.25), at = (f: number, l: number): [number, number] => [x0 + c * f - s * l, z0 + s * f + c * l];
        const nc = Math.round(190 * n3);
        for (let i = 0; i < nc; i++) { const l = ((i + 0.5) / nc - 0.5) * 2.15 * H, lay = i % 5, roll = (hash(i, 2) + t * 0.5) % 1, h = lay * 2.6 + hash(i, 3) * 2.2, f = f0 - 1 - lay * 0.9 - roll * 5.5 + Math.sin(t * 1.7 + i) * 0.8 + (lay === 4 ? 2.6 : 0), [px, pz] = at(f, l + Math.sin(t + i) * 0.8); cloud.add(px, G(px, pz) + 1.2 + h, pz, 6.5 + hash(i, 5) * 5, lay > 2 ? CLOUD2 : i % 3 ? CLOUD : DARK, (0.8 - 0.35 * roll) * on); }
        // 앞자락 흙먼지와 바람 줄기
        for (let i = 0; i < 34 * n3; i++) { const l = ((i + 0.5) / (34 * n3) - 0.5) * 2 * H, q = (t * 1.9 + hash(i, 6)) % 1, [px, pz] = at(f0 + 0.5 + q * 4.5, l); dust.add(px, G(px, pz) + 0.7 + q * 1.4, pz, 3 + q * 2.6, DUST, 0.7 * (1 - q) * on); }
        for (let i = 0; i < 24 * n3 + 6; i++) { const q = (t * 1.4 + hash(i, 7)) % 1, l = (hash(i, 8) - 0.5) * 2 * H, [px, pz] = at(f0 - 13 + q * 21, l), k = Math.sin(q * Math.PI) * on; stream.put(px, G(px, pz) + 0.9 + hash(i, 9) * 6, pz, 1.25 * k, 1.5 * k, 1.3 * k, 0, -run.ang, 0.04); }
        // 빗발: 뒤쪽 띠에 비스듬히
        for (let i = 0; i < 110 * n3; i++) { const q = (t * 2.6 + hash(i, 10)) % 1, l = (hash(i, 11) - 0.5) * 2 * H, f = f0 - 2 - hash(i, 12) * 17, h = 13 * (1 - q), [px, pz] = at(f + q * 4, l), [qx, qz] = at(f + q * 4 + 0.9, l); if (f + q * 4 < -2) continue; rope(px, G(px, pz) + h + 2.8, pz, qx, G(qx, qz) + h, qz, 0.13, RAIN, 0.75 * on); }
        // 구름 속 번개
        for (let j = 0; j < 3; j++) { const b = Math.floor(t * 7 + j * 0.33), l = (hash(b, j + 1) - 0.5) * 1.7 * H; if (hash(b, j + 9) < 0.45) continue; const [px, pz] = at(f0 - 1.5, l), [qx, qz] = at(f0 - 0.5, l + (hash(b, j + 4) - 0.5) * 12), y = G(px, pz); bolt(px, y + 9 + hash(b, j) * 4, pz, qx, y + 1 + hash(b, j + 2) * 5, qz, 7, 1.9, 0.2, 0.95 * on, beat + j * 11, 0.3); glows.add(px, y + 8, pz, 10, PALE, 0.22 * on); }
        for (let i = -4; i <= 4; i++) { const [px, pz] = at(f0 - 3, i / 4 * H); pools.add(px, G(px, pz) + 0.1, pz, 17, DARK, 0.22 * on); }
        for (const e of [-1, 1]) for (let i = 0; i < 16; i++) { const f = ((i + t * 3) % 16) / 16 * L, [px, pz] = at(f, e * H), k = 1.4 * smooth(f / 4) * smooth((L - f) / 4) * smooth(age / 0.3) * smooth((run.until - t) / 0.4); chev.put(px, G(px, pz) + 0.16, pz, k, 1, k, 0, -run.ang, 0); }
        if (once(`front:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.08);
      }
      if (burst.size > 500) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); volts.end(); halos.end(); ropes.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); volts.dispose(); halos.dispose(); ropes.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
