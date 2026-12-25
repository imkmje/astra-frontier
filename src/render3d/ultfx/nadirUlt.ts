/**
 * 나디르 「들어 올리기」 · 짓누르기 · 한데 모으기 · 가벼운 몸 · 궁극기 「세 번 뒤집히는 하늘」 입체 연출 (그림만, 5.106)
 * 읽는 값: 장치 상태의 gravHeld, state.gravFx (짧은 그림), state.gravThrows, state.ultRuns 의 threeFalls. 뜬 적의 몸은 units3d 가 올린다.
 *
 *  · 띄움   : 바닥에 청록 테와 옅은 빛기둥, 돌조각이 아래에서 위로 떨어진다. 던질 수 있는 끝(reach)도 얇게 보인다.
 *  · 던짐   : 무리가 날아가는 길에 휘어진 빛줄. 떨어지면 땅이 꺼진 자국, 흙먼지와 돌조각.
 *  · 궁극기 : 하늘에 뒤집힌 땅거죽(돌판)이 나타나고, 뒤집힐 때마다 내려앉으며 고리가 퍼진다.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const CYAN = new THREE.Color(0x4fd0f0), PALE = new THREE.Color(1.1, 1.5, 1.7), BLUE = new THREE.Color(0x6f8cff), DUST = new THREE.Color(0x8d8a86), DARK = new THREE.Color(0x0a0e1c), TAU = Math.PI * 2;
const ROCKS = 150;

export function makeNadirUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ringT = thinRing(0.055), dot = softDot(), band = bandTex();
  // 금 간 바닥: 가운데에서 뻗는 갈래와 끊긴 고리
  const crackT = canvasTex(256, (g, c) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 13; i++) { let a = i / 13 * TAU + hash(i, 1) * 0.3, r = c * 0.1; g.lineWidth = 4.5; g.beginPath(); g.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r); for (let j = 0; j < 5; j++) { r += c * (0.1 + hash(i, j) * 0.08); a += (hash(j, i) - 0.5) * 0.35; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.lineWidth = 4.5 - j * 0.7; } g.stroke(); }
    g.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = c * (0.45 + (i % 3) * 0.14); g.beginPath(); g.arc(c, c, r, a, a + 0.4 + hash(i, 5) * 0.3); g.stroke(); }
  });
  const rings = new Sprites(60, ringT, true, true, 6), cracks = new Sprites(16, crackT, true, true, 5), shades = new Sprites(20, dot, true, false, 4), glows = new Sprites(160, dot, false, true, 9), beams = new Beams(140, band, true, 8);
  const sparks = new Sparks(320, dot, true);
  const rock = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2c303c, roughness: 0.95, metalness: 0, flatShading: true, emissive: 0x07131f, emissiveIntensity: 0.6 }), ROCKS);
  rock.frustumCulled = false; rock.castShadow = true; rock.count = 0;
  group.add(shades.mesh, cracks.mesh, rings.mesh, glows.mesh, beams.mesh, sparks.mesh, rock);
  const sprites = [rings, cracks, shades, glows], clock = new Clock(), burst = new Set<string>();
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  let nr = 0;
  const stone = (x: number, y: number, z: number, s: number, a: number, b: number, sy = 0.8): void => { if (nr >= ROCKS || s <= 0.01) return; rock.setMatrixAt(nr++, m4.compose(p3.set(x, y, z), q4.setFromEuler(e4.set(a, b, a * 0.6)), s3.set(s, s * sy, s))); };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.gravFx;
      const run = state.ultRuns?.find((r) => r.kind === 'threeFalls'), helds = [state.mechanic.gravHeld, state.ally?.mechanic?.gravHeld];
      if (!list?.length && !run && !helds[0] && !helds[1] && !state.gravThrows?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true; nr = 0;
      for (const s of sprites) s.begin(ctx.camera);
      beams.begin(ctx.camera);
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const n3 = ctx.heavy ? 1 : 0.5;
      /** 아래에서 위로 떨어지는 돌조각과 가는 빛줄 */
      const upward = (x: number, z: number, R: number, H: number, n: number, k: number, seed: number): void => {
        const c = Math.round(n * n3);
        for (let j = 0; j < c; j++) {
          const q = (t * (0.45 + hash(j, seed) * 0.4) + hash(seed, j)) % 1, a = hash(j, 3 + seed) * TAU, r = R * Math.sqrt(hash(j, 8 + seed)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, y = ctx.ground(px, pz) + q * q * H, v = Math.sin(q * Math.PI) * k;
          stone(px, y, pz, (0.14 + hash(j, 4) * 0.28) * v, t * 2 + j, j);
          if (j % 2) beams.add(px, y - 0.4 - q * 2, pz, px, y, pz, 0.22, CYAN, 0.8 * v);
        }
      };
      /** 땅에 떨어짐 */
      const slam = (key: string, x: number, z: number, R: number, age: number, k: number): void => {
        const y = ctx.ground(x, z);
        if (once(key)) {
          vfx.kick = Math.max(vfx.kick, 0.03 + 0.05 * k);
          const c = Math.ceil((16 + 26 * k) * n3); for (let j = 0; j < c; j++) { const a = hash(j, x) * TAU, sp = R * (0.8 + hash(z, j) * 1.4); sparks.emit(x + Math.cos(a) * R * 0.3, y + 0.5, z + Math.sin(a) * R * 0.3, Math.cos(a) * sp, 5 + hash(j, 4) * 8 * k, Math.sin(a) * sp, 0.5 + hash(j, 6) * 0.6, 0.8, j % 3 ? CYAN : PALE, 1, 14, 0.7, 0.8); }
        }
        if (age < 1.1) { const q = age / 1.1; for (let i = 0; i < 2; i++) rings.add(x, y + 0.2, z, R * 2.3 * smooth(Math.min(1, q * 2.2 - i * 0.25)), i ? CYAN : PALE, 1.4 * k * (1 - q), 0); glows.add(x, y + 0.8, z, R * 2.2, CYAN, 0.8 * k * Math.max(0, 1 - age / 0.35)); }
        cracks.add(x, y + 0.13, z, R * 2.1, CYAN, 1.1 * k * (1 - smooth(age / 2.6)), hash(x, z) * TAU); shades.add(x, y + 0.11, z, R * 2.4, DARK, 0.5 * (1 - smooth(age / 2.8)), 0);
        // 흙먼지와 튀는 돌
        if (age < 1.4) { const c = Math.round(12 * n3); for (let j = 0; j < c; j++) { const a = j / c * TAU + hash(j, 2), r = R * (0.5 + 0.8 * smooth(age / 0.9)); glows.add(x + Math.cos(a) * r, y + 0.7 + age * 0.9, z + Math.sin(a) * r, 2.2 + age * 2, DUST, 0.16 * (1 - age / 1.4)); if (age < 0.8) stone(x + Math.cos(a) * r * 1.1, y + 0.2 + Math.max(0, 7 * age * k - 11 * age * age), z + Math.sin(a) * r * 1.1, 0.2 + hash(j, 7) * 0.22, age * 9 + j, j); } }
      };

      for (const h of helds) if (h) {
        const x = h.x * S, z = h.y * S, y = ctx.ground(x, z), up = smooth((t - h.from) / 0.4), left = Math.max(0, h.until - t), R = 13.5, blink = left < 1 ? 0.6 + 0.4 * Math.sin(t * 22) : 1;
        rings.add(x, y + 0.2, z, R * 2 * up, CYAN, 1.1 * blink, 0); rings.add(x, y + 0.2, z, R * 1.5 * (0.6 + 0.4 * ((t * 0.8) % 1)), BLUE, 0.5 * (1 - ((t * 0.8) % 1)), 0);
        shades.add(x, y + 0.11, z, R * 2, DARK, 0.4 * up, 0); glows.add(x, y + 3, z, R * 1.7, CYAN, 0.16 * up);
        const reach = 36; rings.add(x, y + 0.22, z, reach * 2 * smooth((t - h.from) / 0.6), PALE, 0.13 * up, 0);
        upward(x, z, R * 0.95, 8, 26, up, 5);
        // 뜬 적마다 땅과 잇는 빛줄
        for (const uid of h.uids) { const u: UnitState | undefined = state.units.find((q) => q.uid === uid); if (!u?.lofted) continue; const ux = u.pos.x * S, uz = u.pos.y * S, g = ctx.ground(ux, uz); beams.add(ux, g, uz, ux, g + 3.6 * up, uz, 0.5, CYAN, 0.55 * blink); }
      }
      if (state.gravThrows) for (const w of state.gravThrows) {
        const k = Math.min(1, (t - w.at) / (w.land - w.at)), e = k * k * (3 - 2 * k), x = (w.fx + (w.x - w.fx) * e) * S, z = (w.fy + (w.y - w.fy) * e) * S, g = ctx.ground(x, z);
        const lx = w.x * S, lz = w.y * S, ly = ctx.ground(lx, lz); rings.add(lx, ly + 0.2, lz, (w.radius + 20) * S * 2 * (1.5 - 0.5 * k), PALE, 0.5 + 0.7 * k, 0);
        glows.add(x, g + 4, z, 13, CYAN, 0.32);
        for (let i = 0; i < 6; i++) { const q = Math.max(0, e - i * 0.05), q2 = Math.max(0, e - (i + 1) * 0.05), at = (v: number): [number, number, number] => { const ax = (w.fx + (w.x - w.fx) * v) * S, az = (w.fy + (w.y - w.fy) * v) * S; return [ax, ctx.ground(ax, az) + 3.6, az]; }, a = at(q), b = at(q2); beams.add(...a, ...b, 5 - i * 0.6, CYAN, 0.35 * (1 - i / 6)); }
      }
      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, y = ctx.ground(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'land') slam(key, x, z, R, age, 0.45 + 0.55 * f.k);
        else if (f.kind === 'fall') slam(key, x, z, R, age, f.k);
        else if (f.kind === 'press') {
          slam(key, x, z, R, Math.max(0, age - 0.08), 0.6);
          if (age < 0.6) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = i ? R * 0.65 : 0, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = smooth(age / 0.12); beams.add(px, y + 26 * (1 - q) + 0.2, pz, px, y + 26, pz, i ? 1.1 : 3, i ? CYAN : PALE, 0.8 * (1 - age / 0.6)); }
        } else if (f.kind === 'lift' || f.kind === 'rise') { if (age < 0.7) { const q = age / 0.7; for (let i = 0; i < 3; i++) rings.add(x, y + 0.2 + q * 7 * (i + 1) / 3, z, R * 2 * (1 - 0.12 * i), i ? CYAN : PALE, 1.0 * (1 - q), 0); } if (f.kind === 'rise') upward(x, z, R, 9, 60, Math.min(1, age * 4) * Math.max(0, 1 - age / f.k), 11); }
        else if (f.kind === 'pull') { const d = Math.max(0.8, f.k); if (age < d) { const k = Math.min(1, (d - age) * 3); shades.add(x, y + 0.11, z, R * 1.3, DARK, 0.6 * k, 0); glows.add(x, y + 1, z, 6, BLUE, 0.7 * k); for (let i = 0; i < 4; i++) { const q = (age * 1.3 + i / 4) % 1; rings.add(x, y + 0.2, z, R * 2 * (1 - q), CYAN, 0.9 * k * Math.sin(q * Math.PI), 0); } const c = Math.round(22 * n3); for (let j = 0; j < c; j++) { const q = (age * 1.5 + hash(j, 2)) % 1, a = hash(j, 6) * TAU + q * 1.2, r = R * (1 - q), r2 = r + R * 0.12, g = 0.5 + hash(j, 9); beams.add(x + Math.cos(a) * r, y + g, z + Math.sin(a) * r, x + Math.cos(a - 0.12) * r2, y + g, z + Math.sin(a - 0.12) * r2, 0.35, PALE, 0.8 * k * q); } } }
        else if (f.kind === 'light') { if (age < 1.5) { const k = 1 - age / 1.5; rings.add(x, y + 0.2 + age * 2, z, R * 2 * smooth(age / 0.4), PALE, 0.9 * k, 0); const c = Math.round(24 * n3); for (let j = 0; j < c; j++) { const a = hash(j, 2) * TAU, r = R * Math.sqrt(hash(j, 9)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, g = ctx.ground(px, pz) + 0.3 + age * (3 + hash(j, 1) * 3); beams.add(px, g, pz, px, g + 1.2, pz, 0.25, PALE, 0.8 * k); } } }
      }
      if (run) {
        // 하늘의 뒤집힌 땅거죽: 적이 뜰 때 내려오고, 떨어질 때 솟는다
        const x = run.x * S, z = run.y * S, y = ctx.ground(x, z), R = run.reach * S, on = smooth((t - run.start) / 0.5) * smooth((run.until - t) / 0.3), near = run.rise > 1e8 ? smooth(1 - (run.next - t) / run.every) : 0, H = 19 - near * 4;
        rings.add(x, y + 0.2, z, R * 2, CYAN, 1.1 * on, 0); shades.add(x, y + 0.11, z, R * 2.2, DARK, 0.4 * on, 0); rings.add(x, y + H, z, R * 1.5, CYAN, 0.8 * on, 0); glows.add(x, y + H + 1, z, R * 0.7, BLUE, 0.3 * on);
        // 납작한 돌판이 맞물린 땅거죽, 셋에 하나는 아래로 뾰족한 돌을 매단다
        for (let i = 0; i < 64; i++) {
          const a = i * 2.4 + t * 0.04, r = R * 0.72 * Math.sqrt((i + 0.5) / 64), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, py = y + H + 1 + hash(i, 1) * 0.7, w = (1.5 + hash(i, 2) * 1.1) * on;
          stone(px, py, pz, w, (hash(i, 3) - 0.5) * 0.4, i, 0.34);
          if (i % 3 === 0) stone(px, py - 1.1 * on, pz, w * 0.42, 0.1, i, 3.2);
        }
      }
      if (burst.size > 256) burst.clear();
      rock.count = nr; rock.instanceMatrix.needsUpdate = true;
      for (const s of sprites) s.end();
      beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const s of sprites) s.dispose();
      rock.geometry.dispose(); (rock.material as THREE.Material).dispose(); rock.dispose();
      beams.dispose(); sparks.dispose(); disposeTex(ringT, dot, band, crackT);
    },
  };
  return vfx;
}
