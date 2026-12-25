/**
 * 벨켄 「화구 트기」 · 압력 돋우기 · 더운 김 · 궁극기 「깨어난 산」 입체 연출 (그림만, 5.103)
 * 읽는 값: 장치 상태의 vents (튼 화구와 압력) · lavaPools (남은 용암), state.ventFx (트임·닫힘·터짐·이어짐·돋움·김·용암덩이), state.ultRuns 의 wokenPeak.
 *
 *  · 화구     : 땅에서 솟은 검은 돌테 + 안에서 차오르는 불빛. 둘레의 압력 고리가 찬 만큼 채워지고, 가득 차면 테가 밝게 뛴다.
 *               지금 터지면 닿을 범위는 바닥의 옅은 큰 고리로 보인다.
 *  · 터짐     : 위로 솟는 불기둥 두 겹, 튀는 불똥, 바닥을 훑는 고리. 압력이 높을수록 크다.
 *  · 용암     : 터진 자리에 식어 가는 불빛 웅덩이.
 *  · 깨어난 산: 땅에서 산이 솟고, 꼭대기에서 불덩이가 둥글게 날아가 떨어진다.
 */
import * as THREE from 'three';
import type { BattleState, VentState } from '../../engine/types';
import { burstRadius, ventMech } from '../../engine/vents';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const LAVA = new THREE.Color(0xff6a22), HOT = new THREE.Color(2.0, 1.25, 0.55), STEAM = new THREE.Color(0xffe6cc), DIM = new THREE.Color(0xc25a2a);
const MAX_VENTS = 6, ARC = 28, PEAK_H = 8.5, PEAK_R = 7.2;
/** 용암덩이가 떨어지기까지 (engine LAVA_FALL 과 같다) */
const FALL = 0.7;

/** 울퉁불퉁한 원뿔대: r0 밑, r1 위. 위쪽은 안으로 파인 분화구 */
function cone(r0: number, r1: number, h: number, seg: number, rows: number, rough: number): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], I: number[] = [];
  const prof: Array<[number, number, number]> = [];
  for (let j = 0; j <= rows; j++) { const q = j / rows; prof.push([r0 + (r1 - r0) * q ** 0.62, h * q, q]); }
  prof.push([r1 * 0.8, h * 0.82, 1.1], [r1 * 0.66, h * 0.42, 1.3], [r1 * 0.3, h * 0.3, 1.6]);
  prof.forEach(([r, y, q], j) => {
    for (let i = 0; i <= seg; i++) {
      const n = i % seg, a = (n / seg) * Math.PI * 2, w = 1 + (hash(n, j) - 0.5) * rough + (hash(n, 77) - 0.5) * rough;
      P.push(Math.cos(a) * r * w, y + (hash(j, n) - 0.5) * rough * h * 0.12 * (q > 0.05 ? 1 : 0), Math.sin(a) * r * w);
      // 골(seam)을 따라 흘러내린 용암: 몇 줄기만 밝다
      const seam = hash(n, 5) > 0.78 && q > 0.25 ? 1 : 0, b = q > 1.5 ? 1.6 : q > 1.2 ? 0.7 : q > 1 ? 0.05 : seam * (0.25 + q * 0.6);
      const g = 0.05 + hash(n, j + 9) * 0.035;
      C.push(g + b * 0.9, g * 0.92 + b * 0.16, g * 0.88 + b * 0.012);
    }
  });
  const row = seg + 1;
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; I.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I);
  const flat = geo.toNonIndexed(); geo.dispose(); flat.computeVertexNormals(); return flat;
}

