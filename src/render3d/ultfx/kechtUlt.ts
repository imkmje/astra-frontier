/**
 * 케흐트 고유 장치 「탈피」 · 스킬 · 궁극기 「대탈피」 입체 연출 (그림만)
 * 읽는 값: state.poisonClouds (독 가루 구름), state.huskFx (허물 벗음·깨짐·사라짐·껍질 벗음·던짐),
 *          state.husks (서 있는 허물: 발밑에 옅은 연둣빛 테), state.ultRuns 의 대탈피.
 *
 *  · 허물 벗음 : 병력 둘레에 연둣빛 고리, 바랜 껍질 조각이 위로 튄다.
 *  · 허물      : 허물 모양 자체는 병력 그림(units3d)이 반투명 빈 껍질로 그린다. 여기서는 발밑에 끄는 둘레(옅은 테)만.
 *  · 깨짐      : 껍질 조각이 사방으로 튀고 연둣빛 가루가 피어오른다. 그 자리에 독 가루 구름이 남는다.
 *  · 독 가루   : 바닥에 연둣빛 얼룩, 위로 천천히 오르는 가루. 대탈피 중(2배)에는 더 짙다.
 *  · 대탈피    : 전선을 따라 땅이 갈라지며(빛나는 금), 연둣빛 가루와 껍질 조각이 흩날린다.
 * 글자는 쓰지 않는다.
 */
import * as THREE from 'three';
import type { BattleState, UltRun } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { S } from '../terrain3d';
import { Sprites, softDot, hash, smooth, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing, puffTex } from './fKit';
import { poisonMul } from '../../engine/shed';

const LIME = new THREE.Color(0xb8f060);
const LIME_HOT = new THREE.Color(1.1, 1.9, 0.5);
const POISON = new THREE.Color(0x8cc83c);
const PALE = new THREE.Color(0xd8d2b0);
const DUSK = new THREE.Color(0x2a3014);
/** 대탈피 금이 그어지는 데 걸리는 시간 · 남는 시간 */
const CRACK_IN = 0.6;
const CRACK_SHOW = 3.5;

type ShedRun = Extract<UltRun, { kind: 'greatShed' }>;

