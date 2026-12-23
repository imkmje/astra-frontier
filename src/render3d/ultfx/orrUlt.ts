/**
 * 5.92 오르 궁극기 「시간 정지」 입체 연출 (그림만)
 * 읽는 값: 엔진이 남기는 STASIS_COLOR 큰 고리(고른 곳·반지름), 병력의 stasisUntil·stasisBank.
 *
 *  · 펼침 (0~0.7초) : 바닥에 시계판이 펼쳐지고 바늘이 빠르게 돌다가 뚝 멈춘다. 푸른 빛 한 번.
 *  · 멈춤           : 바늘이 꼼짝하지 않는다. 빛 알갱이가 공중에 그대로 떠 있고, 멈춘 적은 저마다 작은 시계 고리에 갇힌다.
 *                     쌓인 피해가 많을수록 고리가 밝아진다.
 *  · 풀림           : 바늘이 한 바퀴 몰아 돌고, 고리가 바깥으로 터지며 떠 있던 알갱이가 떨어진다.
 * 글자는 쓰지 않는다.
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { STASIS_COLOR } from '../../engine/mechanics';
import { S } from '../terrain3d';
import { GroundDecal, Sprites, canvasTex, disposeTex, hash, smooth, softDot } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const BLUE = new THREE.Color(0x8fb4ff);
const PALE = new THREE.Color(0xdbe7ff);
const HOT = new THREE.Color(1.3, 1.5, 1.9);
/** 이보다 큰 고리만 '시간이 멈춘 자리'로 본다 (병력마다 남기는 작은 고리와 가른다) */
const MIN_SIZE = 200;
const OPEN = 0.7;
const CLOSE = 0.9;
const MOTES = 90;
const MAX_ZONES = 3;
const MAX_FROZEN = 60;

interface Zone { at: number; until: number; x: number; z: number; R: number; slot: number; burst: boolean }

/** 시계판: 바깥 두 줄 고리, 눈금 예순, 큰 눈금 열둘 */
const dialTex = () => canvasTex(512, (g, c) => {
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  const ring = (r: number, w: number, a: number) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(c, c, c * r, 0, Math.PI * 2); g.stroke(); };
  const gr = g.createRadialGradient(c, c, c * 0.2, c, c, c * 0.97);
  gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.2)');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.96, 0, Math.PI * 2); g.fill();
  ring(0.96, 5, 1); ring(0.88, 2, 0.7); ring(0.5, 2, 0.45); ring(0.08, 4, 0.9);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.globalAlpha = big ? 1 : 0.55; g.lineWidth = big ? 8 : 2.5;
    const r0 = c * (big ? 0.74 : 0.82), r1 = c * 0.87;
    g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); g.stroke();
  }
});
/** 바늘 하나 (가운데에서 +x 쪽으로) */
const handTex = (len: number, w: number) => canvasTex(512, (g, c) => {
  g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10;
  g.beginPath(); g.moveTo(c - c * 0.1, c); g.lineTo(c + c * len * 0.25, c - w); g.lineTo(c + c * len, c); g.lineTo(c + c * len * 0.25, c + w); g.closePath(); g.fill();
});
/** 멈춘 적을 가두는 작은 시계 고리 */
const lockTex = () => canvasTex(128, (g, c) => {
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.88, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 8; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.66, c + Math.sin(a) * c * 0.66); g.lineTo(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8); g.stroke(); }
});

