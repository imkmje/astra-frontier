/**
 * 카논 고유 장치 「판결 기입」 · 궁극기 「판결문 낭독」 입체 연출 (그림만)
 * 읽는 값: state.verdicts (기입된 적·남은 때·옮겨 간 자리 moved), state.verdictHits (판결이 내려진 자리),
 *          state.verdictReading (낭독한 자리·반지름·끝나는 때).
 *
 *  · 기입된 적 : 머리 위에 천천히 도는 금빛 인장, 발밑에 남은 때만큼 줄어드는 금 점 고리. 마지막 2초는 밝게 깜빡인다.
 *  · 내려질 때 : 하늘에서 금빛 기둥이 내리꽂히고 섬광과 금 불꽃이 튄다 (큰 적·보스는 더 크게).
 *  · 옮겨 갈 때 : 쓰러진 자리에서 새 과녁까지 빛 실이 0.5초 이어지고, 빛 알갱이가 실을 타고 건너간다.
 *  · 낭독      : 글자가 둘린 금빛 두루마리 고리가 하늘에서 내려와 반지름 전체에 깔린다. 낭독 내내 은은히 돌다가 끝나면 걷힌다.
 */
import * as THREE from 'three';
import type { BattleState, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { markLeft } from '../../engine/verdict';
import { S } from '../terrain3d';
import { Beams, GroundDecal, Sprites, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { thinRing } from './fKit';

const GOLD = new THREE.Color(0xf2d27a);
const GOLD_HOT = new THREE.Color(1.8, 1.45, 0.75);
const LIGHT = new THREE.Color(0xfff4d2);
const P_GOLD = new THREE.Color(1.7, 1.3, 0.55);
const MARK_MAX = 90;
const ARC_DOTS = 16;
const HIT_SHOW = 0.55;
const MOVE_SHOW = 0.5;

export function makeCanonUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  // 인장: 겉 고리 + 안쪽 고리 + 눈금 열둘 + 가운데 펼친 두루마리 모양
  const sigilTex = canvasTex(128, (g, c) => {
    g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.86, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.66, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.68, c + Math.sin(a) * c * 0.68); g.lineTo(c + Math.cos(a) * c * (i % 3 ? 0.76 : 0.84), c + Math.sin(a) * c * (i % 3 ? 0.76 : 0.84));
      g.lineWidth = i % 3 ? 2 : 4; g.stroke();
    }
    g.fillRect(c * 0.62, c * 0.56, c * 0.76, c * 0.12);
    g.fillRect(c * 0.62, c * 1.32, c * 0.76, c * 0.12);
    g.globalAlpha = 0.75;
    for (let i = 0; i < 3; i++) g.fillRect(c * 0.72, c * (0.8 + i * 0.16), c * (0.56 - i * 0.12), c * 0.06);
  });
  // 낭독 고리: 바깥·안쪽 두 줄 테 사이에 글자 같은 획을 빙 둘러 적는다
  const scrollTex = canvasTex(512, (g, c) => {
    g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 6; g.beginPath(); g.arc(c, c, c * 0.97, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.92, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, c * 0.8, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(c, c, c * 0.77, 0, Math.PI * 2); g.stroke();
    const n = 64;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.save(); g.translate(c + Math.cos(a) * c * 0.86, c + Math.sin(a) * c * 0.86); g.rotate(a + Math.PI / 2);
      const w = c * 0.03, h = c * 0.045;
      g.globalAlpha = 0.6 + hash(i, 2) * 0.4;
      for (let k = 0; k < 3; k++) if (hash(i, k + 5) > 0.3) g.fillRect(-w + hash(i, k) * w, -h + k * h * 0.7, w * (0.6 + hash(k, i)), h * 0.22);
      g.fillRect(-w * 0.1, -h, w * 0.2, h * 2 * hash(i, 9));
      g.restore();
    }
    g.globalAlpha = 0.18;
    const gr = g.createRadialGradient(c, c, c * 0.3, c, c, c * 0.8);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.8, 0, Math.PI * 2); g.fill();
  });
  const ring = thinRing(0.06);
  const dot = softDot();
  const band = canvasTex(64, (g, c) => {
    const gr = g.createLinearGradient(0, 0, c * 2, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });

  const reading = new GroundDecal(scrollTex, GOLD.clone(), true, 32, 5);
  const readRing = new GroundDecal(ring, GOLD.clone(), true, 32, 5);
  const sigils = new Sprites(MARK_MAX + 32, sigilTex, false, true, 9);
  const floor = new Sprites(MARK_MAX * ARC_DOTS, dot, false, true, 7);
  const rings = new Sprites(MARK_MAX + 32, ring, true, true, 6);
  const glows = new Sprites(MARK_MAX + 64, dot, false, true, 8);
  const beams = new Beams(MARK_MAX + 32, band, true, 8);
  const sparks = new Sparks(600, dot, true);
  group.add(reading.mesh, readRing.mesh, rings.mesh, floor.mesh, beams.mesh, sigils.mesh, glows.mesh, sparks.mesh);

  const clock = new Clock();
  const byUid = new Map<number, UnitState>();
  const burst = new Set<string>();
  let readAt = -1;

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const list = state.verdicts, hits = state.verdictHits, rd = state.verdictReading;
      if (!list?.length && !hits?.length && !rd && sparks.live === 0) {
        if (group.visible) { group.visible = false; reading.hide(); readRing.hide(); }
        return;
      }
      group.visible = true;
      sigils.begin(ctx.camera); floor.begin(ctx.camera); rings.begin(ctx.camera); glows.begin(ctx.camera); beams.begin(ctx.camera);
      byUid.clear();
      if (list?.length) for (const u of state.units) if (u.hp > 0) byUid.set(u.uid, u);

      // 기입된 적: 머리 위 인장 + 발밑 남은 때 점 고리 + 옮겨 온 빛 실
      let n = 0;
      if (list) for (const m of list) {
        const u = byUid.get(m.uid);
        if (!u || n++ >= MARK_MAX) continue;
        const x = u.pos.x * S, z = u.pos.y * S, g = ctx.ground(x, z), top = ctx.topOf(u);
        const w = u.radius * S * 2 + 0.8;
        const left = Math.max(0, m.until - t), frac = markLeft(state, m);
        const last = left < 2;
        const blink = last ? 0.7 + 0.6 * Math.abs(Math.sin(t * (8 + (2 - left) * 6))) : 1;
        const k = (m.ult ? 1.1 : 1.3) * blink * (last ? 1.4 : 1);
        const bob = Math.sin(t * 2.2 + m.id) * 0.12;
        sigils.add(x, g + top + 1.4 + bob, z, Math.max(2.1, w * 1.35) * (last ? 1.12 : 1), last ? GOLD_HOT : GOLD, k, t * 0.8 + m.id);
        glows.add(x, g + top + 1.4 + bob, z, Math.max(2.6, w * 1.6), GOLD, 0.35 * blink);
        // 점 고리: 남은 비율만큼 점이 켜진다 (위에서 시계 방향으로 꺼진다)
        const lit = Math.ceil(frac * ARC_DOTS - 1e-6);
        const R = Math.max(1.4, w * 0.95);
        for (let i = 0; i < ARC_DOTS; i++) {
          const a = -Math.PI / 2 + (i / ARC_DOTS) * Math.PI * 2;
          const on = i < lit;
          floor.add(x + Math.cos(a) * R, g + 0.25, z + Math.sin(a) * R, on ? 0.55 : 0.3, on ? (last ? GOLD_HOT : GOLD) : GOLD, on ? 1.2 * blink : 0.2);
        }
        rings.add(x, g + 0.12, z, R * 2.2, GOLD, 0.45 * blink, t * 0.5);
        // 옮겨 왔다: 쓰러진 자리 → 새 과녁 빛 실
        if (m.moved) {
          const age = t - m.moved.at;
          if (age >= 0 && age < MOVE_SHOW) {
            const fx = m.moved.x * S, fz = m.moved.y * S, fg = ctx.ground(fx, fz) + 1.2;
            const f = 1 - age / MOVE_SHOW;
            beams.add(fx, fg, fz, x, g + top * 0.7, z, 0.35, LIGHT, 1.6 * f);
            beams.add(fx, fg, fz, x, g + top * 0.7, z, 1.0, GOLD, 0.5 * f);
            const p = smooth(age / (MOVE_SHOW * 0.7));
            glows.add(fx + (x - fx) * p, fg + (g + top * 0.7 - fg) * p + Math.sin(p * Math.PI) * 1.2, fz + (z - fz) * p, 1.4, GOLD_HOT, 1.4 * f);
          }
        }
      }

      // 판결이 내려진 자리: 하늘 기둥 + 섬광 + 금 불꽃 (한 번씩)
      if (hits) for (const h of hits) {
        const age = t - h.at;
        if (age < 0 || age > HIT_SHOW) continue;
        const x = h.x * S, z = h.y * S, g = ctx.ground(x, z);
        const big = h.big || !!h.boss;
        const key = `${h.uid}:${h.at}`;
        if (!burst.has(key)) {
          burst.add(key);
          const cnt = (big ? 22 : 12) * (ctx.heavy ? 1 : 0.5);
          for (let j = 0; j < cnt; j++) {
            const a = hash(h.uid, j) * Math.PI * 2, sp = (big ? 7 : 4.5) * (0.4 + hash(j, h.uid));
            sparks.emit(x, g + 0.6, z, Math.cos(a) * sp, 2 + hash(j, 7) * 6, Math.sin(a) * sp, 0.45 + hash(j, 3) * 0.3, 0.3 + hash(j, 9) * 0.25, P_GOLD, 1, 14, 0.6, 0.7);
          }
          vfx.kick = Math.max(vfx.kick, big ? 0.12 : h.ult ? 0.02 : 0.05);
        }
        const f = 1 - age / HIT_SHOW;
        const drop = smooth(age / 0.12);
        const H = big ? 16 : 11;
        const wB = (big ? 1.6 : 0.9) * (0.4 + 0.6 * f);
        beams.add(x, g + H, z, x, g + H - (H - 0.1) * drop, z, wB, LIGHT, 2.2 * f);
        beams.add(x, g + H, z, x, g + H - (H - 0.1) * drop, z, wB * 2.6, GOLD, 0.7 * f);
        if (age < 0.25) glows.add(x, g + 1, z, (big ? 7 : 4) * (0.6 + age * 2), GOLD_HOT, 2 * (1 - age / 0.25));
        rings.add(x, g + 0.15, z, (big ? 6 : 3.5) * (0.5 + smooth(age / HIT_SHOW) * 1.3), GOLD, 1.4 * f, 0);
      }
      if (burst.size > 256) {
        const live = new Set((hits ?? []).map((h) => `${h.uid}:${h.at}`));
        for (const k of burst) if (!live.has(k)) burst.delete(k);
      }

      // 낭독: 두루마리 고리가 하늘에서 내려와 깔린다
      if (rd) {
        if (rd.at !== readAt) { readAt = rd.at; vfx.kick = Math.max(vfx.kick, 0.3); }
        const age = t - rd.at, x = rd.x * S, z = rd.y * S, R = rd.r * S;
        const down = smooth(age / 0.9);
        const fade = t > rd.until ? 1 - smooth((t - rd.until) / 1.2) : 1;
        const op = Math.min(1, age / 0.15) * fade;
        reading.place(x, z, R * (1.25 - 0.25 * down), age * 0.12, 0.9 * op, ctx.ground, 0.3 + (1 - down) * 14);
        readRing.place(x, z, R * (0.4 + 0.6 * smooth(age / 0.5)), 0, 0.8 * op * (age < 1 ? 1 : 0.5), ctx.ground, 0.25);
        if (age < 0.9) {
          // 내려오는 동안 고리 둘레의 인장 열둘
          const y = ctx.ground(x, z) + 0.3 + (1 - down) * 14;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + age * 0.6;
            sigils.add(x + Math.cos(a) * R, y + 1.5, z + Math.sin(a) * R, 3.2, GOLD, 1.2 * (1 - down * 0.6), a);
          }
          glows.add(x, y + 1, z, R * 0.6, GOLD, 0.35 * (1 - down));
        }
      } else { reading.hide(); readRing.hide(); }

      sigils.end(); floor.end(); rings.end(); glows.end(); beams.end();
      sparks.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [sigils, floor, rings, glows]) sp.dispose();
      beams.dispose(); sparks.dispose(); reading.dispose(); readRing.dispose();
      disposeTex(sigilTex, scrollTex, ring, dot, band);
    },
  };
  return vfx;
}
