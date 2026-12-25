/**
 * 5.113 무영 (잔향 · 탈춤꾼) 연출. 그림만 그린다: 때·자리·탈은 엔진(state)의 것을 그대로 읽는다.
 *  - 지금 쓴 탈: 머리 위에 큰 탈 하나, 어깨 둘레를 도는 작은 탈 둘. 바꾸면 휙 돌아 뒤집힌다. 신명은 둘레를 도는 불씨 수
 *  - 울림: 탈 색 고리와 색종이. 붉은 탈은 사방으로 튀고, 검은 탈은 땅을 내리누르고, 흰 탈은 위로 떠오른다
 *  - 탈 던지기: 탈이 빙글빙글 날아가 꽂히며 커졌다가 사라진다
 *  - 맴돌기: 길게 펴진 흰 소매 둘이 무영을 감싸고 돈다
 *  - 탈놀이 한마당: 세 색 무늬 마당, 둘레의 등롱 줄, 마당을 도는 큰 탈 셋이 차례로 뛰어올라 울린다
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { maskMech, muDocOf } from '../../engine/masks';
import { heroUnit } from '../../engine/hero';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';
import { maskGeometry } from '../maskKit';

const TAU = Math.PI * 2;
const COL = [new THREE.Color(0xff5a40), new THREE.Color(0x8fa6ff), new THREE.Color(0xfff0cf)], DEEP = [new THREE.Color(0x8c1a0e), new THREE.Color(0x24336e), new THREE.Color(0x9c7a3c)], WHITE = new THREE.Color(1, 1, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const back = (q: number) => { const x = Math.min(1, Math.max(0, q)) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };

class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, shadow = true) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void {
    if (this.n >= this.max || Math.abs(sx) < 0.01 || Math.abs(sy) < 0.01) return;
    this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)));
  }
  end(): void { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}

/** 긴 천 띠 여러 가닥: 매 장면 가운데 줄을 새로 받아 면을 세운다 */
class Streamers {
  readonly mesh: THREE.Mesh; private readonly pos: THREE.BufferAttribute; private n = 0;
  constructor(private readonly max: number, private readonly seg: number, color: number, em: number) {
    const g = new THREE.BufferGeometry(), idx: number[] = [], row = seg + 1; this.pos = new THREE.BufferAttribute(new Float32Array(max * row * 2 * 3), 3);
    for (let k = 0; k < max; k++) for (let i = 0; i < seg; i++) { const a = (k * row + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', this.pos); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: 0.55, roughness: 0.85, side: THREE.DoubleSide, flatShading: true })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false;
  }
  begin(): void { this.n = 0; }
  add(at: (t: number, out: number[]) => void): void {
    if (this.n >= this.max) return; const base = this.n++ * (this.seg + 1) * 2, o = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i <= this.seg; i++) { at(i / this.seg, o); this.pos.setXYZ(base + i * 2, o[0], o[1], o[2]); this.pos.setXYZ(base + i * 2 + 1, o[3], o[4], o[5]); }
  }
  end(): void { this.mesh.visible = this.n > 0; this.mesh.geometry.setDrawRange(0, this.n * this.seg * 6); this.pos.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

/** 세 색이 맞물려 도는 마당 무늬 */
const yard = (): THREE.Texture | null => canvasTex(512, (g, c) => {
  const R = c * 0.94, col = ['#d8452f', '#3f5cb4', '#f1e2bd'];
  g.beginPath(); g.arc(c, c, R, 0, TAU); g.fillStyle = 'rgba(30,16,12,0.9)'; g.fill();
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a - 0.09) * R * 0.86, c + Math.sin(a - 0.09) * R * 0.86); g.lineTo(c + Math.cos(a) * R * 0.97, c + Math.sin(a) * R * 0.97); g.lineTo(c + Math.cos(a + 0.09) * R * 0.86, c + Math.sin(a + 0.09) * R * 0.86); g.closePath(); g.fillStyle = col[i % 3]; g.fill(); }
  for (let k = 0; k < 3; k++) {
    g.beginPath(); const r = R * 0.8, a0 = k * TAU / 3;
    for (let i = 0; i <= 40; i++) { const t = i / 40, a = a0 + t * 1.9, q = r * t; g.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q); }
    for (let i = 0; i <= 30; i++) { const a = a0 + 1.9 + i / 30 * TAU / 3; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
    for (let i = 40; i >= 0; i--) { const t = i / 40, a = a0 + TAU / 3 + t * 1.9, q = r * t; g.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q); }
    g.closePath(); g.fillStyle = col[k]; g.fill(); g.strokeStyle = 'rgba(30,16,12,0.85)'; g.lineWidth = 7; g.stroke();
  }
  g.strokeStyle = '#f1e2bd'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, R * 0.83, 0, TAU); g.stroke();
});

