/**
 * 칼릭스 「적 익히기」 · 탁본 · 주석 달기 · 옛 기록 펼치기 · 궁극기 「천 년의 기록」 입체 연출 (그림만, 5.194)
 * 읽는 값: state.studyFx, study(익힌 종류), 병력의 noted·slabsUntil, ultRuns 의 openBook.
 *
 *  · 적 익히기      : 적 앞에 돌판이 솟아 빛줄기로 위아래를 훑고, 글줄이 하나씩 새겨진다. 둘레의 같은 종류 머리 위에 짧은 획이 뜬다.
 *  · 익힌 종류      : 발밑에 네 귀퉁이 금빛 꺾쇠. 언제나 보이므로 옅게.
 *  · 탁본          : 글이 새겨진 거대한 돌판이 하늘에서 엎어지며 내리찍히고, 들리면 땅에 금빛 글자가 남는다.
 *  · 주석 달기      : 적의 몸을 금빛 글줄이 띠처럼 감고 돌며, 머리 위에 붙임표가 뜬다. 곁의 같은 종류로 실이 이어진다.
 *  · 옛 기록 펼치기  : 아군 둘레를 작은 돌판 넷이 돈다.
 *  · 천 년의 기록    : 하늘에 돌판들이 좌우 두 쪽의 책처럼 펼쳐지고, 익힌 적마다 빛줄기가 내려온다. 끝나면 책이 덮이며 빛이 쏟아진다.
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
/** 돌판 (키 1, 폭 0.72, 가운데가 원점, 앞뒤가 ±x). 앞뒤에 글줄 여덟 */
const slabGeo = () => join([
  box(0.1, 0.92, 0.7, 0, 0, 0, 0x9b9789), box(0.13, 0.84, 0.62, 0, 0, 0, 0xc4c0b2), box(0.115, 0.03, 0.72, 0, 0.45, 0, 0xd2a24a), box(0.115, 0.03, 0.72, 0, -0.45, 0, 0xd2a24a), box(0.1, 0.08, 0.5, 0, 0.5, 0, 0x9b9789),
  ...[-1, 1].flatMap((f) => Array.from({ length: 8 }, (_, i) => { const w = 0.24 + 0.26 * (((i * 7 + 3) % 5) / 4); return box(0.012, 0.034, w, f * 0.068, 0.34 - i * 0.096, (0.5 - w) * 0.5 * (i % 2 ? 1 : -1), 0xffd27a); })),
]);
/** 큰 돌판 (키 1, 폭 0.72, 얇다): 글자처럼 잘게 끊어진 획이 두 단으로 */
const pageGeo = () => join([
  box(0.03, 0.96, 0.72, 0, 0, 0, 0x8d897b), box(0.044, 0.9, 0.66, 0, 0, 0, 0xc4c0b2), box(0.048, 0.86, 0.012, 0, 0, 0, 0x9b9789), box(0.05, 0.014, 0.68, 0, 0.455, 0, 0xb98a3a), box(0.05, 0.014, 0.68, 0, -0.455, 0, 0xb98a3a),
  ...[-1, 1].flatMap((f) => [-1, 1].flatMap((c) => Array.from({ length: 13 }, (_, i) => { const out: THREE.BufferGeometry[] = []; let z = 0.035; for (let j = 0; z < 0.27 && j < 5; j++) { const w = 0.022 + 0.05 * (((i * 5 + j * 3 + c + 1) % 4) / 3); out.push(box(0.006, 0.02, w, f * 0.025, 0.39 - i * 0.065, c * (z + w / 2), 0xd8a448)); z += w + 0.02; } return out; }).flat())),
]);
const rockGeo = () => tint(new THREE.DodecahedronGeometry(0.5, 0), 0xb0ab9c);

