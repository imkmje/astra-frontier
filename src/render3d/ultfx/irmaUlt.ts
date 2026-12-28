/**
 * 이르마 「피뢰침」 · 벼락 예고 · 전기 방벽 · 방전 · 궁극기 「하늘이 고른 자리」 입체 연출 (그림만, 5.191)
 * 읽는 값: state.rods, boltCalls, stormFx 의 feed·burst, units 의 wardUntil, ultRuns 의 skyPick. 떨어지는 벼락과 옮겨붙는 번개는 tamarUlt 가 함께 그린다.
 *
 *  · 피뢰침   : 땅에 박힌 세 발 받침 위로 구리 장대가 솟고, 감긴 줄이 아래부터 하나씩 켜진다(모은 번개 수). 둘레에 모으는 범위의 옅은 테.
 *  · 모으기   : 번개 알갱이가 땅에서 장대로 휘어 날아든다.  · 이어진 기둥: 두 장대 사이에 번개 줄 세 가닥.
 *  · 벼락 예고: 바닥 테가 안으로 조여 들고, 하늘에서 가는 번개가 먼저 더듬어 내려온다.
 *  · 전기 방벽: 병력 둘레에 구리 살 네 개가 돌고 그 사이로 번개가 흐른다.  · 방전: 장대에서 사방으로 번개가 갈라져 나간다.
 *  · 하늘이 고른 자리: 머리 위로 먹구름이 소용돌이치고, 다음에 맞을 적의 발밑에 표시가 뜬다.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BattleState } from '../../engine/types';
import { fences } from '../../engine/rod';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { puffTex, thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const VOLT = C(0x2f8dff), PALE = C(0x9ad8ff), WHITE = C(0xffffff), DARK = C(0x1b1d21), CLOUD = C(0x42464c), CLOUD2 = C(0x6c7279), GOLD = C(0xffd08a), DUST = C(0xb9a585);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const tint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const o = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o;
};
const metal = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.55, emissive: 0x2a1408, emissiveIntensity: 0.5, flatShading: true, vertexColors: true });

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.02 || Math.abs(sy) < 0.02) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 장대 높이 (화면 단위) */
const POLE = 9.2, RINGS = 10;
/** 세 발 받침 · 장대 · 가로 살 · 꼭대기 침 셋 */
function rodGeo(): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [tint(new THREE.CylinderGeometry(0.16, 0.26, POLE, 9).translate(0, POLE / 2, 0), 0xa9673a), tint(new THREE.CylinderGeometry(0.95, 1.25, 0.5, 12).translate(0, 0.25, 0), 0x8a5430), tint(new THREE.CylinderGeometry(0.62, 0.8, 0.5, 12).translate(0, 0.7, 0), 0xc27a42)];
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; p.push(tint(new THREE.CylinderGeometry(0.12, 0.17, 3.2, 6).translate(0, 1.6, 0).rotateZ(0.78).translate(2.3, 0, 0).rotateY(a), 0x6e4a30)); p.push(tint(new THREE.ConeGeometry(0.32, 0.7, 6).translate(Math.cos(a) * 2.35, 0.3, -Math.sin(a) * 2.35), 0x8a5430)); }
  p.push(tint(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 12).translate(0, 1.7, 0), 0x8a5430), tint(new THREE.CylinderGeometry(0.5, 0.42, 0.24, 12).translate(0, 7.1, 0), 0x8a5430), tint(new THREE.SphereGeometry(0.42, 10, 7).translate(0, 7.7, 0), 0xd08a52));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; p.push(tint(new THREE.ConeGeometry(0.1, 1.9, 6).translate(0, 0.95, 0).rotateZ(-0.6).rotateY(a).translate(0, 7.9, 0), 0xd8a070)); }
  p.push(tint(new THREE.ConeGeometry(0.13, 2.4, 7).translate(0, 9.2, 0), 0xe8b484));
  return mergeGeometries(p.map((g) => { const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); return o; }), false)!;
}
const ringGeo = () => { const o = tint(new THREE.TorusGeometry(0.46, 0.13, 6, 16).rotateX(Math.PI / 2), 0xc27a42); o.deleteAttribute('uv'); return o; };
const litRing = () => new THREE.TorusGeometry(0.46, 0.16, 6, 16).rotateX(Math.PI / 2);
/** 방벽의 구리 살: 가는 기둥에 고리 둘과 구슬 */
const staveGeo = () => mergeGeometries([tint(new THREE.CylinderGeometry(0.07, 0.1, 1, 6), 0xb8703c), tint(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8).translate(0, 0.3, 0), 0x8a5430), tint(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8).translate(0, -0.3, 0), 0x8a5430), tint(new THREE.SphereGeometry(0.16, 7, 5).scale(1, 0.4, 1).translate(0, 0.52, 0), 0xffd9a0)].map((o) => { o.deleteAttribute('uv'); return o; }), false)!;

