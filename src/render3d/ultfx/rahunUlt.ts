/**
 * 라훈 「질주」 · 투창 · 번개 걸음 · 소식이요! · 궁극기 「벼락이 되어」 입체 연출 (그림만, 5.192)
 * 읽는 값: state.dashes(지난 자리), boltTrails, stormFx 의 spear·streak·news, ultRuns 의 twelveCross. 터지는 벼락과 옮겨붙는 번개는 tamarUlt·irmaUlt 가 함께 그린다.
 *
 *  · 질주     : 지난 길을 따라 푸른 띠와 꺾인 번개가 남고, 발밑에서 불똥이 뒤로 튄다. 달리는 라훈 앞에는 바람을 가르는 호가 선다.
 *  · 투창     : 번개를 두른 큰 창이 땅 위를 낮게 꿰뚫고 지나가며, 지난 줄에 불똥과 먼지가 선다.
 *  · 번개 걸음: 떠난 자리와 닿은 자리를 굵은 번개가 잇고, 길에는 잔번개가 땅에 붙어 튄다.
 *  · 소식이요!: 둥근 바람 물결이 퍼지고 편지가 사방으로 날린다.
 *  · 벼락이 되어: 싸움터가 어두워지고, 번개가 적 사이를 잇달아 가로질러 별 모양 자국을 남긴다.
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
const VOLT = C(0x2f8dff), PALE = C(0x9ad8ff), WHITE = C(0xffffff), DARK = C(0x1b1d21), GOLD = C(0xffd08a), DUST = C(0xb9a585), AIR = C(0xd6ecf4);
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
/** 던진 창: +x 가 촉, 길이 약 9 */
const spearGeo = () => join([tint(new THREE.CylinderGeometry(0.11, 0.14, 7, 7).rotateZ(-Math.PI / 2).translate(-3.2, 0, 0), 0x6e4a30), tint(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 8).rotateZ(-Math.PI / 2).translate(0.2, 0, 0), 0x8a5430), tint(new THREE.ConeGeometry(0.5, 2.4, 4).scale(1, 1, 0.45).rotateZ(-Math.PI / 2).translate(1.7, 0, 0), 0xd8935a), tint(new THREE.ConeGeometry(0.3, 0.7, 4).rotateZ(Math.PI / 2).translate(-6.9, 0, 0), 0xa8492e)]);
/** 바람을 가르는 호: +x 로 볼록한 초승달 */
const arcGeo = () => { const v: number[] = []; for (let i = 0; i < 18; i++) { const p = (j: number, k: number) => { const a = (j / 18 - 0.5) * 2.5, w = 0.16 * Math.cos(a * 1.2), r = 1 - k * w; return [Math.cos(a) * r - 0.2, Math.sin(a) * r * 0.9, 0]; }; const a = p(i, 0), b = p(i + 1, 0), c = p(i + 1, 1), d = p(i, 1); v.push(...a, ...b, ...c, ...a, ...c, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g; };
/** 편지: 접힌 종이 한 장 */
const letterGeo = () => join([tint(new THREE.BoxGeometry(1, 0.05, 0.66), 0xf0e6cf), tint(new THREE.BoxGeometry(0.22, 0.08, 0.22), 0xb04c30)]);

export function makeRahunUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(30, ringT, true, true, 6), glows = new Sprites(120, dot, false, true, 9), pools = new Sprites(130, dot, true, false, 4), dust = new Sprites(120, puffT, false, false, 7);
  const volts = new Beams(700, band, false, 10), halos = new Beams(300, band, true, 9), sparks = new Sparks(280, dot, true);
  const paint = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.25, emissive: 0x2a1c10, emissiveIntensity: 0.6, flatShading: true, vertexColors: true, side: THREE.DoubleSide });
  const spear = new Prop(spearGeo(), paint(), 6), arcs = new Prop(arcGeo(), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), 12, false), letter = new Prop(letterGeo(), paint(), 60, false);
  const props = [spear, arcs, letter], sprites = [rings, glows, pools, dust];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), halos.mesh, volts.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'twelveCross'), fx = st.stormFx?.filter((f) => f.kind === 'spear' || f.kind === 'streak' || f.kind === 'news') ?? [];
      if (!st.dashes?.length && !st.boltTrails?.length && !fx.length && !run && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); volts.begin(ctx.camera); halos.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, beat = Math.floor(t * 18), once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const line = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04) volts.add(ax, ay, az, bx, by, bz, w * Math.min(1, 0.25 + 0.75 * k), col, 1); };
      const bolt = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, jag: number, w: number, k: number, seed: number): void => {
        let px = ax, py = ay, pz = az;
        for (let i = 1; i <= n; i++) {
          const q = i / n, e = i === n ? 0 : jag, x = ax + (bx - ax) * q + (hash(i, seed) - 0.5) * e, y = ay + (by - ay) * q + (hash(i, seed + 7) - 0.5) * e * 0.8, z = az + (bz - az) * q + (hash(i, seed + 13) - 0.5) * e;
          halos.add(px, py, pz, x, y, z, w * 6.5, VOLT, 0.5 * k); line(px, py, pz, x, y, z, w * 2.5, VOLT, k); line(px, py, pz, x, y, z, w, WHITE, k); px = x; py = y; pz = z;
        }
      };

      // 질주: 지난 길의 번개 띠 · 앞을 가르는 호 · 뒤로 튀는 불똥
      for (const d of st.dashes ?? []) {
        const h = st.units.find((u) => u.uid === d.uid); if (!h) continue;
        const pts = [...d.trail, { x: h.pos.x, y: h.pos.y, at: t }].filter((p) => t - p.at < 0.75), hot = Math.min(1, d.n / 20);
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i], k = 1 - (t - a.at) / 0.75, ax = a.x * S, az = a.y * S, bx = b.x * S, bz = b.y * S, ay = G(ax, az), by = G(bx, bz);
          halos.add(ax, ay + 1.3, az, bx, by + 1.3, bz, 2 + 3 * k * (0.6 + hot), VOLT, 0.8 * k); line(ax, ay + 1.5, az, bx, by + 1.5, bz, 0.75 * k, PALE, k); line(ax, ay + 0.9, az, bx, by + 0.9, bz, 0.24 * k, WHITE, k);
          pools.add(bx, by + 0.08, bz, 5 * k + 1, VOLT, 0.42 * k);
          if ((i + beat) % 3 === 0) { const s = hash(i, beat) - 0.5; bolt(ax, ay + 1.4, az, ax + s * 5, ay + 0.2, az + (hash(i, beat + 3) - 0.5) * 5, 3, 0.8, 0.09, k, beat + i); }
          if (i % 3 === 0) dust.add(ax, ay + 0.6, az, 2 + 2.4 * (1 - k), DUST, 0.4 * k);
        }
        const x = h.pos.x * S, z = h.pos.y * S, y = G(x, z), c = Math.cos(h.facing), s = Math.sin(h.facing), moving = pts.length > 2 ? 1 : 0;
        glows.add(x, y + 2, z, 6 + 2 * hot, VOLT, 0.55); glows.add(x + c * 2.6, y + 2, z + s * 2.6, 2.4, WHITE, 0.6);
        if (moving) for (let i = 0; i < 3; i++) { const q = (t * 5 + i / 3) % 1, k = 2.5 - q * 0.7; arcs.put(x + c * (2.8 - q * 3.4), y + 1.9, z + s * (2.8 - q * 3.4), k, k * (1 - q * 0.3), k, 0, -h.facing, 0); }
        for (let j = 0; j < 2; j++) sparks.emit(x, y + 0.4, z, -c * 9 + (hash(beat, j) - 0.5) * 7, 3 + 4 * hash(beat, j + 3), -s * 9 + (hash(beat, j + 6) - 0.5) * 7, 0.3, 0.8, hot > 0.7 ? WHITE : PALE);
        if (once(`d:${d.at.toFixed(2)}`)) vfx.kick = Math.max(vfx.kick, 0.03);
      }
      // 번개 걸음이 남긴 길: 땅에 붙어 튀는 잔번개
      for (const b of st.boltTrails ?? []) {
        const x = b.x * S, z = b.y * S, dx = b.x2 * S - x, dz = b.y2 * S - z, L = Math.hypot(dx, dz) || 1, on = smooth((b.until - t) / 0.5), R = b.r * S, n = Math.max(2, Math.round(L / 3.2)), nx = -dz / L, nz = dx / L;
        for (let i = 0; i < n; i++) {
          const q = i / n, q2 = (i + 1) / n, w = (k: number, sd: number) => (hash(Math.floor(t * 11 + i * 0.4), k * 7 + sd) - 0.5) * 2 * R * 0.8, o1 = w(i, 1), o2 = w(i + 1, 1), ax = x + dx * q + nx * o1, az = z + dz * q + nz * o1, bx = x + dx * q2 + nx * o2, bz = z + dz * q2 + nz * o2;
          bolt(ax, G(ax, az) + 0.35, az, bx, G(bx, bz) + 0.35, bz, 3, 0.9, 0.11, on, beat + i * 5); const px = x + dx * (q + 0.5 / n), pz = z + dz * (q + 0.5 / n); pools.add(px, G(px, pz) + 0.08, pz, R * 3.1, VOLT, 0.36 * on);
          if (hash(beat, i) > 0.72) { glows.add(ax, G(ax, az) + 0.6, az, 1.8, WHITE, 0.7 * on); sparks.emit(ax, G(ax, az) + 0.4, az, w(i, 3), 5, w(i, 5), 0.3, 0.6, PALE); }
        }
        for (const e of [-1, 1]) { const ax = x + nx * R * e, az = z + nz * R * e, bx = ax + dx, bz = az + dz; line(ax, G(ax, az) + 0.2, az, bx, G(bx, bz) + 0.2, bz, 0.14, VOLT, on); }
      }
      for (const f of fx) {
        const age = t - f.at, x = f.x * S, z = f.y * S, y = G(x, z), x2 = (f.x2 ?? f.x) * S, z2 = (f.y2 ?? f.y) * S, dx = x2 - x, dz = z2 - z, L = Math.hypot(dx, dz) || 1, ang = Math.atan2(dz, dx), key = `${f.kind}:${f.at.toFixed(3)}:${f.k ?? 0}`;
        if (f.kind === 'spear') { // 0.3초 만에 끝까지 꿰뚫는다
          if (age < 0 || age > 0.75) continue; const q = Math.min(1, age / 0.3), px = x + dx * q, pz = z + dz * q, py = G(px, pz) + 2.3, k = 1 - smooth((age - 0.28) / 0.42), R = f.r * S;
          if (age < 0.42) { const o = 1 - smooth((age - 0.3) / 0.12); spear.put(px, py, pz, o * 1.35, o * 1.35, o * 1.35, 0, -ang, 0); glows.add(px, py, pz, 6 * o, PALE, 0.8 * o); for (let i = 0; i < 2; i++) { const a = q * 3 - i * 1.6; arcs.put(px - Math.cos(ang) * a, py, pz - Math.sin(ang) * a, 1.7 * o, 1.7 * o, 1.7 * o, 0, -ang, 0); } }
          halos.add(x, y + 2, z, px, py, pz, R * 1.7 * k, VOLT, 0.5 * k); line(x, y + 2.1, z, px, py, pz, 0.55 * k, PALE, k); line(x, y + 2.1, z, px, py, pz, 0.2 * k, WHITE, k);
          bolt(x, y + 1.6, z, px, py - 0.4, pz, Math.max(3, Math.round(L * q / 3)), 2, 0.13, k, beat);
          const n = Math.round(12 * n3) + 4; for (let i = 0; i < n; i++) { const v = (i + 0.5) / n; if (v > q) continue; const g = Math.min(1, (age - v * 0.3) / 0.42), ax = x + dx * v, az = z + dz * v, ay = G(ax, az); for (const e of [-1, 1]) dust.add(ax - Math.sin(ang) * e * R * (0.3 + g), ay + 0.7 + g, az + Math.cos(ang) * e * R * (0.3 + g), 1.8 + 2.6 * g, DUST, 0.55 * (1 - g)); pools.add(ax, ay + 0.08, az, R * 2.6, VOLT, 0.4 * k); if (once(`${key}:${i}`)) for (let j = 0; j < 2; j++) sparks.emit(ax, ay + 1.6, az, (hash(i, j) - 0.5) * 12, 5 + 5 * hash(i, j + 4), (hash(i, j + 8) - 0.5) * 12, 0.4, 0.9, PALE); }
          if (once(key)) vfx.kick = Math.max(vfx.kick, 0.04);
        } else if (f.kind === 'streak') { // 몸이 번개가 되어 지나간 자국. 궁극기에서는 오래 남아 별 모양이 된다
          const life = f.k ? 1.5 : 0.55; if (age < 0 || age > life) continue; const k = 1 - smooth((age - 0.12) / (life - 0.12)), y2 = G(x2, z2), big = f.k ? 1.35 : 1, n = Math.max(4, Math.min(16, Math.round(L / 2.4)));
          bolt(x, y + 2, z, x2, y2 + 2, z2, n, age < 0.2 ? 2.2 : 1.3, 0.3 * big * (0.35 + 0.65 * k), k, age < 0.24 ? beat : (f.k ?? 0) * 31 + 7); halos.add(x, y + 1.6, z, x2, y2 + 1.6, z2, 7 * big * k, VOLT, 0.45 * k); line(x, y + 0.3, z, x2, y2 + 0.3, z2, 0.3 * k, PALE, k);
          for (let i = 0; i <= 5; i++) { const v = i / 5, px = x + dx * v, pz = z + dz * v; pools.add(px, G(px, pz) + 0.09, pz, 6 * big, VOLT, 0.42 * k); }
          if (age < 0.3) { const g = age / 0.3; for (const [ax, az] of [[x, z], [x2, z2]]) { rings.add(ax, G(ax, az) + 0.2, az, 9 * smooth(g), PALE, 1.6 * (1 - g), 0); glows.add(ax, G(ax, az) + 1.8, az, 7 * (1 - g), WHITE, 0.8); } }
          if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.03); for (let j = 0; j < 16 * n3; j++) { const a = hash(j, 5) * TAU, v = 11 * (0.4 + hash(j, 3)); sparks.emit(x2, y2 + 1.4, z2, Math.cos(a) * v, 4 + 6 * hash(j, 7), Math.sin(a) * v, 0.4, 0.9, j % 3 ? PALE : WHITE); } }
        } else { // 소식이요!: 세 겹 바람 물결과 흩날리는 편지
          if (age < 0 || age > 1.7) continue; const R = f.r * S;
          for (let i = 0; i < 3; i++) { const q = (age - i * 0.14) / 0.75; if (q > 0 && q < 1) rings.add(x, y + 0.22, z, R * 2 * smooth(q), i === 1 ? PALE : GOLD, 1.8 * (1 - q), 0); }
          pools.add(x, y + 0.08, z, R * 2, GOLD, 0.3 * smooth(age / 0.2) * (1 - smooth((age - 0.7) / 0.7)));
          for (let i = 0; i < Math.round(26 * n3) + 10; i++) { const a = i * 2.4, q = Math.min(1, age / 1.5), o = 1 - smooth((age - 1.2) / 0.45), r = R * (0.25 + 0.7 * hash(i, 3)) * (1 - (1 - q) ** 2.6), px = x + Math.cos(a + q * 0.8) * r, pz = z + Math.sin(a + q * 0.8) * r, h = 2.4 + Math.sin(q * Math.PI) * (3 + 4 * hash(i, 5)) - q * 1.6, s = 1.15 * o; letter.put(px, G(px, pz) + Math.max(0.3, h), pz, s, s, s, Math.sin(t * 7 + i) * 0.8, t * 4 + i, Math.cos(t * 6 + i) * 0.7); }
          if (age < 0.6) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, g = age / 0.6, px = x + Math.cos(a) * R * 0.95 * smooth(g), pz = z + Math.sin(a) * R * 0.95 * smooth(g); dust.add(px, G(px, pz) + 0.8, pz, 3.2, AIR, 0.5 * (1 - g)); }
          if (once(key)) vfx.kick = Math.max(vfx.kick, 0.02);
        }
      }
      if (run && run.kind === 'twelveCross') { // 싸움터를 어둡게 하고 둘레를 번개로 두른다
        const x = run.x * S, z = run.y * S, y = G(x, z), R = run.radius * S, on = smooth((t - run.start) / 0.3) * smooth((run.until - t + 0.2) / 0.4);
        pools.add(x, y + 0.06, z, R * 2.5, DARK, 0.62 * on); rings.add(x, y + 0.2, z, R * 2, PALE, 1.1 * on, 0);
        const n = 14; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.5, b = a + TAU / n * 0.8, ax = x + Math.cos(a) * R, az = z + Math.sin(a) * R, bx = x + Math.cos(b) * R, bz = z + Math.sin(b) * R; if (hash(beat, i) > 0.4) bolt(ax, G(ax, az) + 0.5, az, bx, G(bx, bz) + 0.5, bz, 4, 1.4, 0.12, on, beat + i * 3); }
        const h = st.units.find((u) => u.uid === run.uid); if (h) { const hx = h.pos.x * S, hz = h.pos.y * S, hy = G(hx, hz); glows.add(hx, hy + 2, hz, 11, PALE, 0.8 * on); glows.add(hx, hy + 2, hz, 4.5, WHITE, 0.9 * on); }
        if (once(`c:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.06);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); volts.end(); halos.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); volts.dispose(); halos.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