export function makeKechtUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const ring = thinRing(0.08);
  const dot = softDot();
  const puff = puffTex(5);

  const rings = new Sprites(160, ring, true, true, 6);
  const stains = new Sprites(160, dot, true, false, 5, true);
  const glows = new Sprites(400, dot, true, true, 6);
  const clouds = new Sprites(220, puff, false, true, 7);
  const sparks = new Sparks(900, dot, true);
  const chips = new Sparks(500, dot, false);
  stains.opacity = 0.55;
  group.add(stains.mesh, glows.mesh, rings.mesh, clouds.mesh, sparks.mesh, chips.mesh);

  const clock = new Clock();
  const seen = new Set<string>();
  let lastRun: ShedRun | null = null;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const clouds0 = state.poisonClouds ?? [];
      const fxs = (state.huskFx ?? []).filter((f) => t - f.at <= 1.4 && t >= f.at);
      const husks = state.husks ?? [];
      const runs = (state.ultRuns ?? []).filter((r): r is ShedRun => r.kind === 'greatShed');
      // 껍질 두르기 교리: 껍질 보호막을 두른 병력
      const shells = state.ktDoc ? state.units.filter((u) => u.ktShell && u.hp > 0) : [];
      // 끝난 대탈피도 금이 사라질 때까지 그린다 (엔진은 독 2배가 끝나면 지운다 → 시작 때를 기억한다)
      if (!clouds0.length && !fxs.length && !husks.length && !runs.length && !shells.length && sparks.live === 0 && chips.live === 0 && !lastRun) {
        if (group.visible) group.visible = false;
        if (seen.size > 300) seen.clear();
        return;
      }
      group.visible = true;
      for (const sp of [rings, stains, glows, clouds]) sp.begin(ctx.camera);
      const heavy = ctx.heavy ? 1 : 0.5;

      // ── 서 있는 허물: 발밑 옅은 끄는 테 ──
      for (const h of husks) {
        const x = h.x * S, z = h.y * S, g = ctx.ground(x, z);
        const left = h.until - t;
        const k = Math.min(1, left / 2) * (h.ult ? 0.5 : 0.35);
        rings.add(x, g + 0.12, z, 150 * 2 * S, LIME, k * 0.14, t * 0.15 + h.uid);
        glows.add(x, g + 0.1, z, 2.2, LIME, k);
      }

      // ── 껍질 두르기 교리: 몸에 두른 껍질 (바랜 껍질빛 테 두 겹과 둘레를 도는 조각, 남은 양만큼 짙게) ──
      for (const u of shells) {
        const sh = u.ktShell!;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z);
        const R = u.radius * S * 2.3;
        const k = Math.min(1, (sh.until - t) / 1.5) * (0.45 + 0.55 * Math.min(1, u.shield / Math.max(1, u.stats.maxHp * 0.3)));
        rings.add(x, g + 0.25, z, R * 2, PALE, 0.9 * k, t * 0.4 + u.uid);
        rings.add(x, g + 0.3, z, R * 1.55, LIME, 0.35 * k, -t * 0.6);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + t * 0.8 + u.uid;
          glows.add(x + Math.cos(a) * R * 0.95, g + 0.6 + 0.3 * Math.sin(t * 2 + i), z + Math.sin(a) * R * 0.95, 0.7, PALE, 0.7 * k);
        }
      }

      // ── 독 가루 구름 ──
      for (const c of clouds0) {
        const x = c.x * S, z = c.y * S, g = ctx.ground(x, z), R = c.r * S;
        const life = c.until - c.at, age = t - c.at;
        const k = Math.min(1, age / 0.3) * Math.min(1, (c.until - t) / 0.8);
        const strong = poisonMul(state, c.who) > 1;
        stains.add(x, g + 0.06, z, R * 2.1, DUSK, k, c.at * 3);
        glows.add(x, g + 0.09, z, R * 2.2, POISON, (strong ? 0.55 : 0.32) * k, -t * 0.2 + c.at);
        if (life > 0) rings.add(x, g + 0.15, z, R * 2 * (0.85 + 0.15 * Math.sin(t * 3 + c.at)), strong ? LIME_HOT : LIME, 0.45 * k, t * 0.3);
        for (let j = 0; j < (ctx.heavy ? 4 : 2); j++) {
          const a = hash(j, c.at) * Math.PI * 2 + t * 0.4, rr = R * (0.2 + 0.6 * hash(c.at, j));
          clouds.add(x + Math.cos(a) * rr, g + 1 + j * 0.6 + Math.sin(t * 1.3 + j) * 0.3, z + Math.sin(a) * rr, R * 0.9, POISON, (strong ? 0.5 : 0.32) * k, t * 0.2 + j);
        }
        if (hash(Math.floor(t * 30), c.at * 7) < 0.6 * heavy) {
          const a = hash(t * 13, c.at) * Math.PI * 2, rr = Math.sqrt(hash(c.at, t * 3)) * R;
          sparks.emit(x + Math.cos(a) * rr, g + 0.3, z + Math.sin(a) * rr, 0, 1.2 + hash(t, c.at) * 1.5, 0, 1.6, 0.35, strong ? LIME_HOT : LIME, 1, -0.3, 0.6, 0);
        }
      }

      // ── 일어난 일 ──
      for (const f of fxs) {
        const age = t - f.at;
        if (age < 0 || age > 1.4) continue;
        const x = f.x * S, z = f.y * S, g = ctx.ground(x, z), R = Math.max(0.8, f.r * S);
        const k = 1 - age / 1.4, grow = smooth(Math.min(1, age / 0.45));
        if (f.kind === 'shed' || f.kind === 'layer') rings.add(x, g + 0.2, z, R * (f.kind === 'layer' ? 5 : 3.4) * (0.4 + 0.6 * grow), LIME_HOT, 1.1 * k, 0);
        else if (f.kind === 'break') rings.add(x, g + 0.2, z, R * 5 * grow, LIME, 1.2 * k, 0);
        else if (f.kind === 'fade') glows.add(x, g + 0.2, z, R * 2.4, PALE, 0.3 * k);
        const key = `${f.kind}:${f.at}:${f.x | 0}:${f.y | 0}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const big = f.kind === 'break' || f.kind === 'layer';
        if (big) vfx.kick = Math.max(vfx.kick, f.kind === 'layer' ? 0.12 : 0.06);
        // 껍질 조각 (바랜 뼈빛, 보통 섞기) · 연둣빛 가루 (덧칠)
        const nc = (f.kind === 'fade' ? 6 : big ? 26 : 14) * heavy;
        for (let j = 0; j < nc; j++) {
          const a = hash(j, f.at) * Math.PI * 2, sp = (big ? 4 : 2.5) + hash(f.at, j) * (big ? 7 : 4);
          chips.emit(x, g + R * 0.8, z, Math.cos(a) * sp, 3 + hash(j, 5) * (big ? 7 : 4), Math.sin(a) * sp, 0.9, big ? 0.32 : 0.24, PALE, 1, 14, 0.5, 0);
        }
        if (f.kind !== 'fade' && f.kind !== 'toss') {
          for (let j = 0; j < 18 * heavy; j++) {
            const a = hash(j, f.at * 3) * Math.PI * 2, sp = 1 + hash(f.at, j * 2) * 3;
            sparks.emit(x, g + 0.6, z, Math.cos(a) * sp, 1.5 + hash(j, 9) * 3, Math.sin(a) * sp, 1.2, 0.5, LIME, 1, -0.5, 1.2, 0);
          }
        }
      }

      // ── 대탈피: 전선을 따라 땅이 갈라진다 ──
      for (const r of runs) if (!lastRun || r.start >= lastRun.start) lastRun = { ...r };
      if (lastRun) {
        const r = lastRun, age = t - r.start;
        if (age > CRACK_SHOW + 1) lastRun = null;
        else {
          const fade = age < CRACK_IN ? 1 : Math.max(0, 1 - (age - CRACK_SHOW + 1));
          const grow = smooth(Math.min(1, age / CRACK_IN));
          const fx0 = r.front.x * S, fz0 = r.front.y * S;
          const dx = Math.cos(r.dir), dz = Math.sin(r.dir), nx = -dz, nz = dx;
          // 금: 전선 가로로 길게 하나 + 앞뒤로 갈라져 나가는 가지 여섯
          const lines: Array<[number, number, number, number]> = [];
          const half = 300 * S * grow;
          lines.push([fx0 - nx * half, fz0 - nz * half, fx0 + nx * half, fz0 + nz * half]);
          for (let i = 0; i < 6; i++) {
            const off = ((i + 0.5) / 6 - 0.5) * 2 * half;
            const ax = fx0 + nx * off, az = fz0 + nz * off;
            const len = (90 + hash(i, r.start) * 120) * S * grow, side = i % 2 ? 1 : -1;
            const bend = (hash(r.start, i) - 0.5) * 0.9;
            const bx = ax + (dx * side + nx * bend) * len, bz = az + (dz * side + nz * bend) * len;
            lines.push([ax, az, bx, bz]);
          }
          for (const [ax, az, bx, bz] of lines) {
            const L = Math.hypot(bx - ax, bz - az);
            const n = Math.max(1, Math.round(L / 2.2));
            const rot = Math.atan2(bx - ax, bz - az);
            for (let i = 0; i < n; i++) {
              const u = (i + 0.5) / n;
              const jit = (hash(i, ax) - 0.5) * 0.8;
              // 금이 곧지 않게 옆으로 들쭉날쭉 (선분 방향에 수직으로)
              const px = -(bz - az) / (L || 1), pz = (bx - ax) / (L || 1), zz = Math.sin(u * 23 + ax) * 0.5 + jit;
              const x = ax + (bx - ax) * u + px * zz, z = az + (bz - az) * u + pz * zz, g = ctx.ground(x, z);
              stains.add(x, g + 0.07, z, 0.55, DUSK, fade, rot + jit * 0.4, (L / n) / 0.55 * 1.2);
              glows.add(x, g + 0.1, z, 0.35, LIME_HOT, 0.9 * fade, rot + jit * 0.4, (L / n) / 0.35 * 1.1);
              if (age < CRACK_SHOW && hash(Math.floor(t * 20), i + ax) < 0.06 * heavy) {
                sparks.emit(x, g + 0.2, z, (hash(t, i) - 0.5) * 2, 2 + hash(i, t) * 4, (hash(i * 3, t) - 0.5) * 2, 1.4, 0.45, LIME, 1, -0.4, 0.8, 0);
              }
            }
          }
          const key = `ult:${r.start}`;
          if (!seen.has(key)) {
            seen.add(key);
            vfx.kick = Math.max(vfx.kick, 0.4);
            // 한꺼번에 흩날리는 껍질 조각과 가루
            for (let j = 0; j < 140 * heavy; j++) {
              const off = (hash(j, 1) - 0.5) * 2 * 300 * S;
              const x = fx0 + nx * off + dx * (hash(j, 2) - 0.5) * 8, z = fz0 + nz * off + dz * (hash(j, 2) - 0.5) * 8, g = ctx.ground(x, z);
              const a = hash(j, 3) * Math.PI * 2, sp = 2 + hash(j, 4) * 6;
              if (j % 2) chips.emit(x, g + 0.5, z, Math.cos(a) * sp, 4 + hash(j, 5) * 8, Math.sin(a) * sp, 1.3, 0.38, PALE, 1, 12, 0.4, 0);
              else sparks.emit(x, g + 0.5, z, Math.cos(a) * sp * 0.5, 2 + hash(j, 6) * 5, Math.sin(a) * sp * 0.5, 2.2, 0.6, LIME, 1, -0.3, 0.8, 0);
            }
          } else if (age < 1) vfx.kick = Math.max(vfx.kick, 0.06);
        }
      }

      for (const sp of [rings, stains, glows, clouds]) sp.end();
      sparks.tick(dt, ctx.camera);
      chips.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, stains, glows, clouds]) sp.dispose();
      sparks.dispose(); chips.dispose();
      disposeTex(ring, dot, puff);
    },
  };
  return vfx;
}