export function makeCalixUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(50, ringT, true, true, 6), glows = new Sprites(180, dot, false, true, 9), pools = new Sprites(90, dot, true, false, 4), dust = new Sprites(120, puffT, false, false, 7);
  const lines = new Beams(900, band, false, 10), light = new Beams(160, band, true, 9), sparks = new Sparks(240, dot, true);
  const paint = (k: number) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05, emissive: 0x3a2c12, emissiveIntensity: k, flatShading: true, vertexColors: true });
  const slab = new Prop(slabGeo(), paint(0.9), 260), page = new Prop(pageGeo(), paint(0.7), 14), rock = new Prop(rockGeo(), paint(0.4), 90);
  const props = [slab, page, rock], sprites = [rings, glows, pools, dust];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), lines.mesh, light.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'openBook'), kinds = st.study ? [...(st.study.player?.kinds ?? []), ...(st.study.allyAI?.kinds ?? [])] : [];
      const marked = st.units.some((u) => u.hp > 0 && ((u.noted?.until ?? 0) > t || (u.slabsUntil ?? 0) > t));
      if (!st.studyFx?.length && !run && !kinds.length && !marked && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); lines.begin(ctx.camera); light.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) lines.add(ax, ay, az, bx, by, bz, w * k, col, 1); };
      const cam = ctx.camera.position, face = (x: number, z: number) => Math.atan2(-(cam.z - z), cam.x - x); // 돌판의 +x 가 카메라 쪽을 보게
      const top = (uid: number | undefined, x: number, z: number) => { const u = uid === undefined ? undefined : st.units.find((v) => v.uid === uid); return u ? G(x, z) + 2.2 + u.radius * S * 2.1 : G(x, z) + 4; };

      let sigils = 0;
      for (const u of st.units) {
        if (u.hp <= 0) continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S;
        // 익힌 종류: 발밑 네 귀퉁이 꺾쇠
        if (u.side === 'enemy' && kinds.includes(u.defId) && sigils < 60) {
          sigils++; const R = r * 1.25 + 0.75, L = R * 0.42, hot = !!run && t < run.until, k = hot ? 1 : 0.62, w = hot ? 0.2 : 0.14;
          for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const cx = x + a * R, cz = z + b * R, cy = G(cx, cz) + 0.16; line(cx, cy, cz, cx - a * L, cy, cz, w, GOLD, k); line(cx, cy, cz, cx, cy, cz - b * L, w, GOLD, k); }
        }
        // 주석: 몸을 감고 도는 글줄 띠와 머리 위 붙임표
        if (u.noted && u.noted.until > t) {
          const big = !!u.noted.main, k = smooth((u.noted.until - t) / 0.5) * (big ? 1 : 0.6), R = r * 1.05 + 0.8, h = 1.4 + r * 1.2;
          for (let q = 0; q < (big ? 2 : 1); q++) for (let i = 0; i < 9; i++) { // 끊어진 획들
            const a = t * (q ? -1.5 : 1.9) + i / 9 * TAU, len = 0.2 + 0.26 * hash(i, q + 3), py = y + h * (q ? 0.6 : 1.25) + Math.sin(a + q) * 0.35; line(x + Math.cos(a) * R, py, z + Math.sin(a) * R, x + Math.cos(a + len) * R, py + 0.06, z + Math.sin(a + len) * R, 0.22, i % 3 ? GOLD : PALE, k);
          }
          if (big) { const ty = top(u.uid, x, z) + 1.3 + Math.sin(t * 3) * 0.12; slab.put(x, ty, z, 1.35 * k, 1.35 * k, 1.35 * k, 0, face(x, z), 0); glows.add(x, ty, z, 3, GOLD, 0.3 * k); }
          pools.add(x, y + 0.08, z, R * 3, GOLD, 0.3 * k);
        }
        // 옛 기록: 둘레를 도는 돌판 넷
        if ((u.slabsUntil ?? 0) > t) {
          const left = u.slabsUntil! - t, k = smooth(left / 0.4) * smooth((10.2 - left) / 0.45 + 0.05), R = r * 1.1 + 1.15;
          for (let i = 0; i < 4; i++) { const a = t * 1.5 + i * TAU / 4 + u.uid, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, py = y + 1.5 + r * 0.5 + Math.sin(t * 2 + i * 1.6) * 0.18; slab.put(px, py, pz, 1.15 * k, 1.15 * k, 1.15 * k, 0, -a, 0.08); }
          pools.add(x, y + 0.08, z, R * 2.6, GOLD, 0.26 * k);
        }
      }

      for (const f of st.studyFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const u = f.uid !== undefined ? st.units.find((v) => v.uid === f.uid) : undefined, x = (u?.pos.x ?? f.x) * S, z = (u?.pos.y ?? f.y) * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at.toFixed(3)}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'read') {
          if (age > 1.7) continue; const k = smooth(age / 0.18) * smooth((1.7 - age) / 0.35), a = face(x, z), r = (u?.radius ?? 12) * S, px = x + Math.cos(a) * -(r + 1.6), pz = z - Math.sin(a) * -(r + 1.6), H = 4.4 * k; // 적 뒤에 솟아 앞을 본다
          slab.put(px, G(px, pz) + H * 0.62, pz, H, H, H, 0, a, 0); glows.add(px, G(px, pz) + H * 0.6, pz, 9 * k, GOLD, 0.5 * k);
          const sweep = y + 0.3 + (0.5 - 0.5 * Math.cos(Math.min(1, age / 0.8) * TAU)) * (2.6 + r * 1.5), sx = Math.sin(a), sz = Math.cos(a), W = r + 1.5; if (age < 0.85) { line(x - sx * W, sweep, z - sz * W, x + sx * W, sweep, z + sz * W, 0.4, PALE, 1); light.add(x - sx * W, sweep, z - sz * W, x + sx * W, sweep, z + sz * W, 1.6, GOLD, 0.8); }
          if (age < 0.7) { rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.6), GOLD, 1.3 * (1 - age / 0.7), 0); rings.add(x, y + 0.2, z, (r + 1.4) * 2 * (1.6 - 0.6 * smooth(age / 0.3)), PALE, 1.6 * (1 - age / 0.7), 0); }
          if (once(key)) for (let j = 0; j < 14 * n3; j++) { const b = hash(j, 2) * TAU; sparks.emit(px, G(px, pz) + 1 + 2 * hash(j, 5), pz, Math.cos(b) * 5, 3 + 4 * hash(j, 7), Math.sin(b) * 5, 0.5, 0.7, PALE); }
        } else if (f.kind === 'gasp') {
          if (age > 1) continue; const k = smooth(age / 0.12) * (1 - smooth((age - 0.5) / 0.5)), ty = top(f.uid, x, z) + 0.7, a = face(x, z), sx = Math.sin(a), sz = Math.cos(a);
          for (let i = 0; i < 3; i++) { const w = 0.5 + 0.22 * ((i * 2) % 3), yy = ty + 0.8 - i * 0.42; line(x - sx * w, yy, z - sz * w, x + sx * w, yy, z + sz * w, 0.22, i === 1 ? PALE : GOLD, k); }
        } else if (f.kind === 'press') {
          if (age > 2.2) continue; const hit = 0.16, W = R * 1.5;
          if (age < 0.52) { // 엎어져 떨어지고, 곧 부서져 흩어진다 (적을 오래 가리지 않는다)
            const q = Math.min(1, age / hit), up = age < hit ? (1 - q * q) * 15 : 0.35, k = age < 0.3 ? 1 : 1 - smooth((age - 0.3) / 0.22); page.put(x, y + up, z, W * k, W * k, W * 1.3 * k, 0, 0.35, Math.PI / 2 + (age < hit ? (1 - q) * 0.5 : 0));
          }
          const g = (age - hit) / 0.75; if (g > 0 && g < 1) { rings.add(x, y + 0.24, z, R * 2.5 * smooth(g), GOLD, 2 * (1 - g), 0); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = R * (0.75 + 0.6 * smooth(g)); dust.add(x + Math.cos(a) * r, y + 0.6 + g * 1.8, z + Math.sin(a) * r, 3.2 + 3 * g, DUST, 0.65 * (1 - g)); } }
          if (age > hit) { // 땅에 남는 글자
            const k = 1 - smooth((age - 1.3) / 0.9), c = Math.cos(0.35), s = Math.sin(0.35); for (let i = 0; i < 7; i++) { const w = R * (0.35 + 0.38 * hash(i, 4)), o = (i - 3) / 3.4 * R * 0.8, off = (hash(i, 9) - 0.5) * R * 0.4, ax = x + o * c + (off - w) * s, az = z - o * s + (off - w) * c, bx = x + o * c + (off + w) * s, bz = z - o * s + (off + w) * c; line(ax, G(ax, az) + 0.2, az, bx, G(bx, bz) + 0.2, bz, 0.42, i % 2 ? GOLD : PALE, k); } pools.add(x, y + 0.08, z, R * 2.4, GOLD, 0.4 * k);
            for (let i = 0; i < 16 * n3 + 3; i++) { const b = age - hit, a = i * 2.4, v = 5 + 6 * hash(i, 4), h = v * b - 11 * b * b, r = R * (0.8 + b * 0.7 * hash(i, 6)), s2 = 0.4 + 0.6 * hash(i, 8); if (h > -0.3 && b < 1.1) rock.put(x + Math.cos(a) * r, y + Math.max(0.1, h), z + Math.sin(a) * r, s2, s2, s2, b * 5 + i, i, b * 4); }
            if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.09); for (let j = 0; j < 24 * n3; j++) { const b = hash(j, 2) * TAU; sparks.emit(x + Math.cos(b) * R * 0.8, y + 0.5, z + Math.sin(b) * R * 0.8, Math.cos(b) * 7, 4 + 5 * hash(j, 7), Math.sin(b) * 7, 0.6, 0.8, j % 2 ? GOLD : PALE); } }
          }
        } else if (f.kind === 'note') {
          if (age > 0.7) continue; const k = 1 - smooth(age / 0.7), y1 = y + 1.6; rings.add(x, y + 0.2, z, R * 2 * smooth(age / 0.4), GOLD, 1.2 * k, 0); glows.add(x, y1, z, 7 * k, PALE, 0.8);
          if (u) for (const v of st.units) if (v !== u && v.hp > 0 && v.noted && v.noted.until > t && v.defId === u.defId) { const q = smooth(age / 0.22), vx = v.pos.x * S, vz = v.pos.y * S, vy = G(vx, vz) + 1.6, ex = x + (vx - x) * q, ez = z + (vz - z) * q, ey = y1 + (vy - y1) * q; line(x, y1, z, ex, ey, ez, 0.24, PALE, k); light.add(x, y1, z, ex, ey, ez, 1, GOLD, 0.7 * k); }
        } else if (f.kind === 'open') {
          if (age > 0.9) continue; const q = age / 0.9; rings.add(x, y + 0.22, z, R * 2 * smooth(q * 1.4), GOLD, 1.6 * (1 - q), 0); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = R * smooth(q * 1.4), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, s = 1.5 * (1 - q); slab.put(px, G(px, pz) + 1 + q * 1.6, pz, s, s, s, 0, -a, 0); }
        } else if (f.kind === 'chain') {
          if (age > 0.6) continue; const q = age / 0.6; rings.add(x, y + 0.2, z, R * 2 * smooth(q * 1.3), GOLD, 1.5 * (1 - q), 0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + f.x, r = R * smooth(q) * 0.9, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; line(x + Math.cos(a) * r * 0.55, y + 0.8, z + Math.sin(a) * r * 0.55, px, G(px, pz) + 0.8, pz, 0.28, PALE, 1 - q); }
        } else if (age < 0.7) { // 덮이는 순간: 적마다 빛이 내리꽂힌다
          const k = 1 - smooth(age / 0.7); light.add(x, y, z, x, y + 26, z, 3.4 * k, PALE, 1); line(x, y, z, x, y + 26 * k, z, 0.7, PALE, k); rings.add(x, y + 0.2, z, (3 + R) * 2.4 * smooth(age / 0.5), GOLD, 1.8 * k, 0); glows.add(x, y + 1.4, z, 8 * k, PALE, 0.9);
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.13); for (let j = 0; j < 7 * n3; j++) { const b = hash(j, f.x) * TAU; sparks.emit(x, y + 1, z, Math.cos(b) * 8, 5 + 5 * hash(j, 7), Math.sin(b) * 8, 0.6, 0.9, PALE); } }
        }
      }

      if (run && run.kind === 'openBook') {
        // 책: 화면 위쪽 하늘. 좌우 두 쪽에 돌판 석 장씩 석 줄, 가운데 책등
        const age = t - run.start, left = run.until - t, open = smooth(age / 1) * smooth(left / 0.3 + 0.02), x = run.x * S, z = run.y * S, a = face(x, z), bx = x - Math.cos(a) * 9, bz = z + Math.sin(a) * 9, by = G(x, z) + 15 + Math.sin(t * 0.9) * 0.4, rx = Math.sin(a), rz = Math.cos(a), nx = Math.cos(a), nz = -Math.sin(a), W = 5.2;
        for (const s of [-1, 1]) for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) {
          const d = 0.12 + (c * 3 + r) * 0.05, k = smooth((age - d) / 0.45) * smooth((left + 0.25) / 0.25), fold = (1 - open) * 1.35 + 0.22, u = (c + 0.55) * W * 0.8 * s, px = bx + rx * u * Math.cos(fold) + nx * Math.abs(u) * Math.sin(fold), pz = bz + rz * u * Math.cos(fold) + nz * Math.abs(u) * Math.sin(fold), py = by + (1 - r) * W * 1.06 + Math.sin(t * 1.7 + c * 2 + r) * 0.16; if (k <= 0) continue;
          page.put(px, py, pz, W * k, W * k, W * k, 0, a + s * fold, 0); if ((r + c) % 2 === 0) glows.add(px, py, pz, W * 1.9, GOLD, 0.2 * k * open);
          // 차례로 훑는 글줄
          const row = Math.floor(t * 9 + c * 3 + r * 5) % 8, yy = py + (0.34 - row * 0.096) * W, hw = W * 0.24; line(px + nx * 0.5 - rx * hw, yy, pz + nz * 0.5 - rz * hw, px + nx * 0.5 + rx * hw, yy, pz + nz * 0.5 + rz * hw, 0.34, PALE, k * open);
        }
        glows.add(bx, by, bz, 34, GOLD, 0.34 * open); light.add(bx, by - W * 1.7, bz, bx, by + W * 1.8, bz, 1.6, PALE, 0.9 * open);
        let n = 0; for (const e of st.units) { // 익힌 적에게 내려오는 빛줄기 (멀리 있어도)
          if (e.side !== 'enemy' || e.hp <= 0 || !run.kinds.includes(e.defId) || n >= 40) continue; n++; const ex = e.pos.x * S, ez = e.pos.y * S, ey = G(ex, ez), k = open * smooth((age - 0.5) / 0.5) * (0.7 + 0.3 * Math.sin(t * 4 + e.uid)); light.add(ex, ey, ez, ex, ey + 22, ez, 1.7, GOLD, 0.55 * k); line(ex, ey + 0.2, ez, ex, ey + 9, ez, 0.16, PALE, k); pools.add(ex, ey + 0.08, ez, 4.4 + e.radius * S * 2, GOLD, 0.5 * k);
        }
        if (once(`book:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.08);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); lines.end(); light.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); lines.dispose(); light.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