export function makeVelkenUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ringT = thinRing(0.07), dot = softDot(), band = bandTex();
  // 용암 웅덩이: 가장자리가 고르지 않은 얼룩
  const poolT = canvasTex(128, (g, c) => {
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 1) * Math.PI * 2, d = Math.sqrt(hash(i, 2)) * c * 0.55, r = c * (0.16 + hash(i, 3) * 0.24), x = c + Math.cos(a) * d, y = c + Math.sin(a) * d;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    }
  });
  const pools = new Sprites(24, poolT, true, true, 5);
  const rings = new Sprites(64, ringT, true, true, 6);
  const puffs = new Sprites(120, dot, false, false, 7);
  const glows = new Sprites(110, dot, false, true, 8);
  const beams = new Beams(MAX_VENTS * ARC + 60, band, true, 7);
  const sparks = new Sparks(420, dot, true);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 });
  const rimGeo = cone(3.1, 1.75, 1.35, 13, 2, 0.24), peakGeo = cone(PEAK_R, 1.9, PEAK_H, 38, 6, 0.2);
  const rims = Array.from({ length: MAX_VENTS }, (_, i) => { const m = new THREE.Mesh(rimGeo, mat); m.rotation.y = i * 1.7; m.castShadow = m.receiveShadow = true; group.add(m); return m; });
  const peak = new THREE.Mesh(peakGeo, mat); peak.castShadow = peak.receiveShadow = true; group.add(peak);
  group.add(pools.mesh, rings.mesh, puffs.mesh, glows.mesh, beams.mesh, sparks.mesh);
  const clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.ventFx;
      const mine = state.mechanic, ally = state.ally?.mechanic;
      const vents: VentState[] = [...(mine.vents ?? []), ...(ally?.vents ?? [])].slice(0, MAX_VENTS), own = mine.vents?.length ?? 0;
      const lava = [...(mine.lavaPools ?? []), ...(ally?.lavaPools ?? [])];
      const run = state.ultRuns?.find((r) => r.kind === 'wokenPeak');
      if (!list?.length && !vents.length && !lava.length && !run && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const s of [pools, rings, puffs, glows]) s.begin(ctx.camera);
      beams.begin(ctx.camera);
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const spray = (x: number, y: number, z: number, n: number, sp: number, up: number, size: number, seed: number): void => {
        const cnt = Math.ceil(n * (ctx.heavy ? 1 : 0.5));
        for (let j = 0; j < cnt; j++) { const a = hash(j, seed) * Math.PI * 2, q = sp * (0.3 + hash(seed, j)); sparks.emit(x, y, z, Math.cos(a) * q, up * (0.5 + hash(j, 5) * 0.8), Math.sin(a) * q, size * (0.6 + hash(j, 8) * 0.8), 0.9, j % 3 ? LAVA : HOT, 1, 16, 0.7, 0.9); }
      };

      // 튼 화구
      rims.forEach((m, i) => {
        const v = vents[i];
        m.visible = !!v;
        if (!v) return;
        const x = v.x * S, z = v.y * S, g = ctx.ground(x, z), up = smooth((t - v.born) / 0.5), p = v.p, full = Math.min(1, p), over = Math.max(0, p - 1);
        const shake = full > 0.85 ? Math.sin(t * 40 + i) * 0.03 * (1 + over) : 0;
        m.position.set(x + shake, g - 1.4 * (1 - up) - 0.05, z); m.scale.setScalar(1 + over * 0.25);
        const beat = full >= 1 ? 0.75 + 0.25 * Math.sin(t * 9) : 1;
        // 차오르는 불빛
        glows.add(x, g + 0.7 + 0.7 * full, z, 2.2 + 2.6 * full + over * 1.5, LAVA, (0.35 + 0.75 * full) * up * beat);
        if (full > 0.3) glows.add(x, g + 1.15 + 0.4 * full, z, 1.5 * full + over, HOT, full * 0.9 * up * beat);
        // 압력 고리: 찬 만큼 (바닥 어두운 테 위에 밝은 호)
        const R = 3.7, n = Math.round(ARC * full);
        rings.add(x, g + 0.14, z, R * 2.05, DIM, 0.55 * up, 0);
        for (let j = 0; j < n; j++) {
          const a = -Math.PI / 2 + (j / ARC) * Math.PI * 2, b = a + (Math.PI * 2 / ARC) * 1.05, ax = x + Math.cos(a) * R, az = z + Math.sin(a) * R, bx = x + Math.cos(b) * R, bz = z + Math.sin(b) * R;
          beams.add(ax, ctx.ground(ax, az) + 0.24, az, bx, ctx.ground(bx, bz) + 0.24, bz, 0.42, over > (j / ARC) ? HOT : LAVA, (full >= 1 ? 1.25 * beat : 0.95) * up);
        }
        // 지금 터지면 닿을 곳
        const who = i < own ? 'player' : 'allyAI', vm = ventMech(state, who);
        if (vm && p >= 0.25) rings.add(x, g + 0.12, z, burstRadius(state, vm, who, p) * S * 2, LAVA, (0.16 + 0.24 * full) * up, 0);
        // 김: 덜 찼을 때는 가늘게, 찰수록 많이
        const c = Math.round((ctx.heavy ? 5 : 3) * (0.4 + 0.6 * full));
        for (let j = 0; j < c; j++) { const q = (t * (0.35 + 0.3 * full) + j / c + i * 0.3) % 1; puffs.add(x + Math.sin(j * 3 + t) * 0.35 + q * 0.7, g + 1.3 + q * 4.4, z + Math.cos(j * 2 + t) * 0.3, 1.1 + q * 2.4, STEAM, 0.2 * (1 - q) * Math.min(1, q * 5) * up); }
      });

      // 남은 용암
      for (const l of lava) {
        const x = l.x * S, z = l.y * S, left = l.until - t, k = smooth(left / 1.2), g = ctx.ground(x, z);
        pools.add(x, g + 0.13, z, l.r * S * 2.3, LAVA, 0.75 * k, l.x);
        pools.add(x, g + 0.16, z, l.r * S * 1.4, HOT, 0.3 * k * (0.8 + 0.2 * Math.sin(t * 5 + l.x)), l.y);
      }

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (f.kind === 'open') {
          if (once(key)) spray(x, g + 0.5, z, 12, 4, 7, 0.4, f.x);
          if (age < 0.6) rings.add(x, g + 0.15, z, 2 + 8 * smooth(age / 0.6), LAVA, 1 - age / 0.6, 0);
        } else if (f.kind === 'close') {
          if (age < 1.2) for (let i = 0; i < 4; i++) puffs.add(x + (hash(i, 1) - 0.5) * 2, g + 0.6 + age * 2, z + (hash(i, 2) - 0.5) * 2, 2 + age * 2, STEAM, 0.25 * (1 - age / 1.2));
        } else if (f.kind === 'stoke') {
          if (age < 0.8) for (let i = 0; i < 3; i++) { const q = Math.min(1, Math.max(0, age / 0.8 - i * 0.12) * 1.3); rings.add(x, g + 0.4 + q * 3, z, 6.5 * (1 - q * 0.6), HOT, 0.9 * (1 - q), 0); }
        } else if (f.kind === 'link') {
          // 땅속으로 이어지는 불빛: 바닥을 따라 달려간다
          if (age < 0.5) { const bx = f.tx! * S, bz = f.ty! * S, q = age / 0.35, a = Math.max(0, q - 0.4), b = Math.min(1, q); if (a < 1) { const P = (k: number): [number, number, number] => { const px = x + (bx - x) * k, pz = z + (bz - z) * k; return [px, ctx.ground(px, pz) + 0.25, pz]; }; const [ax, ay, az] = P(a), [cx, cy, cz] = P(b); beams.add(ax, ay, az, cx, cy, cz, 0.7, HOT, 1); } }
        } else if (f.kind === 'steam') {
          if (age < 1.8) {
            const k = 1 - age / 1.8, n = ctx.heavy ? 14 : 8;
            for (let i = 0; i < n; i++) { const a = hash(i, f.x) * Math.PI * 2, d = Math.sqrt(hash(f.y, i)) * R * smooth(age / 0.7), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; puffs.add(px, ctx.ground(px, pz) + 0.8 + age * 1.5, pz, 6 + age * 3, STEAM, 0.16 * k * smooth(age / 0.25)); }
            rings.add(x, g + 0.14, z, R * 2 * smooth(age / 0.6), STEAM, 0.7 * k, 0);
          }
        } else if (f.kind === 'burst') {
          const big = 0.45 + 0.55 * Math.min(1.6, f.p), H = 13 * big;
          if (once(key)) { spray(x, g + 1.2, z, 26 * big, 6.5 * big, 15 * big, 0.6, f.at + f.x); vfx.kick = Math.max(vfx.kick, 0.02 + 0.03 * big); }
          if (age < 0.9) {
            const q = age / 0.9, rise = smooth(age / 0.16), k = (1 - q) ** 1.3;
            beams.add(x, g + 0.4, z, x, g + H * rise, z, 3.2 * big * (1 - q * 0.5), LAVA, 1.1 * k); beams.add(x, g + 0.4, z, x, g + H * 0.8 * rise, z, 1.4 * big * (1 - q * 0.5), HOT, 1.2 * k);
            for (let i = 0; i < 5; i++) glows.add(x + (hash(i, f.x) - 0.5) * 1.6 * big, g + H * rise * (0.15 + i * 0.2), z + (hash(f.y, i) - 0.5) * 1.6 * big, (3.4 - i * 0.35) * big, i < 2 ? HOT : LAVA, 0.8 * k);
            rings.add(x, g + 0.17, z, R * 2 * smooth(age / 0.35), HOT, 1.2 * (1 - q), 0);
            glows.add(x, g + 1, z, R * 1.6, LAVA, 0.6 * (1 - q) ** 2);
          }
          if (age > 0.15 && age < 2.2) { const q = (age - 0.15) / 2.05; for (let i = 0; i < (ctx.heavy ? 6 : 3); i++) puffs.add(x + (hash(i, 4) - 0.5) * 3 * big * (1 + q), g + 2 + H * 0.5 * (0.4 + hash(i, 6)) + q * 4, z + (hash(i, 7) - 0.5) * 3 * big * (1 + q), (3 + q * 4) * big, STEAM, 0.24 * (1 - q)); }
        } else if (f.kind === 'bomb') {
          // 꼭대기에서 둥글게 날아가는 불덩이
          const bx = f.tx! * S, bz = f.ty! * S, bg = ctx.ground(bx, bz), top = g + PEAK_H;
          if (age < FALL) {
            const P = (q: number): [number, number, number] => [x + (bx - x) * q, top + (bg - top) * q + Math.sin(q * Math.PI) * 9, z + (bz - z) * q], q = age / FALL;
            const [ax, ay, az] = P(Math.max(0, q - 0.16)), [cx, cy, cz] = P(q);
            beams.add(ax, ay, az, cx, cy, cz, 1.3, LAVA, 0.9); glows.add(cx, cy, cz, 3, LAVA, 1); glows.add(cx, cy, cz, 1.5, HOT, 1);
            rings.add(bx, bg + 0.14, bz, R * 2, LAVA, 0.3 + 0.5 * q, 0);
          } else if (age < FALL + 0.6) {
            const h = (age - FALL) / 0.6;
            if (once(key)) { spray(bx, bg + 0.5, bz, 14, 7, 9, 0.5, f.at + f.tx!); vfx.kick = Math.max(vfx.kick, 0.014); }
            rings.add(bx, bg + 0.16, bz, R * 2.1 * smooth(h), HOT, 1.1 * (1 - h), 0); glows.add(bx, bg + 0.9, bz, R * 1.5, LAVA, 0.95 * (1 - h) ** 2);
          }
          if (age > FALL && age < 4) pools.add(bx, bg + 0.13, bz, R * 1.5, LAVA, 0.6 * (1 - (age - FALL) / (4 - FALL)), f.tx!);
        }
      }

      // 깨어난 산
      peak.visible = !!run;
      if (run) {
        const x = run.x * S, z = run.y * S, g = ctx.ground(x, z), up = smooth((t - run.start) / 0.9), down = smooth((run.until - t) / 1.1), h = up * down;
        const jolt = t - run.start < 1 ? Math.sin(t * 47) * 0.12 : 0;
        peak.position.set(x + jolt, g - 0.3 - (PEAK_H + 0.6) * (1 - h), z); peak.scale.set(0.72 + 0.28 * h, 1, 0.72 + 0.28 * h);
        const top = g + PEAK_H * h, fl = 0.85 + 0.15 * Math.sin(t * 11);
        glows.add(x, top + 0.5, z, 7.5 * h, LAVA, 0.95 * h * fl); glows.add(x, top + 0.3, z, 3.6 * h, HOT, h * fl);
        beams.add(x, top - 0.5, z, x, top + 6 * h * fl, z, 3, LAVA, 0.8 * h);
        rings.add(x, g + 0.18, z, run.reach * S * 2, LAVA, 0.55 * h, 0);
        for (let i = 0; i < (ctx.heavy ? 12 : 6); i++) { const q = (t * 0.28 + i / 12 * (ctx.heavy ? 1 : 2)) % 1; puffs.add(x + Math.sin(i * 2.3) * (1 + q * 3) + q * 3, top + 1.5 + q * 9, z + Math.cos(i * 1.7) * (1 + q * 3), 3 + q * 6, i % 2 ? STEAM : DIM, 0.26 * (1 - q) * Math.min(1, q * 6) * h); }
        if (once(`peak:${run.start}`)) { spray(x, g + 1, z, 40, 13, 14, 0.8, run.start); vfx.kick = Math.max(vfx.kick, 0.06); }
        if (once(`spit:${Math.floor(t * 4)}`)) spray(x, top + 0.5, z, 5, 4, 12, 0.5, Math.floor(t * 4));
      }
      if (burst.size > 256) burst.clear();
      for (const s of [pools, rings, puffs, glows]) s.end();
      beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      pools.dispose(); rings.dispose(); puffs.dispose(); glows.dispose(); beams.dispose(); sparks.dispose(); rimGeo.dispose(); peakGeo.dispose(); mat.dispose();
      disposeTex(ringT, dot, band, poolT);
    },
  };
  return vfx;
}
