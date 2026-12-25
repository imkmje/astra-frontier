/**
 * 레테 「자장가」 · 잠 · 이어진 꿈 · 속삭임 · 꿈 찢기 · 단잠 · 궁극기 「아무도 깨지 않는 밤」 입체 연출 (그림만, 5.104)
 * 읽는 값: 장치 상태의 songs (흐르는 자장가), 적의 dream (잠), state.dreamFx (짧은 그림), state.ultRuns 의 longNight.
 *
 *  · 자장가 : 바닥의 옅은 달빛 + 안쪽으로 천천히 모여드는 고리 + 위에 뜬 작은 초승달.
 *  · 잠     : 머리 위에 천천히 숨 쉬는 달빛 + 떠오르는 작은 빛 셋. 선잠(보스)은 고리만 돈다.
 *  · 이어진 꿈: 맞은 적에게서 다른 잠든 적에게 휘어 가는 빛줄기.
 *  · 긴 밤  : 바닥에 짙은 남빛 어둠이 깔리고, 큰 초승달이 떠서 별빛이 내린다. 끝날 때 새벽빛이 훑고 간다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Beams, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const MOON = new THREE.Color(0x8ea2ff), PALE = new THREE.Color(1.15, 1.2, 1.5), DUSK = new THREE.Color(0x141a3c), WARM = new THREE.Color(1.5, 1.25, 0.95), VIOLET = new THREE.Color(0xa07cff);

export function makeLetheUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ringT = thinRing(0.05), dot = softDot(), band = bandTex();
  // 초승달: 둥근 빛에서 옆으로 비낀 원을 파낸다
  const moonT = canvasTex(128, (g, c) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, c * 0.72, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(c * 1.34, c * 0.86, c * 0.62, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
  });
  // 고른 바닥 빛: 가운데는 옅고 가장자리만 부드럽게 진다
  const discT = canvasTex(128, (g, c) => {
    const q = g.createRadialGradient(c, c, 0, c, c, c); q.addColorStop(0, 'rgba(255,255,255,0.55)'); q.addColorStop(0.72, 'rgba(255,255,255,0.75)'); q.addColorStop(0.93, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(0, 0, c * 2, c * 2);
  });
  const shade = new Sprites(4, discT, true, false, 4);
  const floor = new Sprites(12, discT, true, true, 5);
  const rings = new Sprites(150, ringT, true, true, 6);
  const glows = new Sprites(320, dot, false, true, 8);
  const moons = new Sprites(60, moonT, false, true, 9);
  const beams = new Beams(320, band, true, 7);
  const sparks = new Sparks(260, dot, true);
  group.add(shade.mesh, floor.mesh, rings.mesh, glows.mesh, moons.mesh, beams.mesh, sparks.mesh);
  const sprites = [shade, floor, rings, glows, moons], clock = new Clock(), burst = new Set<string>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t), list = state.dreamFx;
      const songs = [...(state.mechanic.songs ?? []), ...(state.ally?.mechanic?.songs ?? [])];
      const run = state.ultRuns?.find((r) => r.kind === 'longNight');
      if (!state.dreamOn && !songs.length && !run && !list?.length && sparks.live === 0) { if (group.visible) group.visible = false; return; }
      group.visible = true;
      for (const s of sprites) s.begin(ctx.camera);
      beams.begin(ctx.camera);
      const once = (key: string): boolean => { if (burst.has(key)) return false; burst.add(key); return true; };
      const n3 = ctx.heavy ? 1 : 0.5;

      // 흐르는 자장가
      for (const g of songs) {
        const x = g.x * S, z = g.y * S, y = ctx.ground(x, z), R = g.r * S, up = smooth((t - g.from) / 0.5) * smooth((g.until - t) / 0.7);
        floor.add(x, y + 0.12, z, R * 2, MOON, 0.26 * up, 0);
        rings.add(x, y + 0.16, z, R * 2, PALE, 0.8 * up, 0);
        for (let i = 0; i < 3; i++) { const q = (t * 0.28 + i / 3) % 1; rings.add(x, y + 0.15, z, R * 2 * (1 - q * 0.92), MOON, 0.7 * Math.sin(q * Math.PI) * up, 0); }
        const by = y + 9 + Math.sin(t * 1.3) * 0.35;
        moons.add(x, by, z, 3.4, PALE, 0.95 * up, 0.35 + Math.sin(t * 0.9) * 0.12); glows.add(x, by, z, 6.5, MOON, 0.42 * up);
        const c = Math.round(16 * n3);
        for (let i = 0; i < c; i++) { const q = (t * (0.2 + hash(i, 3) * 0.12) + hash(i, 7)) % 1, a = hash(i, 1) * Math.PI * 2 + q * 1.4, d = R * (0.25 + hash(i, 5) * 0.65) * (1 - q * 0.25), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glows.add(px, ctx.ground(px, pz) + 6.5 * (1 - q), pz, 0.55, PALE, 0.9 * Math.sin(q * Math.PI) * up); }
      }

      // 잠든 적
      if (state.dreamOn) for (const u of state.units) {
        const d = u.dream;
        if (!d || u.hp <= 0) continue;
        const x = u.pos.x * S, z = u.pos.y * S, y = ctx.ground(x, z), r = Math.max(0.9, u.radius * S), k = smooth((t - d.from) / 0.4), left = d.until - t, warn = left < 1.2 ? 0.55 + 0.45 * Math.sin(t * 16) : 1;
        const breath = 0.5 + 0.5 * Math.sin(t * 1.9 + u.uid), top = y + 2.6 + r * 1.7;
        rings.add(x, y + 0.15, z, r * (2.7 + breath * 0.5), MOON, 0.85 * k * warn, 0);
        if (d.doze) { rings.add(x, top, z, r * 1.7, VIOLET, 0.6 * k, 0); continue; }
        moons.add(x, top + breath * 0.2, z, 1.15 + r * 0.32, PALE, 1.05 * k * warn, 0.35);
        glows.add(x, top + breath * 0.2, z, 2.4 + r * 0.6, MOON, (0.28 + 0.16 * breath) * k * warn);
        for (let i = 0; i < 2; i++) { const q = (t * 0.45 + i / 2 + hash(u.uid, 2)) % 1; glows.add(x + 0.5 + q * 0.9, top + 0.3 + q * 1.8, z, 0.3 + q * 0.35, PALE, 0.8 * Math.sin(q * Math.PI) * k); }
      }

      if (list) for (const f of list) {
        const age = t - f.at;
        if (age < 0) continue;
        const x = f.x * S, z = f.y * S, y = ctx.ground(x, z), R = f.r * S, key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        const spray = (n: number, sp: number, up: number, size: number, col: THREE.Color): void => { const c = Math.ceil(n * n3); for (let j = 0; j < c; j++) { const a = hash(j, f.x) * Math.PI * 2, q = sp * (0.4 + hash(f.y, j)); sparks.emit(x, y + 1.2, z, Math.cos(a) * q, up * (0.4 + hash(j, 4)), Math.sin(a) * q, size * (0.6 + hash(j, 6) * 0.8), 0.8, j % 2 ? col : PALE, 1, 6, 0.8, 0.8); } };
        if (f.kind === 'sleep') { if (age < 0.6) rings.add(x, y + 0.3 + age, z, Math.max(2, R * 6 * (1 - age)), PALE, 0.9 * (1 - age / 0.6), 0); }
        else if (f.kind === 'wake') { if (once(key)) spray(7, 4, 4, 0.35, MOON); if (age < 0.4) rings.add(x, y + 0.2, z, 2 + age * 10, PALE, 0.8 * (1 - age / 0.4), 0); }
        else if (f.kind === 'mare') { if (once(key)) spray(16, 6, 7, 0.5, VIOLET); if (age < 0.5) { glows.add(x, y + 1.6, z, 6 * (0.6 + age), VIOLET, 1.1 * (1 - age / 0.5)); rings.add(x, y + 0.2, z, 3 + age * 14, VIOLET, 1 - age / 0.5, 0); } }
        else if (f.kind === 'echo') {
          // 휘어 가는 꿈의 줄: 땅에서 살짝 떠 둥글게, 머리와 꼬리가 달린다
          if (age < 0.45) {
            const bx = f.tx! * S, bz = f.ty! * S, by = ctx.ground(bx, bz) + 1.5, len = Math.hypot(bx - x, bz - z), H = Math.min(5, 1 + len * 0.16), a = Math.max(0, (age - 0.14) / 0.31), b = Math.min(1, age / 0.18), N = 6;
            const P = (q: number): [number, number, number] => [x + (bx - x) * q, y + 1.5 + (by - y - 1.5) * q + Math.sin(q * Math.PI) * H, z + (bz - z) * q];
            for (let i = 0; i < N; i++) { const q0 = a + (b - a) * i / N, q1 = a + (b - a) * (i + 1) / N; if (q1 <= q0) continue; const [ax, ay, az] = P(q0), [cx, cy, cz] = P(q1); beams.add(ax, ay, az, cx, cy, cz, 0.34, i > 3 ? PALE : MOON, 0.95 * (0.35 + i / N)); }
            if (age > 0.16) glows.add(bx, by, bz, 2.4, PALE, 0.8 * (1 - (age - 0.16) / 0.29));
          }
        } else if (f.kind === 'hush') {
          if (age < 1) { floor.add(x, y + 0.12, z, R * 2, MOON, 0.5 * (1 - age), 0); for (let i = 0; i < 2; i++) { const q = Math.min(1, Math.max(0, age * 1.7 - i * 0.25)); rings.add(x, y + 0.18, z, R * 2 * (0.2 + 0.8 * smooth(q)), PALE, 1.1 * (1 - q), 0); } moons.add(x, y + 4 + age * 2.5, z, 4.2, PALE, 1 - age, 0.35); }
        } else if (f.kind === 'tear') {
          // 달이 둘로 갈라진다
          if (once(key)) { spray(12, 6, 6, 0.45, VIOLET); vfx.kick = Math.max(vfx.kick, 0.02); }
          if (age < 0.4) { const k = 1 - age / 0.4, w = 2.6 + R; beams.add(x - w, y + 4.4, z - w * 0.4, x + w, y + 0.8, z + w * 0.4, 0.75 * k, PALE, 1.4 * k); glows.add(x, y + 2, z, 4.6, VIOLET, 0.9 * k); }
        } else if (f.kind === 'rest') {
          if (age < 1.4) { const k = 1 - age / 1.4; floor.add(x, y + 0.12, z, R * 2, WARM, 0.3 * k, 0); rings.add(x, y + 0.17, z, R * 2 * smooth(age / 0.5), WARM, 0.9 * k, 0); const c = Math.round(18 * n3); for (let i = 0; i < c; i++) { const a = hash(i, 2) * Math.PI * 2, d = R * Math.sqrt(hash(i, 9)), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glows.add(px, ctx.ground(px, pz) + 0.5 + age * 3.2, pz, 0.7, WARM, 0.9 * k); } }
        } else if (f.kind === 'dawn') {
          if (once(key)) { spray(40, 16, 9, 0.7, WARM); vfx.kick = Math.max(vfx.kick, 0.06); }
          if (age < 1.1) { const q = age / 1.1; floor.add(x, y + 0.14, z, R * 2 * smooth(q * 2), WARM, 0.75 * (1 - q), 0); for (let i = 0; i < 2; i++) rings.add(x, y + 0.2, z, R * 2.1 * smooth(q * 1.6 - i * 0.15), WARM, 1.3 * (1 - q), 0); }
        }
      }

      // 긴 밤
      if (run) {
        const x = run.x * S, z = run.y * S, y = ctx.ground(x, z), R = run.reach * S, up = smooth((t - run.start) / 0.9) * smooth((run.until - t) / 0.4);
        shade.add(x, y + 0.09, z, R * 2.04, DUSK, 0.78 * up, 0);
        rings.add(x, y + 0.2, z, R * 2, MOON, 1 * up, 0); rings.add(x, y + 0.2, z, R * 1.93, PALE, 0.5 * up, 0);
        const my = y + 17 - (1 - up) * 7;
        glows.add(x, my, z, 17, MOON, 0.38 * up); moons.add(x, my, z, 10.5, PALE, 1.05 * up, 0.35);
        // 내리는 별빛
        const c = Math.round(60 * n3);
        for (let i = 0; i < c; i++) { const q = (t * (0.16 + hash(i, 3) * 0.16) + hash(i, 7)) % 1, a = hash(i, 1) * Math.PI * 2, d = R * 0.97 * Math.sqrt(hash(i, 5)), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glows.add(px, ctx.ground(px, pz) + 10 * (1 - q), pz, 0.5 + hash(i, 8) * 0.5, i % 4 ? PALE : MOON, 0.95 * Math.sin(q * Math.PI) * up); }
        // 1초마다 번지는 악몽
        const beat = (t - run.start) % 1; if (beat < 0.7 && t - run.start > 0.9) rings.add(x, y + 0.18, z, R * 2 * smooth(beat / 0.7), VIOLET, 0.7 * (1 - beat / 0.7) * up, 0);
        if (once(`night:${run.start}`)) vfx.kick = Math.max(vfx.kick, 0.03);
      }
      if (burst.size > 256) burst.clear();
      for (const s of sprites) s.end();
      beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const s of sprites) s.dispose();
      beams.dispose(); sparks.dispose(); disposeTex(ringT, dot, band, moonT, discT);
    },
  };
  return vfx;
}