export function makeOrrUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const dot = softDot(), ring = thinRing(0.05), dial = dialTex(), long = handTex(0.8, 9), short = handTex(0.5, 13), lock = lockTex();
  const sets = Array.from({ length: MAX_ZONES }, () => {
    const d = { dial: new GroundDecal(dial, BLUE.clone(), true, 32, 5), long: new GroundDecal(long, PALE.clone(), true, 24, 6), short: new GroundDecal(short, PALE.clone(), true, 24, 6), wave: new GroundDecal(ring, PALE.clone(), true, 32, 6) };
    group.add(d.dial.mesh, d.long.mesh, d.short.mesh, d.wave.mesh);
    return d;
  });
  const hide = (i: number) => { const d = sets[i]; d.dial.hide(); d.long.hide(); d.short.hide(); d.wave.hide(); };
  const motes = new Sprites(MOTES * MAX_ZONES, dot, false, true, 8);
  const locks = new Sprites(MAX_FROZEN * 2, lock, true, true, 7);
  const glows = new Sprites(MAX_FROZEN + MAX_ZONES, dot, false, true, 7);
  const sparks = new Sparks(400, dot, true);
  group.add(motes.mesh, locks.mesh, glows.mesh, sparks.mesh);
  const clock = new Clock();
  const zones: Zone[] = [];
  let seen = -1;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time, dt = clock.step(t);
      if (t < seen) { seen = -1; zones.length = 0; sets.forEach((_, i) => hide(i)); }
      for (let i = state.particles.length - 1, n = 0; i >= 0 && n < 120; i--, n++) {
        const p = state.particles[i];
        if (p.kind !== 'ring' || p.color !== STASIS_COLOR || p.size < MIN_SIZE) continue;
        const x = p.pos.x * S, z = p.pos.y * S;
        if (zones.some((q) => Math.abs(q.x - x) < 0.01 && Math.abs(q.z - z) < 0.01 && t - q.at < 1.5)) continue;
        // 멈춘 때: 그 안에서 가장 늦게 풀리는 적을 따른다. 아무도 없으면 잠깐 비치고 끝난다
        const r = p.size / 2;
        let until = 0;
        for (const u of state.units) if (u.stasisUntil !== undefined && u.hp > 0 && Math.hypot(u.pos.x - p.pos.x, u.pos.y - p.pos.y) <= r + u.radius + 40) until = Math.max(until, u.stasisUntil);
        if (until <= t) continue;
        if (zones.length >= MAX_ZONES) { hide(zones[0].slot); zones.shift(); }
        let slot = 0; while (zones.some((q) => q.slot === slot)) slot++;
        zones.push({ at: t, until, x, z, R: r * S, slot, burst: false });
        vfx.kick = Math.max(vfx.kick, 0.25);
      }
      seen = t;
      if (!zones.length && sparks.live === 0) { group.visible = false; return; }
      group.visible = true;
      for (const sp of [motes, locks, glows]) sp.begin(ctx.camera);

      for (let i = zones.length - 1; i >= 0; i--) {
        const q = zones[i], age = t - q.at, out = t - q.until, d = sets[q.slot];
        if (out > CLOSE) { hide(q.slot); zones.splice(i, 1); continue; }
        const open = smooth(age / OPEN), gone = out > 0 ? smooth(out / CLOSE) : 0, k = Math.min(1, age / 0.15) * (1 - gone);
        const R = q.R * (0.35 + 0.65 * open);
        // 바늘: 펼치며 빠르게 돌다 뚝 멈춤 → 풀릴 때 몰아서 돈다
        const run = (1 - (1 - Math.min(1, age / OPEN)) ** 3), rush = out > 0 ? gone * Math.PI * 2 : 0;
        const tick = age < OPEN ? 0 : Math.sin(age * 40) * 0.05 * Math.max(0, 1 - (age - OPEN) / 0.35);
        d.dial.place(q.x, q.z, R, 0, 0.75 * k, ctx.ground, 0.24);
        d.long.place(q.x, q.z, R, 2.25 + run * Math.PI * 4 + tick + rush * 3, k, ctx.ground, 0.3);
        d.short.place(q.x, q.z, R, -1.5 + run * Math.PI * 0.8 + rush, k, ctx.ground, 0.32);
        if (out > 0) d.wave.place(q.x, q.z, q.R * (0.3 + 1.0 * gone), 0, 1 - gone, ctx.ground, 0.3);
        else d.wave.place(q.x, q.z, q.R * smooth(age / 0.5) * 1.05, 0, 0.9 * (1 - smooth(age / 0.8)), ctx.ground, 0.3);
        const g0 = ctx.ground(q.x, q.z);
        if (age < 0.35) glows.add(q.x, g0 + 1.5, q.z, q.R * 0.9, BLUE, 0.6 * (1 - age / 0.35));
        // 공중에 멈춘 알갱이: 자리를 지킨다 (풀리면 떨어진다)
        const n = ctx.heavy ? MOTES : MOTES >> 1;
        for (let j = 0; j < n; j++) {
          const a = hash(j, 3) * Math.PI * 2, rr = Math.sqrt(hash(j, 5)) * q.R * 0.95;
          const x = q.x + Math.cos(a) * rr, z = q.z + Math.sin(a) * rr, h = 0.8 + hash(j, 7) * 6;
          const fall = out > 0 ? out * out * 14 : 0;
          if (fall > h) continue;
          const rise = smooth((age - hash(j, 9) * 0.3) / 0.4);
          motes.add(x, ctx.ground(x, z) + h * rise - fall, z, 0.28 + hash(j, 11) * 0.42, j % 4 ? PALE : HOT, 0.85 * rise * (1 - gone));
        }
        if (out >= 0 && !q.burst) {
          q.burst = true; vfx.kick = Math.max(vfx.kick, 0.3);
          const c = ctx.heavy ? 90 : 45;
          for (let j = 0; j < c; j++) { const a = hash(j, q.at) * Math.PI * 2, sp = 8 + hash(j, 2) * 12; sparks.emit(q.x + Math.cos(a) * q.R * 0.4, g0 + 0.8, q.z + Math.sin(a) * q.R * 0.4, Math.cos(a) * sp, 2 + hash(j, 4) * 5, Math.sin(a) * sp, 0.6, 0.45, j % 3 ? PALE : HOT, 1, 10, 1, 0.5); }
        }
      }
      // 멈춘 적: 발밑과 허리에 시계 고리. 쌓인 피해만큼 밝아진다
      let m = 0;
      if (zones.length) for (const u of state.units) {
        if (u.hp <= 0 || u.stasisUntil === undefined || t >= u.stasisUntil || m++ >= MAX_FROZEN) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z), w = u.radius * S * 2.6 + 0.9, top = ctx.topOf(u);
        const bank = Math.min(1, (u.stasisBank ?? 0) / Math.max(1, u.stats.maxHp * 0.6));
        const last = u.stasisUntil - t < 1.2 ? 0.7 + 0.3 * Math.sin(t * 26) : 1;
        locks.add(x, g + 0.15, z, w, PALE, (0.7 + bank) * last);
        locks.add(x, g + top * 0.55, z, w * 0.86, BLUE, (0.6 + bank * 1.2) * last, 0.26);
        if (bank > 0.02) glows.add(x, g + top * 0.55, z, w * 1.2, BLUE, 0.5 * bank * last);
      }
      for (const sp of [motes, locks, glows]) sp.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const d of sets) { d.dial.dispose(); d.long.dispose(); d.short.dispose(); d.wave.dispose(); }
      for (const sp of [motes, locks, glows]) sp.dispose();
      sparks.dispose();
      disposeTex(dot, ring, dial, long, short, lock);
    },
  };
  return vfx;
}