export function makeMuyoungUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), hoopT = thinRing(0.02), band = bandTex(), yardT = yard();
  const rings = new Sprites(60, ringT, true, true, 6), solid = new Sprites(30, ringT, true, false, 5), hoops = new Sprites(12, hoopT, true, false, 5), glows = new Sprites(60, dot, false, true, 9), pools = new Sprites(12, dot, true, false, 4), dust = new Sprites(80, dot, false, false, 8), yards = new Sprites(2, yardT, true, false, 3);
  const beams = new Beams(40, band, false, 7), sparks = new Sparks(300, dot, true);
  const wood = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, emissive: 0x2c2420, emissiveIntensity: 1 });
  const masks = ([0, 1, 2] as const).map((f) => new Prop(maskGeometry(f), wood(), 14));
  const paper = [0xe0452e, 0x5e7ae0, 0xfff4da].map((c) => new Prop(new THREE.PlaneGeometry(0.34, 0.62), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, roughness: 0.9, side: THREE.DoubleSide }), 150));
  const lamp = [0xff6a48, 0x86a0ff, 0xffe7b0].map((c) => new Prop(new THREE.SphereGeometry(0.62, 12, 9).scale(1, 1.25, 1), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.15, roughness: 0.7 }), 10));
  const cap = new Prop(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0xd9a94a, metalness: 0.6, roughness: 0.4 }), 40), pole = new Prop(new THREE.CylinderGeometry(0.11, 0.15, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x7a3a26, roughness: 0.8 }), 14), cord = new Prop(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.9 }), 70, false);
  const cloth = new Streamers(6, 26, 0xf6f0e2, 0x8c8474), dyed = [new Streamers(6, 16, 0xd8402c, 0x7a1a10), new Streamers(6, 16, 0x4a68c8, 0x1c2c70)];
  const props = [...masks, ...paper, ...lamp, cap, pole, cord], sprites = [rings, solid, hoops, glows, pools, dust, yards], strips = [cloth, ...dyed];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), ...strips.map((p) => p.mesh), beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'maskStage'), mech = maskMech(st, 'player'), hero = mech ? heroUnit(st, 'player') : undefined;
      if (!hero && !run && !st.maskFx?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); for (const p of strips) p.begin(); beams.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      // 카메라를 바라보는 돌림·기울기: 탈 앞(+x)이 화면을 본다
      _e.setFromQuaternion(ctx.camera.quaternion, 'YXZ'); const faceY = _e.y - Math.PI / 2, tilt = -_e.x * 0.75;
      /** 색종이: 자리에서 튀어 올라 팔랑이며 떨어진다 */
      const confetti = (f: number, x: number, z: number, age: number, life: number, n: number, reach: number, up: number, seed: number) => {
        const m = Math.round(n * n3);
        for (let i = 0; i < m; i++) { const b = hash(i, seed) * TAU, q = 1 - (1 - Math.min(1, age / 0.55)) ** 3, d = reach * (0.15 + 0.85 * hash(i, 2)) * q, vy = up * (0.5 + hash(i, 3)), h = f === 2 ? vy * 0.6 * q + age * 1.6 : Math.max(0.12, vy * age * 2.4 - 7 * age * age), s = Math.min(1, age / 0.08) * smooth((life - age) / 0.4) * (0.8 + 0.7 * hash(i, 4)), px = x + Math.cos(b + age * 0.4) * d, pz = z + Math.sin(b + age * 0.4) * d; paper[f].put(px, G(px, pz) + 0.3 + h, pz, s, s, s, age * (4 + i % 5) + i, i * 1.3 + age * 2, age * 3 + i); }
      };

      // ── 지금 쓴 탈 ──
      if (hero && mech) {
        const ms = st.mechanic?.mask, face = ms?.face ?? 0, x = hero.pos.x * S, z = hero.pos.y * S, y = G(x, z), top = ctx.topOf(hero), age = t - (ms?.since ?? 0), pop = age < 0.45 ? back(age / 0.45) : 1;
        if (!run) {
          const bobY = 0.14 * Math.sin(t * 2.4), size = 1.02 * (0.4 + 0.6 * pop), cy = y + top + 1.75 + bobY;
          masks[face].put(x, cy, z, size, size, size, 0, faceY + (1 - smooth(age / 0.45)) * TAU + 0.16 * Math.sin(t * 1.3), tilt); glows.add(x, cy, z, 4.2 + 5 * Math.max(0, 1 - age / 0.4), COL[face], 0.35 + 0.9 * Math.max(0, 1 - age / 0.4));
          // 안 쓴 탈 둘: 바꿀 수 있게 차오를수록 커진다. 다음 탈이 앞선다
          const ch = st.mechanic?.charge ?? 1; for (let i = 1; i < 3; i++) { const f = (face + i) % 3, a = t * 0.9 + i * Math.PI, r = top * 0.62 + 0.5, s = (i === 1 ? 0.3 + 0.2 * ch : 0.3) * pop, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.8; masks[f].put(px, y + top * 0.72 + 0.15 * Math.sin(t * 2 + i), pz, s, s, s, 0, faceY + 0.3 * Math.cos(a), tilt * 0.7); if (i === 1 && ch >= 1) glows.add(px, y + top * 0.72, pz, 1.7 + 0.3 * Math.sin(t * 5), COL[f], 0.5); }
          hoops.add(x, y + 0.12, z, mech.radius * S * 2.05, DEEP[face], 0.55, t * 0.1); pools.add(x, y + 0.07, z, mech.radius * S * 2.1, COL[face], 0.1 + 0.25 * Math.max(0, 1 - age / 0.6));
          if (ms?.prev !== undefined && muDocOf(st, 'player') === 'double') hoops.add(x, y + 0.13, z, mech.radius * S * 1.9, DEEP[ms.prev], 0.5, -t * 0.1);
        }
        // 신명: 둘레를 도는 불씨
        const sp = ms?.spirit ?? 0; for (let i = 0; i < sp; i++) { const a = -t * 2.6 + i / sp * TAU, r = top * 0.5 + 0.55; glows.add(x + Math.cos(a) * r, y + top * 0.32 + 0.2 * Math.sin(t * 4 + i), z + Math.sin(a) * r, 0.95, COL[0], 1); }
        // 맴돌기: 두 소매가 나선으로 감싸고 돈다
        const w = st.mechanic?.whirl;
        if (w) {
          const on = smooth((t - w.start) / 0.3) * smooth((w.until - t) / 0.3), R = w.radius * S * on, spin = t * 11;
          for (let k = 0; k < 4; k++) cloth.add((q, o) => { const a = spin + k * TAU / 4 - q * 2.1, r = 0.5 + (R - 0.5) * (1 - (1 - q) ** 1.6), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = (k % 2 ? 0.75 : 0.42) * top + 0.4 * Math.sin(q * 9 - t * 12 + k) * q, hw = (0.22 + 0.42 * q) * (q > 0.92 ? (1 - q) / 0.08 : 1); o[0] = px; o[1] = y + h + hw; o[2] = pz; o[3] = px + Math.cos(a) * hw * 0.5; o[4] = y + h - hw; o[5] = pz + Math.sin(a) * hw * 0.5; });
          for (let k = 0; k < 2; k++) dyed[k].add((q, o) => { const a = spin * 0.8 + k * Math.PI + 0.8 - q * 1.8, r = R * 0.62 * q + 0.4, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = top * 0.95 + 0.5 * q; o[0] = px; o[1] = y + h + 0.22 * (1 - q); o[2] = pz; o[3] = px; o[4] = y + h - 0.22 * (1 - q); o[5] = pz; });
          solid.add(x, y + 0.16, z, R * 2.1, WHITE, 0.55 * on, spin); rings.add(x, y + 0.2, z, R * 2.2, COL[face], 0.9 * on, 0);
          const m = Math.round(14 * n3); for (let i = 0; i < m; i++) { const a = spin * 0.45 + i / m * TAU, r = R * (0.86 + 0.16 * hash(i, 5)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; dust.add(px, G(px, pz) + 0.5, pz, 3 + hash(i, 6), WHITE, 0.3 * on, a); }
        }
      }

      // ── 짧은 그림 ──
      for (const f of st.maskFx ?? []) {
        const age = t - f.at; if (age < 0) continue;
        const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.face}`, c = COL[f.face];
        if (f.kind === 'burst') {
          if (age > 1.5) continue; const stage = !!run && Math.abs(f.x - run.x) + Math.abs(f.y - run.y) < 1 && f.r >= run.reach - 1, q = smooth(age / 0.45), k = Math.max(0, 1 - age / 0.75);
          rings.add(x, y + 0.2, z, R * 2.2 * q, c, 1.5 * k, 0); solid.add(x, y + 0.17, z, R * 2.1 * q, DEEP[f.face], 0.85 * k, 0); if (age < 0.6) solid.add(x, y + 0.17, z, R * 1.4 * smooth(age / 0.6), c, 0.7 * (1 - age / 0.6), 0); pools.add(x, y + 0.08, z, R * 2.3, c, 0.5 * k);
          confetti(f.face, x, z, age, 1.5, stage ? 90 : 46, R * 0.95, f.face === 0 ? 2.6 : f.face === 1 ? 1.2 : 5, Math.floor(f.at * 7) % 97);
          if (f.face === 1 && age < 0.5) { const m = Math.round(16 * n3); for (let i = 0; i < m; i++) { const a = i / m * TAU, r = R * 0.95 * q, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; dust.add(px, G(px, pz) + 0.6, pz, 3 + 4 * age, WHITE, 0.5 * (1 - age / 0.5), i); } } // 검은 탈: 내리눌러 먼지가 인다
          if (f.face === 2) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3, r = R * 0.55, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, h = 7 * k; beams.add(px, y + 0.1, pz, px, y + 0.1 + h, pz, 0.7 * k, c, 0.8 * k); } // 흰 탈: 빛줄기가 솟는다
          if (once(key)) { vfx.kick = Math.max(vfx.kick, stage ? 0.1 : 0.055); if (f.face === 0) for (let j = 0; j < Math.ceil(26 * n3); j++) { const b = j / 26 * TAU, v = 10 + hash(j, 2) * 10; sparks.emit(x, y + 1.6, z, Math.cos(b) * v, 3 + hash(j, 3) * 6, Math.sin(b) * v, 0.5, 0.55, c, 1.5, 16, 1.5, 0.6); } }
        } else if (f.kind === 'toss') {
          const T = 0.24, d = Math.max(0, (f.k ?? 0) - 1) * 0.09, g = age - d; if (g < 0 || g > 1.5) continue;
          const off = f.k ? (f.k - 2) * R * 0.5 : 0, tx = x + off, tz = z - (f.k === 2 ? R * 0.35 : 0), x0 = (f.x2 ?? f.x) * S, z0 = (f.y2 ?? f.y) * S;
          if (g < T) { const q = g / T, px = x0 + (tx - x0) * q, pz = z0 + (tz - z0) * q, py = G(px, pz) + 2.2 + 5 * Math.sin(q * Math.PI); masks[f.face].put(px, py, pz, 1.1 + q, 1.1 + q, 1.1 + q, 0, faceY + g * 34, tilt); beams.add(px - (tx - x0) * 0.18, py - 0.6, pz - (tz - z0) * 0.18, px, py, pz, 1.3, c, 0.9); }
          else {
            const a = g - T, big = Math.min(4, R * 0.36) * (f.k ? 0.72 : 1), up = back(a / 0.22), out = 1 - smooth((a - 0.75) / 0.25), k = Math.max(0, 1 - a / 0.65), ty = G(tx, tz), s = big * (0.35 + 0.65 * up) * out;
            if (out > 0) masks[f.face].put(tx, ty + big * 1.4 + 0.5 * Math.max(0, a - 0.7), tz, s, s * (1 + 0.18 * Math.sin(a * 22) * Math.max(0, 1 - a / 0.4)), s, 0, faceY + 0.12 * Math.sin(a * 16) * Math.max(0, 1 - a / 0.5) + (1 - out) * 3, tilt);
            if (!f.k || f.k === 1) { rings.add(x, y + 0.2, z, R * 2.2 * smooth(a / 0.4), c, 1.5 * k, 0); solid.add(x, y + 0.17, z, R * 2.1 * smooth(a / 0.4), DEEP[f.face], 0.9 * k, 0); pools.add(x, y + 0.08, z, R * 2.2, c, 0.5 * k); }
            confetti(f.face, x, z, a, 1.2, f.k ? 24 : 40, R * 0.9, f.face === 2 ? 4 : 2.4, 31 + f.face); glows.add(tx, ty + big, tz, big * 4 * k, c, 1.1 * k);
            if (once(key)) { vfx.kick = Math.max(vfx.kick, 0.07); for (let j = 0; j < Math.ceil(24 * n3); j++) { const b = hash(j, 7) * TAU, v = 6 + hash(j, 8) * 12; sparks.emit(tx, ty + 0.8, tz, Math.cos(b) * v, 4 + hash(j, 9) * 8, Math.sin(b) * v, 0.45, 0.5, c, 1.4, 20, 1.5, 0.6); } }
          }
        } else if (f.kind === 'cheer') {
          if (age > 1.3) continue; // 세 번의 장단: 세 색 고리가 잇달아 퍼진다
          for (let i = 0; i < 3; i++) { const g = age - i * 0.13; if (g < 0 || g > 0.55) continue; const k = 1 - g / 0.55; rings.add(x, y + 0.2 + i * 0.03, z, R * 2 * smooth(g / 0.55), COL[i], 1.5 * k, 0); solid.add(x, y + 0.17, z, R * 1.9 * smooth(g / 0.55), DEEP[i], 0.8 * k, 0); if (once(`${key}:${i}`)) vfx.kick = Math.max(vfx.kick, 0.03); }
          for (let i = 0; i < 3; i++) confetti(i, x, z, age, 1.3, 20, R * 0.6, 4, 11 + i);
          for (let k = 0; k < 2; k++) dyed[k].add((q, o) => { const a = age * 7 + k * Math.PI - q * 2.4, e = smooth(age / 0.35) * smooth((1.3 - age) / 0.35), r = 0.6 + 3.4 * q * e, h = 1.2 + 4.2 * q * e, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, w = 0.3 * e * (1 - q * 0.8); o[0] = px; o[1] = y + h + w; o[2] = pz; o[3] = px; o[4] = y + h - w; o[5] = pz; });
        }
      }

      // ── 탈놀이 한마당 ──
      if (run) {
        const x = run.x * S, z = run.y * S, y = G(x, z), R = run.reach * S, age = t - run.start, out = smooth((run.until - t) / 0.6), on = smooth(age / 0.6), k = on * out;
        yards.add(x, y + 0.1, z, R * 1.42 * (0.5 + 0.5 * on), WHITE, 0.62 * k, t * 0.12); hoops.add(x, y + 0.16, z, R * 2.06, DEEP[2], 0.9 * k, 0); rings.add(x, y + 0.18, z, R * 2.08, COL[2], 0.7 * k, 0);
        // 등롱 줄: 기둥 아홉이 차례로 솟고 그 사이 줄에 등롱이 흔들린다
        const N = 9, H = 6.2, at = (i: number): [number, number, number, number] => { const a = i / N * TAU - Math.PI / 2 + 0.17, g = back((age - 0.05 * (i % N)) / 0.35) * out, px = x + Math.cos(a) * R * 0.98, pz = z + Math.sin(a) * R * 0.98; return [px, G(px, pz), pz, Math.max(0, g)]; };
        for (let i = 0; i < N; i++) {
          const [ax, ay, az, ga] = at(i), [bx, by, bz, gb] = at(i + 1), g = Math.min(ga, gb); pole.put(ax, ay, az, 1.5, H * ga, 1.5); cap.put(ax, ay + H * ga, az, ga * 1.3); if (g < 0.3) continue;
          let lx = ax, ly = ay + H * ga, lz = az; const sag = 1.7 + 0.25 * Math.sin(t * 1.7 + i);
          for (let j = 1; j <= 6; j++) { const q = j / 6, nx = ax + (bx - ax) * q, nz = az + (bz - az) * q, ny = ay + H * ga + (by + H * gb - ay - H * ga) * q - Math.sin(q * Math.PI) * sag, dx = nx - lx, dy = ny - ly, dz = nz - lz, h = Math.hypot(dx, dz); cord.put(lx, ly, lz, 1.4, Math.hypot(h, dy), 1.4, Math.atan2(h, dy), Math.atan2(dx, dz), 0); if (j === 3) { const f = i % 3, s = g * 1.25, ay2 = ny - 1.15 * s; lamp[f].put(nx, ay2, nz, s, s, s, 0.12 * Math.sin(t * 2.2 + i), 0, 0.1 * Math.cos(t * 1.9 + i)); cap.put(nx, ay2 + 0.8 * s, nz, s); cap.put(nx, ay2 - 0.8 * s, nz, s); glows.add(nx, ay2, nz, 4 * s, COL[f], 0.45 * k); } lx = nx; ly = ny; lz = nz; }
        }
        // 큰 탈 셋: 마당을 돌다가 제 차례에 뛰어올라 울린다
        const since = t - (run.next - run.every), last = run.n > 0 ? (run.n - 1) % 3 : -1, soon = smooth((t - (run.next - 0.3)) / 0.3);
        for (let f = 0; f < 3; f++) {
          const a = age * 0.55 + f * TAU / 3 - 0.5, r = R * 0.5, ring = f === last && since < 0.7 ? 1 - since / 0.7 : 0, next = f === run.n % 3 && t < run.until ? soon : 0, s = 2.7 * back((age - 0.12 * f) / 0.4) * out * (1 + 0.38 * ring - 0.12 * next), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, gy = G(px, pz), py = gy + 3.9 + 0.35 * Math.sin(t * 2 + f * 2) + 2.6 * Math.sin(ring * Math.PI) * 0.8 - 0.8 * next;
          if (s > 0) masks[f].put(px, py, pz, s, s * (1 - 0.12 * next), s, 0, faceY + 0.22 * Math.sin(t * 1.6 + f) + (ring > 0 ? TAU * (1 - smooth(since / 0.45)) : 0), tilt); pools.add(px, gy + 0.12, pz, 9, DEEP[f], 0.4 * k); glows.add(px, py, pz, 11 + 9 * ring, COL[f], (0.3 + 0.9 * ring) * k);
          dyed[f === 1 ? 1 : 0].add((q, o) => { const w = 0.34 * s / 2.7 * (1 - q * 0.7), b = a - 0.1 - q * 0.62, rr = r + 0.6 * Math.sin(q * 6 - t * 5 + f), hx = x + Math.cos(b) * rr, hz = z + Math.sin(b) * rr, h = py - 0.4 + 0.5 * Math.sin(q * 7 - t * 6) * q; o[0] = hx; o[1] = h + w; o[2] = hz; o[3] = hx; o[4] = h - w; o[5] = hz; });
        }
        if (once(`stage:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.09);
        if (age < 0.8) for (let i = 0; i < 3; i++) confetti(i, x, z, age, 0.8, 40, R * 0.8, 5, 51 + i);
      }
      if (burst.size > 300) burst.clear();
      for (const p of props) p.end(); for (const p of sprites) p.end(); for (const p of strips) p.end(); beams.end(); sparks.tick(dt, ctx.camera);
    },
    dispose(): void { for (const p of props) p.dispose(); for (const p of sprites) p.dispose(); for (const p of strips) p.dispose(); beams.dispose(); sparks.dispose(); disposeTex(dot, ringT, hoopT, band, yardT); },
  };
  return vfx;
}
