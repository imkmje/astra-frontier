/**
 * 아나포라 「따라 하기」 · 외침 · 고요 · 맞받아치기 · 병력의 울림 · 궁극기 「골짜기의 합창」 입체 연출 (그림만, 6.2)
 * 읽는 값: state.mimicFx, mimic(메아리 셈), 병력의 giveBack·hushUntil, ultRuns 의 valleyChoir.
 *
 *  소리는 모두 「세로 막대의 줄」로 그린다(소리 그림의 물결). 클 때는 막대가 길고, 조용하면 납작하게 눕는다.
 *  · 듣기       : 스킬이 쓰인 자리에서 막대 고리가 안으로 모이며 작아진다(담긴다).
 *  · 따라 하기   : 같은 고리가 안에서 밖으로 풀려 나오고, 한 박 늦게 옅은 고리가 뒤따른다.
 *  · 외침       : 큰 막대의 벽이 밀려 나가고 돌조각이 튄다. 메아리는 밖에서 안으로 돌아온다.
 *  · 고요       : 일렁이던 막대가 한순간에 납작해지고, 적의 둘레에 눌린 줄 하나만 남는다.
 *  · 맞받아치기   : 병력 앞뒤로 돌판 두 장이 서고, 맞으면 초승달 물결이 때린 적에게 날아간다.
 *  · 골짜기의 합창: 누른 곳 양쪽에서 두 절벽이 솟고, 소리의 층이 벽 사이를 오가며 튄다. 스킬이 일어날 때마다 벽이 울린다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const C = (h: number) => new THREE.Color(h), TAU = Math.PI * 2;
const JADE = C(0x12d69c), PALE = C(0xaaffe6), DEEP = C(0x0f8a78);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3();
class Prop {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private readonly max: number, order = 0) { this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order; }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0): void { if (this.n >= this.max || Math.abs(sx) < 0.01 || Math.abs(sy) < 0.01) return; this.mesh.setMatrixAt(this.n++, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz))); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
/** 막대마다 다른 높이: 말소리처럼 들쭉날쭉하다 */
const voice = (i: number, t: number) => 0.35 + 0.65 * Math.abs(Math.sin(i * 0.9 + t * 9) * Math.sin(i * 0.37 - t * 5));