export function makeIrmaUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.05), band = bandTex(), puffT = puffTex();
  const rings = new Sprites(60, ringT, true, true, 6), glows = new Sprites(150, dot, false, true, 9), pools = new Sprites(70, dot, true, false, 4), dust = new Sprites(80, puffT, false, false, 7), cloud = new Sprites(220, puffT, false, false, 8);
  const volts = new Beams(620, band, false, 10), halos = new Beams(240, band, true, 9), sparks = new Sparks(220, dot, true);
  const rod = new Prop(rodGeo(), metal(), 6), coil = new Prop(ringGeo(), metal(), 60), lit = new Prop(litRing(), new THREE.MeshBasicMaterial({ color: 0x9ad8ff }), 60, false), stave = new Prop(staveGeo(), metal(), 160, false);
  const props = [rod, coil, lit, stave], sprites = [rings, glows, pools, dust, cloud];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), halos.mesh, volts.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'skyPick'), fx = st.stormFx?.filter((f) => f.kind === 'feed' || f.kind === 'burst') ?? [];
      const warded = st.units.some((u) => u.hp > 0 && (u.wardUntil ?? 0) > t);
      if (!st.rods?.length && !st.boltCalls?.length && !fx.length && !run && !warded && sparks.live === 0) { group.visible = false; return; }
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

      // 피뢰침
      for (const r of st.rods ?? []) {
        const u = r.on === undefined ? undefined : st.units.find((q) => q.uid === r.on), x = r.x * S - (u ? Math.cos(u.facing) * u.radius * S * 0.7 : 0), z = r.y * S - (u ? Math.sin(u.facing) * u.radius * S * 0.7 : 0), y = G(x, z), age = t - r.at;
        const k = u ? 0.62 : 1, drop = u ? 0 : (1 - smooth(age / 0.22)) * 16, y0 = y + (u ? ctx.topOf(u) * 0.2 : 0) + drop, full = r.charge / r.full, hot = Math.max(0, 1 - (t - r.struckAt) / 0.5), fed = Math.max(0, 1 - (t - r.fedAt) / 0.3);
        rod.put(x, y0, z, k, k, k, 0, r.id * 1.3, u ? 0 : Math.sin(age * 40) * 0.05 * Math.max(0, 1 - age / 0.5));
        for (let i = 0; i < RINGS; i++) { const on = i < Math.floor(r.charge * RINGS / r.full + 1e-6), h = (2.1 + i * 0.48) * k; if (on) lit.put(x, y0 + h, z, (i === Math.floor(r.charge) - 1 ? 1 + fed * 0.35 : 1) * k); else coil.put(x, y0 + h, z, k); }
        const top = y0 + 10.4 * k; glows.add(x, top, z, 1.6 + full * 3.2 + hot * 6, full >= 1 || hot ? WHITE : VOLT, 0.5 + 0.4 * full + hot); glows.add(x, y0 + 4.4 * k, z, 3.4 * k, VOLT, 0.12 + 0.4 * full + 0.3 * fed);
        pools.add(x, y + 0.08, z, 6 + full * 3, VOLT, 0.22 + 0.24 * full);
        if (!u) rings.add(x, y + 0.18, z, r.gather * S * 2 * smooth(age / 0.4), PALE, 0.42 + 0.3 * fed, 0);
        if (full >= 0.5) { const b = Math.floor(t * 8 + r.id), a = hash(b, 3) * TAU, h = (2 + hash(b, 5) * 5) * k; bolt(x, top, z, x + Math.cos(a) * 1.2, y0 + h, z + Math.sin(a) * 1.2, 5, 0.8, 0.1, full, b + r.id); }
        if (!u && age < 0.75) { const g = Math.max(0, age - 0.2) / 0.55; if (g > 0) for (let j = 0; j < 9; j++) { const a = j / 9 * TAU; dust.add(x + Math.cos(a) * (1 + g * 4), y + 0.7 + g, z + Math.sin(a) * (1 + g * 4), 2.6 + 3.4 * g, DUST, 0.75 * (1 - g)); } if (age > 0.2 && once(`rod:${r.id}`)) vfx.kick = Math.max(vfx.kick, 0.04); }
      }
      // 이어진 기둥: 번개 줄 세 가닥
      for (const [a, b] of fences(st)) {
        const ax = a.x * S, az = a.y * S, bx = b.x * S, bz = b.y * S, ay = G(ax, az), by = G(bx, bz), n = Math.max(6, Math.min(16, Math.round(Math.hypot(bx - ax, bz - az) / 3)));
        for (let i = 0; i < 3; i++) bolt(ax, ay + 1.3 + i * 1.9, az, bx, by + 1.3 + i * 1.9, bz, n, 1.1, 0.13, 0.85 + 0.15 * Math.sin(t * 20 + i * 2), beat + i * 31);
        for (let i = 0; i <= n; i++) { const q = i / n, px = ax + (bx - ax) * q, pz = az + (bz - az) * q; pools.add(px, G(px, pz) + 0.08, pz, 5.5, VOLT, 0.3); }
      }
      // 번개 알갱이가 피뢰침으로 날아든다 · 방전
      for (const f of fx) {
        const age = t - f.at, x = f.x * S, z = f.y * S, y = G(x, z);
        if (f.kind === 'feed') {
          if (age < 0 || age > 0.42) continue; const x2 = f.x2! * S, z2 = f.y2! * S, y2 = G(x2, z2) + 9, q = smooth(age / 0.4), at = (v: number): [number, number, number] => [x + (x2 - x) * v, y + 1.6 + (y2 - y - 1.6) * v ** 1.6 + Math.sin(v * Math.PI) * 2.4, z + (z2 - z) * v];
          const p = at(q), o = at(Math.max(0, q - 0.14)); line(...o, ...p, 0.42, VOLT, 1); line(...o, ...p, 0.16, WHITE, 1); glows.add(...p, 2.4, PALE, 0.9);
        } else {
          if (age < 0 || age > 0.7) continue; const R = f.r * S, g = age / 0.7, k = 1 - smooth((age - 0.16) / 0.26), pw = 0.6 + 0.4 * (f.k ?? 0), n = Math.round((8 + 8 * (f.k ?? 0)) * (0.6 + 0.4 * n3));
          if (k > 0.05) for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3 * hash(i, 2), r = R * (0.82 + 0.18 * hash(i, 4)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; bolt(x, y + 7.5, z, px, G(px, pz) + 0.4, pz, 7, 1.9, 0.2 * pw, k, beat + i * 17); glows.add(px, G(px, pz) + 0.6, pz, 3, PALE, 0.7 * k); }
          rings.add(x, y + 0.22, z, R * 2 * smooth(g * 1.5), PALE, 2 * (1 - g), 0); rings.add(x, y + 0.22, z, R * 2 * smooth(g * 1.1), WHITE, 1.1 * (1 - g), 0);
          glows.add(x, y + 7, z, 13 * pw, WHITE, 0.8 * k); pools.add(x, y + 0.1, z, R * 2.2, PALE, 0.55 * (1 - g));
          if (once(`b:${f.at.toFixed(3)}:${f.x | 0}`)) { vfx.kick = Math.max(vfx.kick, 0.08); for (let j = 0; j < 30 * n3; j++) { const a = hash(j, 5) * TAU, v = 16 * (0.5 + hash(j, 3) * 0.8); sparks.emit(x, y + 5, z, Math.cos(a) * v, 4 + 8 * hash(j, 7), Math.sin(a) * v, 0.45 + hash(j, 8) * 0.3, 0.9, PALE); } }
        }
      }
      // 벼락 예고: 조여 드는 테와 하늘에서 더듬어 내려오는 가는 번개
      for (const b of st.boltCalls ?? []) {
        const x = b.x * S, z = b.y * S, y = G(x, z), R = b.r * S, q = Math.max(0, Math.min(1, (t - b.from) / Math.max(0.1, b.at - b.from)));
        rings.add(x, y + 0.2, z, R * 2, PALE, 1.1, 0); rings.add(x, y + 0.2, z, R * 2 * (1 - q * 0.92), GOLD, 1.4, 0); pools.add(x, y + 0.08, z, R * 2.1, DARK, 0.5 * smooth(q * 3)); pools.add(x, y + 0.1, z, R * (0.6 + q), VOLT, 0.25 + 0.4 * q);
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.2, r = R * (1.02 - q * 0.6), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, a2 = a + 0.9; bolt(px, G(px, pz) + 0.4, pz, x + Math.cos(a2) * r, G(px, pz) + 0.4, z + Math.sin(a2) * r, 4, 0.9, 0.07, 0.5 + 0.5 * q, beat + i * 5); }
        const h = 34 * (1 - q * 0.85); bolt(x + 5 - 5 * q, y + 40, z - 7 + 7 * q, x + (hash(beat, 2) - 0.5) * 3, y + h, z + (hash(beat, 4) - 0.5) * 3, 8, 2.4, 0.09, 0.8, beat);
      }
      // 전기 방벽: 도는 구리 살과 그 사이의 번개
      if (warded) { let c = 0; const cap = ctx.heavy ? 32 : 16;
        for (const u of st.units) { if (u.hp <= 0 || (u.wardUntil ?? 0) <= t || c >= cap) continue; c++;
          const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), R = Math.max(1.5, u.radius * S * 1.5), H = Math.max(1.6, ctx.topOf(u) * 0.55), on = smooth((u.wardUntil! - t) / 0.4), a0 = t * 1.6 + u.uid;
          for (let i = 0; i < 4; i++) { const a = a0 + i / 4 * TAU; stave.put(x + Math.cos(a) * R, y + H * 0.62, z + Math.sin(a) * R, on, H * on, on, 0, -a, 0); }
          for (let j = 0; j < (ctx.heavy ? 4 : 2); j++) { const a = a0 + j / 4 * TAU, b = a + TAU / 4, h = y + H * (j % 2 ? 0.45 : 0.85); bolt(x + Math.cos(a) * R, h, z + Math.sin(a) * R, x + Math.cos(b) * R, h, z + Math.sin(b) * R, 4, 0.5, 0.09, on, beat + u.uid + j * 7); }
          pools.add(x, y + 0.09, z, R * 2.8, GOLD, 0.34 * on); rings.add(x, y + 0.16, z, R * 2.25, GOLD, 0.8 * on, 0);
        } }
      // 하늘이 고른 자리: 싸움터 위의 먹구름과 다음 표적
      if (run && run.kind === 'skyPick') {
        const age = t - run.start, on = smooth(age / 0.45) * smooth((run.until - t) / 0.8), foes = st.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld); let hx = 0, hz = 0, w = 0;
        for (const e of foes) { hx += e.pos.x * e.hp; hz += e.pos.y * e.hp; w += e.hp; } const cx = (w ? hx / w : 0) * S, cz = (w ? hz / w : 0) * S;
        if (w) { const y = G(cx, cz) + 15, n = Math.round(170 * n3);
          for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, a = i * 2.4 + t * (0.9 - q * 0.5), r = 19 + 26 * q; cloud.add(cx + Math.cos(a) * r, y + Math.sin(i * 1.7) * 2 + q * 5, cz - 4 + Math.sin(a) * r * 0.72, 9 + hash(i, 3) * 7, i % 3 ? CLOUD : CLOUD2, 0.34 * on); }
          for (let i = 0; i < 3; i++) { const b = Math.floor(t * 9 + i * 0.37); if (hash(b, i + 2) < 0.4) continue; const a = hash(b, 5) * TAU, r = 20 + 6 * hash(b, 7), a2 = a + 0.5; bolt(cx + Math.cos(a) * r, y - 1.5, cz - 4 + Math.sin(a) * r * 0.72, cx + Math.cos(a2) * (r + 6), y - 0.5, cz - 4 + Math.sin(a2) * (r + 6) * 0.72, 6, 2.4, 0.17, 0.9 * on, b + i * 9); }
          pools.add(cx, G(cx, cz) + 0.07, cz, 95, DARK, 0.5 * on);
          if (run.left > 0) { let best = foes[0]; for (const e of foes) if (!run.last.includes(e.uid) && (run.last.includes(best.uid) || e.hp > best.hp)) best = e; const x = best.pos.x * S, z = best.pos.y * S, y1 = G(x, z), q = 1 - Math.max(0, run.next - t) / run.every; rings.add(x, y1 + 0.2, z, run.blast * S * 2 * (1.5 - 0.6 * q), GOLD, 1.5 * on, 0); }
        }
        if (once(`sky:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.08);
      }
      if (burst.size > 400) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); volts.end(); halos.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); volts.dispose(); halos.dispose(); sparks.dispose(); disposeTex(dot, ringT, band, puffT); },
  };
  return vfx;
}
