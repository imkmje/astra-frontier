/**
 * 크쉬르 궁극기 「혈흔 추적」 입체 연출 (그림만)
 * 읽는 값: state.ult[쪽] {commanderId:'kshir', lastAt}, 궁극기가 남긴 큰 바닥 고리(particles 의 ring, 색 BLOOD_COLOR) 자리·크기,
 *          적의 blood {until} (피 냄새 표식), 표식 붙은 적의 lastAttacker (크쉬르 병력 ksh_ 이 잡았는가).
 *
 *  · 여는 순간 : 고른 곳에서 핏빛 안개가 확 번져 반지름 300 을 채우고, 바닥에 핏자국 무늬가 퍼졌다가 2초 남짓에 걷힌다 (병력을 오래 가리지 않게).
 *               판정 범위를 알 수 있게 은은한 붉은 테두리가 안개와 함께 남았다 사라진다.
 *  · 내내     : 표식 붙은 적 발밑에 도는 붉은 표식 고리, 몸에서 핏방울이 뚝뚝 떨어진다. 남은 3초는 고리가 깜빡인다.
 *  · 잡을 때  : 표식 붙은 적이 쓰러지면 피가 튄다 — 크쉬르 병력이 잡았으면 더 크게 (바닥에 핏자국이 2초 남는다).
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { BLOOD_COLOR, isHunter } from '../../engine/deep';
import { S } from '../terrain3d';
import { GroundDecal, Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { CastWatch, puffTex } from './fKit';

const RED = new THREE.Color(0xe0303c);
const RED_HOT = new THREE.Color(0xff7a6a);
const MIST = new THREE.Color(0x6a0c14);
const DARK = new THREE.Color(0x3a0508);
const P_RED = new THREE.Color(1.6, 0.12, 0.14);
const CAST_MAX = 3;
const MARK_MAX = 80;
const SPLAT_MAX = 24;
const PUFFS = 26;
const MIST_LIFE = 2.4;
const RADIUS_PX = 300;

interface Cast { slot: number; at: number; x: number; z: number; R: number }
interface Mark { x: number; z: number; top: number; w: number; killer: number | null; seen: number }
interface Splat { x: number; z: number; w: number; at: number; big: boolean }

export function makeKshirUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const stainTex = canvasTex(512, (g, c) => {
    // 핏자국: 가운데 번짐 + 바깥으로 튄 방울들 + 가는 테두리
    g.fillStyle = '#fff';
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.6);
    gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 160; i++) {
      const a = hash(i, 1) * Math.PI * 2, r = c * (0.15 + 0.78 * Math.sqrt(hash(i, 2))), R = 1 + hash(i, 3) * 4.5 * (1 - r / c);
      g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, R * 1.8, R, a, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4;
    g.beginPath(); g.arc(c, c, c * 0.96, 0, Math.PI * 2); g.stroke();
  });
  const markTex = canvasTex(128, (g, c) => {
    // 표식 고리: 둥근 테 + 사냥감 눈금 셋 (안쪽으로 찌르는 가시)
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 7;
    g.beginPath(); g.arc(c, c, c * 0.78, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.98, c + Math.sin(a) * c * 0.98);
      g.lineTo(c + Math.cos(a + 0.16) * c * 0.7, c + Math.sin(a + 0.16) * c * 0.7);
      g.lineTo(c + Math.cos(a) * c * 0.45, c + Math.sin(a) * c * 0.45);
      g.lineTo(c + Math.cos(a - 0.16) * c * 0.7, c + Math.sin(a - 0.16) * c * 0.7); g.closePath(); g.fill();
    }
  });
  const dropTex = canvasTex(32, (g, c) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(c, 2); g.quadraticCurveTo(c * 1.7, c * 1.3, c, c * 1.9); g.quadraticCurveTo(c * 0.3, c * 1.3, c, 2); g.fill();
  });
  const splatTex = canvasTex(128, (g, c) => {
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(c, c, c * 0.32, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 16; i++) {
      const a = hash(i, 4) * Math.PI * 2, r = c * (0.35 + 0.55 * hash(i, 5)), R = 2 + hash(i, 6) * 7;
      g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, R * 1.6, R, a, 0, Math.PI * 2); g.fill();
    }
  });
  const puff = puffTex(7);
  const dot = softDot();

  const stains: GroundDecal[] = [];
  for (let i = 0; i < CAST_MAX; i++) stains.push(new GroundDecal(stainTex, RED.clone().multiplyScalar(0.9), true, 24, 5));
  const mist = new Sprites(CAST_MAX * PUFFS, puff, false, false, 6);
  const marks = new Sprites(MARK_MAX + SPLAT_MAX, markTex, true, true, 5, true);
  const drops = new Sprites(MARK_MAX * 2, dropTex, false, false, 8);
  const splats = new Sprites(SPLAT_MAX, splatTex, true, false, 4, true);
  const glows = new Sprites(SPLAT_MAX + CAST_MAX, dot, false, true, 8);
  const spray = new Sparks(SPLAT_MAX * 16, dot, false);
  group.add(...stains.map((d) => d.mesh), splats.mesh, marks.mesh, mist.mesh, drops.mesh, glows.mesh, spray.mesh);

  const watch = new CastWatch('kshir');
  const casts: Cast[] = [];
  const marked = new Map<number, Mark>();
  const splatList: Splat[] = [];
  const clock = new Clock();
  const byUid = new Map<number, UnitState>();

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      watch.poll(state, () => {
        // 고른 곳 = 궁극기가 남긴 큰 핏빛 고리 (크기 = 반지름 × 2)
        let x = NaN, z = NaN, size = 0;
        for (let i = state.particles.length - 1; i >= 0 && i >= state.particles.length - 120; i--) {
          const p = state.particles[i];
          if (p.kind === 'ring' && p.color === BLOOD_COLOR && p.size >= 300 && p.size > size) { x = p.pos.x; z = p.pos.y; size = p.size; }
        }
        if (Number.isNaN(x)) return;
        if (casts.length >= CAST_MAX) { stains[casts[0].slot].hide(); casts.shift(); }
        let slot = 0;
        while (casts.some((k) => k.slot === slot)) slot++;
        casts.push({ slot, at: t, x: x * S, z: z * S, R: (size || RADIUS_PX * 2) * 0.5 * S });
        vfx.kick = Math.max(vfx.kick, 0.25);
      });
      const dt = clock.step(t);
      // 표식 붙은 적 (살아 있는 것) 모으기
      byUid.clear();
      let any = false;
      for (const u of state.units) if (u.hp > 0 && u.blood && t < u.blood.until) { byUid.set(u.uid, u); any = true; }
      if (!any && !marked.size && !casts.length && !splatList.length && spray.live === 0) { if (group.visible) { group.visible = false; for (const d of stains) d.hide(); } return; }
      group.visible = true;
      mist.begin(ctx.camera); marks.begin(ctx.camera); drops.begin(ctx.camera); splats.begin(ctx.camera); glows.begin(ctx.camera);
      // 핏빛 안개 + 바닥 핏자국
      mist.opacity = 0.3;
      for (let ci = casts.length - 1; ci >= 0; ci--) {
        const c = casts[ci];
        if (t < c.at) c.at = t;
        const age = t - c.at;
        if (age > MIST_LIFE) { stains[c.slot].hide(); casts.splice(ci, 1); continue; }
        const spread = 1 - (1 - smooth(age / 0.45)) ** 3;
        const out = smooth((age - 0.45) / (MIST_LIFE - 0.45));
        stains[c.slot].place(c.x, c.z, c.R * spread, 0.3, 0.85 * (1 - out) * Math.min(1, age / 0.1), ctx.ground, 0.22);
        const g0 = ctx.ground(c.x, c.z);
        if (age < 0.5) glows.add(c.x, g0 + 2, c.z, c.R * 1.2 * spread, RED, 0.6 * (1 - age / 0.5));
        const np = ctx.heavy ? PUFFS : 14;
        for (let i = 0; i < np; i++) {
          const a = hash(i, 21) * Math.PI * 2 + age * 0.15;
          const r = c.R * (0.2 + 0.8 * Math.sqrt(hash(i, 22))) * spread;
          const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
          const sz = (c.R * 0.45 + hash(i, 23) * c.R * 0.3) * (0.4 + 0.6 * spread) * (1 - out * 0.85);
          mist.add(x, ctx.ground(x, z) + 0.8 + hash(i, 24) * 1.5 + out * 2, z, sz, i % 3 ? MIST : DARK, 1, hash(i, 25) * 6.28 + age * 0.2, 0.55);
        }
      }
      // 표식
      for (const [uid, u] of byUid) {
        let m = marked.get(uid);
        if (!m) { m = { x: 0, z: 0, top: 2, w: 1, killer: null, seen: t }; marked.set(uid, m); }
        m.x = u.pos.x * S; m.z = u.pos.y * S; m.top = ctx.topOf(u); m.w = u.radius * S * 2 + 0.8; m.killer = u.lastAttacker; m.seen = t;
      }
      let nm = 0;
      for (const [uid, m] of marked) {
        const u = byUid.get(uid);
        if (!u) {
          marked.delete(uid);
          // 표식이 다 된 게 아니라 쓰러졌다 (사라졌거나 체력 0): 피가 튄다
          const dead = !state.units.some((x) => x.uid === uid && x.hp > 0);
          if (dead && t - m.seen < 0.5) {
            const k = m.killer !== null ? state.units.find((x) => x.uid === m.killer) : undefined;
            const big = isHunter(k);
            if (splatList.length >= SPLAT_MAX) splatList.shift();
            splatList.push({ x: m.x, z: m.z, w: m.w, at: t, big });
            const g = ctx.ground(m.x, m.z);
            const n = (big ? 14 : 7) * (ctx.heavy ? 1 : 0.5);
            for (let j = 0; j < n; j++) {
              const a = hash(uid, j) * Math.PI * 2, sp = (big ? 6 : 4) * (0.5 + hash(j, uid));
              spray.emit(m.x, g + m.top * 0.5, m.z, Math.cos(a) * sp, 3 + hash(j, 3) * (big ? 7 : 4), Math.sin(a) * sp, 0.5 + hash(j, 5) * 0.4, 0.35 + hash(j, 7) * 0.35, P_RED, 1, 18, 0.5, 0.8);
            }
            if (big) vfx.kick = Math.max(vfx.kick, 0.06);
          }
          continue;
        }
        if (nm++ >= MARK_MAX) continue;
        const g = ctx.ground(m.x, m.z);
        const left = u.blood!.until - t;
        const blink = left < 3 ? 0.4 + 0.6 * Math.abs(Math.cos(t * (7 + (3 - left) * 3))) : 1;
        const pulse = 0.85 + 0.15 * Math.sin(t * 6 + uid);
        marks.add(m.x, g + 0.14, m.z, m.w * 1.7 * pulse, RED, 1.5 * blink, t * 1.2 + uid);
        // 핏방울: 몸에서 떨어져 발밑에서 사라진다 (둘이 엇갈려)
        for (let j = 0; j < 2; j++) {
          const p = (t * 1.1 + hash(uid, j) + j * 0.5) % 1;
          const ox = (hash(uid, j + 3) - 0.5) * m.w * 0.6, oz = (hash(j + 3, uid) - 0.5) * m.w * 0.6;
          const y = g + m.top * 0.7 * (1 - p * p);
          drops.add(m.x + ox, y, m.z + oz, 0.32 * Math.min(1, (1 - p) * 5), P_RED, 1, 0, 1.6);
        }
      }
      // 튄 피: 바닥 핏자국 (2초) + 사냥꾼이 잡았으면 붉은 섬광
      for (let i = splatList.length - 1; i >= 0; i--) {
        const sp = splatList[i];
        if (t < sp.at) sp.at = t;
        const a = t - sp.at;
        if (a > 2.2) { splatList.splice(i, 1); continue; }
        const g = ctx.ground(sp.x, sp.z);
        const grow = smooth(a / 0.15);
        const fade = a < 1.6 ? 1 : 1 - (a - 1.6) / 0.6;
        splats.add(sp.x, g + 0.1, sp.z, sp.w * (sp.big ? 3.2 : 2.2) * grow * fade, DARK, 1, hash(sp.x, sp.z) * 6.28);
        if (sp.big && a < 0.35) {
          glows.add(sp.x, g + 1, sp.z, sp.w * 3.5 * (0.6 + a), RED_HOT, 2 * (1 - a / 0.35));
          marks.add(sp.x, g + 0.15, sp.z, sp.w * (2 + 4 * a), RED_HOT, 2 * (1 - a / 0.35), 0);
        }
      }
      mist.end(); marks.end(); drops.end(); splats.end(); glows.end();
      spray.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [mist, marks, drops, splats, glows]) sp.dispose();
      spray.dispose();
      for (const d of stains) d.dispose();
      disposeTex(stainTex, markTex, dropTex, splatTex, puff, dot);
    },
  };
  return vfx;
}