export function makeAnaphoraUlt(): UltVfx {
  const group = new THREE.Group(); group.visible = false;
  const dot = softDot(), ringT = thinRing(0.07), band = bandTex();
  const rings = new Sprites(90, ringT, true, true, 6), glows = new Sprites(140, dot, false, true, 9), pools = new Sprites(90, dot, true, false, 4);
  const bars = new Beams(1700, band, false, 10), light = new Beams(260, band, true, 9), sparks = new Sparks(320, dot, true);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77877f, roughness: 0.95, metalness: 0, flatShading: true });
  const rock = new Prop(new THREE.IcosahedronGeometry(1, 0), rockMat, 260, 2), slabs = new Prop(new THREE.CylinderGeometry(0.9, 1, 1, 7), rockMat.clone(), 190, 2);
  const props = [rock, slabs], sprites = [rings, glows, pools];
  group.add(...props.map((p) => p.mesh), ...sprites.map((p) => p.mesh), bars.mesh, light.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(st: BattleState, ctx: VfxCtx): void {
      const t = st.time, dt = clock.step(t), run = st.ultRuns?.find((r) => r.kind === 'valleyChoir');
      const held = st.units.some((u) => u.hp > 0 && ((u.giveBack?.until ?? 0) > t || (u.hushUntil ?? 0) > t));
      if (!st.mimicFx?.length && !run && !held && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const p of props) p.begin(); for (const p of sprites) p.begin(ctx.camera); bars.begin(ctx.camera); light.begin(ctx.camera);
      const G = ctx.ground, n3 = ctx.heavy ? 1 : 0.55, once = (k: string): boolean => { if (burst.has(k)) return false; burst.add(k); return true; };
      const bar = (x: number, y: number, z: number, h: number, w: number, col: THREE.Color, k: number) => { if (k > 0.04 && h > 0.02) bars.add(x, y, z, x, y + h, z, w * 2.1 * Math.sqrt(Math.min(1, k)), col, 0.55 + 0.45 * Math.min(1, k)); };
      /** 막대 고리: 둘레를 따라 선 소리의 벽 */
      const wall = (x: number, z: number, R: number, h: number, col: THREE.Color, k: number, w = 0.2, seed = 0) => {
        if (k < 0.04 || R < 0.1) return; const n = Math.round(Math.min(76, 12 + R * 5) * (ctx.heavy ? 1 : 0.7));
        for (let i = 0; i < n; i++) { const a = i / n * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; bar(px, G(px, pz) + 0.08, pz, h * voice(i + seed, t), w, i % 4 === 0 ? PALE : col, k); }
      };
      const chips = (key: string, x: number, z: number, R: number, n: number, sp: number) => { if (!once(key)) return; for (let i = 0; i < n * n3; i++) { const a = hash(i, x) * TAU, px = x + Math.cos(a) * R * hash(i, 3), pz = z + Math.sin(a) * R * hash(i, 3); sparks.emit(px, G(px, pz) + 0.3, pz, Math.cos(a) * sp * hash(i, 5), 2 + sp * hash(i, 7), Math.sin(a) * sp * hash(i, 5), 0.5 + 0.5 * hash(i, 9), 0.5, i % 3 ? JADE : PALE, 1, 9); } };

      for (const f of st.mimicFx ?? []) {
        const age = t - f.at; if (age < 0) continue; const x = f.x * S, z = f.y * S, y = G(x, z), R = f.r * S;
        if (f.kind === 'hear' && age < 0.9) {
          const q = smooth(age / 0.75), k = 1 - smooth((age - 0.6) / 0.3); wall(x, z, R * (1 - q * 0.9), 1.5 * (1 - q * 0.5), JADE, 0.75 * k, 0.16); glows.add(x, y + 0.6 + q * 2.4, z, 1 + 1.6 * q, JADE, 0.8 * q * k); if (age > 0.5) light.add(x, y + 1, z, x, y + 7, z, 0.5, JADE, k * 0.7);
        } else if ((f.kind === 'sing' || f.kind === 'choir') && age < 1.5) {
          for (let j = 0; j < 3; j++) { const b = age - j * 0.22; if (b < 0) continue; const q = smooth(b / 0.55), k = (1 - smooth((b - 0.3) / 0.45)) * (1 - j * 0.3); wall(x, z, R * q, (2.8 - j * 0.8) * (1 - q * 0.35), j ? DEEP : JADE, k, 0.24, j * 9); rings.add(x, y + 0.2 + j * 0.1, z, R * 2 * q, JADE, (j ? 0.3 : 0.6) * k, 0); }
          const k = 1 - smooth(age / 0.7); light.add(x, y, z, x, y + 13, z, 2.2, JADE, k); glows.add(x, y + 1.4, z, 5, PALE, k); pools.add(x, y + 0.07, z, R * 2.1, DEEP, 0.3 * (1 - smooth((age - 0.7) / 0.8)));
        } else if ((f.kind === 'shout' || f.kind === 'echo') && age < 1.3) {
          // 외침은 밖으로, 메아리는 밖에서 안으로
          const out = f.kind === 'shout', q = smooth(age / (out ? 0.42 : 0.6)), k = 1 - smooth((age - 0.35) / 0.5), r = out ? R * q : R * (1 - q * 0.88);
          wall(x, z, r, out ? 4.2 * (1 - q * 0.45) : 2 + q * 1.2, out ? JADE : DEEP, k, out ? 0.34 : 0.24); wall(x, z, r * 0.72, (out ? 2.6 : 1.4) * (1 - q * 0.4), PALE, k * 0.6, 0.16, 20);
          rings.add(x, y + 0.2, z, r * 2.1, JADE, 0.9 * k, 0); glows.add(x, y + 1, z, out ? 8 * (1 - q * 0.5) : 5 * q, out ? PALE : JADE, 1.1 * (1 - smooth(age / 0.6)));
          for (let i = 0; i < (out ? 18 : 8); i++) { const a = i * 2.4, d = R * (0.25 + 0.7 * hash(i, 1)), px = x + Math.cos(a) * d * (out ? 0.5 + q * 0.5 : 1), pz = z + Math.sin(a) * d * (out ? 0.5 + q * 0.5 : 1), v = (out ? 7 : 4) * (0.5 + hash(i, 2)), h = v * age - 9 * age * age; if (h > -0.1) rock.put(px, G(px, pz) + 0.2 + Math.max(0, h), pz, 0.16 + 0.2 * hash(i, 4), undefined, undefined, age * 5 + i, i, age * 3); }
          if (out) { pools.add(x, y + 0.06, z, R * 1.9, C(0x24322e), 0.4 * (1 - smooth((age - 0.6) / 0.7))); chips(`s:${f.at}:${f.x}`, x, z, R * 0.6, 26, 8); if (once(`k:${f.at}:${f.x}`)) vfx.kick = Math.max(vfx.kick, 0.07); } else chips(`e:${f.at}:${f.x}`, x, z, R, 12, 4);
        } else if (f.kind === 'still') {
          // 0.35초에 모든 막대가 눕는다
          const sec = f.sec ?? 3; if (age > sec + 0.5) continue; const q = smooth((age - 0.12) / 0.2), k = smooth(age / 0.1) * (1 - smooth((age - sec) / 0.5)), flat = 1 - q;
          for (let j = 1; j <= 3; j++) { const r = R * j / 3; if (flat > 0.03) wall(x, z, r, 3.4 * flat, JADE, flat, 0.22, j * 7); rings.add(x, y + 0.14, z, r * 2, JADE, (j === 3 ? 0.6 : 0.3) * k * q, 0); }
          pools.add(x, y + 0.06, z, R * 2.15, C(0x0d2a2a), 0.5 * k * q); if (age > 0.28 && age < 0.6) rings.add(x, y + 0.3, z, R * 2 * (1 + (age - 0.28) * 0.4), JADE, 0.9 * (1 - (age - 0.28) / 0.32), 0);
          // 바닥에 가라앉은 평평한 줄들
          for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R * 0.85 * Math.sqrt((i + 0.5) / 9), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, L = 0.6 + hash(i, 6), yy = G(px, pz) + 0.25; bars.add(px - L, yy, pz, px + L, yy, pz, 0.07, PALE, 0.5 * k * q); }
        } else if (f.kind === 'guard' && age < 1.1) {
          const q = smooth(age / 0.35), k = 1 - smooth((age - 0.5) / 0.6); rings.add(x, y + 0.2, z, R * 2 * q, JADE, 0.7 * k, 0); wall(x, z, R * q, 1.6 * (1 - q * 0.4), JADE, k * 0.8, 0.18);
          for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, h = smooth((age - 0.1 - i % 3 * 0.05) / 0.2) * k, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; if (h > 0.02) slabs.put(px, G(px, pz) + h * 0.8, pz, 0.34, 1.7 * h, 0.2, 0, -a + Math.PI / 2, 0); }
        } else if (f.kind === 'answer' && age < 0.45) {
          // 초승달 물결 셋이 때린 적에게 날아간다
          const tx = (f.tx ?? f.x) * S, tz = (f.ty ?? f.y) * S, dx = tx - x, dz = tz - z, L = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx);
          for (let j = 0; j < 3; j++) { const q = (age - j * 0.05) / 0.3; if (q < 0 || q > 1) continue; const cx = x + dx * q, cz = z + dz * q, r = 0.9 - j * 0.2, cy = G(cx, cz) + 1.2; for (let i = -3; i < 3; i++) { const b = a + i * 0.3, c = b + 0.32; bars.add(cx - Math.cos(a) * r + Math.cos(b) * r, cy, cz - Math.sin(a) * r + Math.sin(b) * r, cx - Math.cos(a) * r + Math.cos(c) * r, cy, cz - Math.sin(a) * r + Math.sin(c) * r, 0.24, j ? JADE : PALE, 1 - q * 0.3); } }
          if (age > 0.25 && L > 0.1) { const k = 1 - (age - 0.25) / 0.2; glows.add(tx, G(tx, tz) + 1.2, tz, 2.4, JADE, k); rings.add(tx, G(tx, tz) + 0.3, tz, 3 * (1.3 - k), PALE, k, 0); }
        } else if (f.kind === 'toll' && age < 0.8) {
          const q = smooth(age / 0.4), k = 1 - smooth((age - 0.2) / 0.55); for (let j = 0; j < 3; j++) rings.add(x, y + 0.3 + j * 0.9, z, R * 2 * q * (1 - j * 0.25), j ? JADE : PALE, 1.5 * k, 0); wall(x, z, R * q, 1.3, JADE, k * 0.7, 0.14); glows.add(x, y + 2, z, 2.6, PALE, k * 0.8);
        } else if (f.kind === 'again' && age < 1) {
          const q = smooth(age / 0.45), k = 1 - smooth((age - 0.25) / 0.6); wall(x, z, R * (1 - q * 0.75), 1.6 + q, DEEP, k, 0.2); rings.add(x, y + 0.2, z, R * 2 * (1 - q * 0.7), JADE, 1.5 * k, 0); glows.add(x, y + 0.8, z, 3.6 * q, JADE, k); chips(`a:${f.at}:${f.x}`, x, z, R * 0.5, 9, 4);
        }
      }

      // 메아리 셈: 겹이 쌓일 때 병력 발밑에 그 수만큼 가는 고리
      for (const f of st.mimicFx ?? []) if (f.kind === 'count' && t - f.at < 0.8) { const q = (t - f.at) / 0.8; let n = 0; for (const u of st.units) { if (u.hp <= 0 || u.controller !== f.who || u.stats.moveSpeed <= 0 || n++ >= 24) continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S + 0.5; for (let j = 0; j < Math.min(f.r, 5); j++) if (j % 2 === 0 || ctx.heavy) rings.add(x, y + 0.16 + j * 0.02, z, (r + j * 0.28) * 2 * (0.8 + 0.3 * q), j === f.r - 1 ? PALE : JADE, 0.95 * (1 - q), 0); } }

      for (const u of st.units) {
        if (u.hp <= 0) continue; const x = u.pos.x * S, z = u.pos.y * S, y = G(x, z), r = u.radius * S;
        const g = (u.giveBack?.until ?? 0) - t;
        if (g > 0) { const k = smooth(g / 0.4), R = r + 1; for (const s of [-1, 1]) { const a = u.facing + (s > 0 ? 0 : Math.PI), px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, H = (1.5 + r) * k; slabs.put(px, G(px, pz) + H / 2, pz, 0.18, H, 0.55 + r * 0.45, 0, -a, s * 0.06); for (let i = 0; i < 2; i++) { const c = Math.cos(a), n = Math.sin(a), w = 0.45 + r * 0.35, yy = y + H * (0.35 + i * 0.3), o = 0.2; bars.add(px + c * o - n * w, yy, pz + n * o + c * w, px + c * o + n * w, yy, pz + n * o - c * w, 0.13, i ? PALE : JADE, k); } } pools.add(x, y + 0.07, z, R * 2.3, JADE, 0.2 * k); }
        const h = (u.hushUntil ?? 0) - t;
        if (h > 0) { const k = smooth(h / 0.3), R = r + 0.55, yy = y + 1.1 + r * 0.8; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = a + TAU / 17; bars.add(x + Math.cos(a) * R, yy, z + Math.sin(a) * R, x + Math.cos(b) * R, yy, z + Math.sin(b) * R, 0.13, i % 2 ? JADE : PALE, k); } rings.add(x, y + 0.15, z, R * 2.3, DEEP, 0.9 * k, 0); }
      }

      if (run && run.kind === 'valleyChoir') {
        // 두 절벽이 솟고 소리가 벽 사이를 오간다
        const age = t - run.start, x = run.x * S, z = run.y * S, up = smooth(age / 0.5) * smooth((run.until - t) / 0.5), W = run.spread * S + 9, hit = (st.mimicFx ?? []).reduce((v, f) => f.kind === 'choir' ? Math.max(v, 1 - (t - f.at) / 0.5) : v, 0);
        const cam = ctx.camera.position, g = Math.atan2(-(cam.z - z), cam.x - x), sx = -Math.sin(g), sz = -Math.cos(g), nx = Math.cos(g), nz = -Math.sin(g);
        for (const s of [-1, 1]) for (let c = 0; c < 6; c++) {
          const o = (c - 2.5) * 3, back = W + Math.abs(c - 2.5) * 0.5 + hash(c, s), cx = x + sx * s * back + nx * o, cz = z + sz * s * back + nz * o, H = (7 + 3.5 * hash(c, s + 4)) * up, gy = G(cx, cz) - 0.3; if (H < 0.1) continue;
          for (let l = 0; l < 6; l++) { const h = H / 6, w = (2.3 - l * 0.13 + (l % 2 ? -0.35 : 0.3) + 0.4 * hash(l, c)) * (1 + hit * 0.06); slabs.put(cx + sx * s * (l * 0.18 + hash(c, l) * 0.5), gy + h * (l + 0.5), cz + sz * s * (l * 0.18 + hash(c, l) * 0.5), w, h * 1.02, w * 0.8, (hash(l, c) - 0.5) * 0.08, hash(l, c + s) * 3, (hash(c, l + 9) - 0.5) * 0.08); }
          rock.put(cx + sx * s * 1.2, gy + H + 0.1, cz + sz * s * 1.2, 1.3 * up, 0.9 * up, 1.1 * up, 0, c, 0); rock.put(cx - sx * s * 2.1, gy + 0.4, cz - sz * s * 2.1, 0.8 * up, 0.6 * up, 0.9 * up, c, c * 2, 0);
          for (let l = 1; l < 4; l++) { const yy = gy + H / 4 * l, qx = cx - sx * s * 2, qz = cz - sz * s * 2; bars.add(qx - nx * 1.4, yy, qz - nz * 1.4, qx + nx * 1.4, yy, qz + nz * 1.4, 0.16 + hit * 0.2, l % 2 ? JADE : PALE, up * (0.5 + hit * 0.5)); }
        }
        // 벽 사이를 오가는 소리의 층
        for (let l = 0; l < 5; l++) { const q = (t * 0.95 + l * 0.2) % 2, p = (q < 1 ? q * 2 - 1 : 3 - q * 2), d = p * (W - 2.4), hy = 1.6 + l * 1.35; for (let i = -8; i <= 8; i++) { const o = i * 0.75, px = x + sx * d + nx * o, pz = z + sz * d + nz * o; bar(px, G(px, pz) + hy - 0.4, pz, 1.5 * voice(i + l * 5, t) * (1 - Math.abs(i) / 11), 0.15, l % 2 ? DEEP : JADE, 0.75 * up); } }
        pools.add(x, G(x, z) + 0.06, z, W * 2.1, C(0x123a36), 0.4 * up); rings.add(x, G(x, z) + 0.18, z, run.spread * S * 2.6, JADE, (0.3 + hit * 0.35) * up, 0); glows.add(x, G(x, z) + 6, z, 20, JADE, (0.14 + hit * 0.22) * up);
        if (age > 0.1 && once(`v:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.14);
      }
      if (burst.size > 300) burst.clear();
      sparks.tick(dt, ctx.camera); for (const p of props) p.end(); for (const p of sprites) p.end(); bars.end(); light.end();
    },
    dispose(): void { for (const p of props) p.dispose(); for (const o of [...sprites, bars, light, sparks]) o.dispose(); disposeTex(dot, ringT, band); },
  };
  return vfx;
}
