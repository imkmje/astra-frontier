/**
 * 카론 궁극기 「망자의 행진」 입체 연출 (그림만)
 * 읽는 값: state.ultRuns 의 {kind:'deadMarch', who, uids, until} (돌아온 망령 uid 와 끝나는 때),
 *          heroUnit(state, who) (카론 자리), 망령 병력 자리 · leapFrom/leapAt (카론 곁에서 튀어나오는 길).
 *          행진이 끝나 run 이 사라지면 망령마다 마지막으로 본 자리에서 잔향 파동을 그린다 (엔진 반경 90).
 *
 *  · 여는 순간 : 엔진 흰 섬광이 지나간 0.4초 뒤, 카론 발밑에 잿빛 강이 번진다 — 어두운 물빛 바닥 위로
 *               노 젓는 물결 고리가 박자 맞춰 밖으로 퍼진다. 행진 10초 동안 카론을 따라다닌다.
 *  · 돌아옴   : 망령마다 둘레에서 잿가루가 빙글 감기며 모여 몸이 되고, 모인 순간 잿빛 섬광.
 *  · 끝       : 망령마다 잿빛 고리 폭발 (반경 90) + 잿가루가 튀고, 넋 한 줄기가 카론에게 날아든다.
 */
import * as THREE from 'three';
import type { BattleState, MechanicOwner, UnitState } from '../../engine/types';
import type { UltVfx, VfxCtx } from './types';
import { heroUnit } from '../../engine/hero';
import { S } from '../terrain3d';
import { Beams, GroundDecal, Sprites, bandTex, canvasTex, softDot, smooth, hash, disposeTex } from './kitB';
import { Clock, Sparks } from './sparks';
import { aliveMap, thinRing } from './fKit';

const ASH = new THREE.Color(0xb8b0c4);
const ASH_HOT = new THREE.Color(0xeee6ff);
const VIOLET = new THREE.Color(0x9b84d6);
const RIVER = new THREE.Color(0x1b1824);
const OPEN_AT = 0.4;
const RUN_MAX = 2;
const GHOST_MAX = 20;
const MOTES = 9;
const BURST_PX = 90;
const STROKE = 0.9;
const BLAST_MAX = 24;
const SOOT = new THREE.Color(0x2a2433);

interface Ghost { uid: number; i: number; x: number; z: number; top: number; w: number }
interface March { slot: number; who: MechanicOwner; key: number; at: number; until: number; hx: number; hz: number; ghosts: Ghost[]; end: number }

export function makeCharonUlt(): UltVfx {
  const group = new THREE.Group();
  group.visible = false;
  const riverTex = canvasTex(256, (g, c) => {
    // 잿빛 강물: 가운데 짙고 가장자리로 풀린다 + 동심 물결 줄
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, c * 2, c * 2);
  });
  const waveTex = canvasTex(512, (g, c) => {
    // 물결: 끊긴 동심 호 여러 줄 (노가 지나간 자국)
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let r = 0; r < 7; r++) {
      const R = c * (0.25 + r * 0.11);
      for (let k = 0; k < 5; k++) {
        const a0 = hash(r, k) * Math.PI * 2, len = 0.4 + hash(k, r) * 0.7;
        g.lineWidth = 2 + hash(r, k + 3) * 3; g.globalAlpha = 0.35 + 0.5 * hash(k, r + 5);
        g.beginPath(); g.arc(c, c, R, a0, a0 + len); g.stroke();
      }
    }
  });
  const ring = thinRing(0.07);
  const dot = softDot();
  const band = bandTex();

  const rivers: GroundDecal[] = [], waves: GroundDecal[] = [];
  for (let i = 0; i < RUN_MAX; i++) { rivers.push(new GroundDecal(riverTex, RIVER, false, 24, 4)); waves.push(new GroundDecal(waveTex, ASH.clone().multiplyScalar(0.8), true, 24, 5)); }
  const rings = new Sprites(RUN_MAX * (6 + GHOST_MAX * 3), ring, true, true, 5, true);
  const motes = new Sprites(RUN_MAX * GHOST_MAX * MOTES, dot, false, true, 8);
  const glows = new Sprites(RUN_MAX * GHOST_MAX * 3 + 8, dot, false, true, 8);
  const souls = new Beams(RUN_MAX * GHOST_MAX, band, true, 7);
  const ashes = new Sparks(RUN_MAX * GHOST_MAX * 10, dot, true);
  // 잔향 파동의 짙은 잿빛 고리 (보통 섞기라 밝은 바닥에서도 보인다). 한 장마다 투명도를 따로 준다
  const blasts: GroundDecal[] = [];
  for (let i = 0; i < BLAST_MAX; i++) blasts.push(new GroundDecal(ring, SOOT, false, 8, 5));
  group.add(...blasts.map((d) => d.mesh));
  group.add(...rivers.map((d) => d.mesh), ...waves.map((d) => d.mesh), rings.mesh, souls.mesh, motes.mesh, glows.mesh, ashes.mesh);

  const marches: March[] = [];
  const alive = new Map<number, UnitState>();
  const clock = new Clock();
  const seen = new Set<number>();

  const hideSlot = (i: number) => { rivers[i].hide(); waves[i].hide(); };

  const vfx: UltVfx = {
    group, kick: 0,
    update(state: BattleState, ctx: VfxCtx): void {
      const t = state.time;
      const dt = clock.step(t);
      const runs = state.ultRuns;
      seen.clear();
      if (runs) for (const r of runs) {
        if (r.kind !== 'deadMarch') continue;
        const key = r.until * 2 + (r.who === 'allyAI' ? 1 : 0);
        seen.add(key);
        if (marches.some((m) => m.key === key)) continue;
        if (marches.length >= RUN_MAX) { hideSlot(marches[0].slot); marches.shift(); }
        let slot = 0;
        while (marches.some((k) => k.slot === slot)) slot++;
        const h = heroUnit(state, r.who);
        const hx = h ? h.pos.x * S : 0, hz = h ? h.pos.y * S : 0;
        const ghosts: Ghost[] = [];
        r.uids.slice(0, GHOST_MAX).forEach((uid, i) => {
          const u = state.units.find((x) => x.uid === uid);
          if (!u) return;
          ghosts.push({ uid, i, x: u.pos.x * S, z: u.pos.y * S, top: ctx.topOf(u), w: u.radius * S * 2 + 0.8 });
        });
        marches.push({ slot, who: r.who, key, at: t, until: r.until, hx, hz, ghosts, end: -1 });
        vfx.kick = Math.max(vfx.kick, 0.2);
      }
      if (!marches.length && ashes.live === 0) { if (group.visible) { group.visible = false; for (let i = 0; i < RUN_MAX; i++) hideSlot(i); for (const d of blasts) d.hide(); } return; }
      group.visible = true;
      aliveMap(state, alive, (u) => !!u.echo || u.uid === state.heroes?.player?.uid || u.uid === state.heroes?.allyAI?.uid);
      let nb = 0;
      rings.begin(ctx.camera); motes.begin(ctx.camera); glows.begin(ctx.camera); souls.begin(ctx.camera);
      for (let mi = marches.length - 1; mi >= 0; mi--) {
        const m = marches[mi];
        if (t < m.at) m.at = t;
        const h = heroUnit(state, m.who);
        if (h) { m.hx = h.pos.x * S; m.hz = h.pos.y * S; }
        const hg = ctx.ground(m.hx, m.hz);
        // 행진이 끝났다 (run 이 사라졌거나 때가 지났다): 잔향 파동
        if (m.end < 0 && (!seen.has(m.key) || t >= m.until)) {
          m.end = t;
          vfx.kick = Math.max(vfx.kick, 0.3);
          for (const gh of m.ghosts) {
            const g = ctx.ground(gh.x, gh.z);
            const n = ctx.heavy ? 10 : 5;
            for (let j = 0; j < n; j++) {
              const a = (j / n) * Math.PI * 2 + hash(gh.uid, j);
              const sp = 5 + hash(j, gh.uid) * 6;
              ashes.emit(gh.x, g + 0.6 + hash(j, 2) * gh.top, gh.z, Math.cos(a) * sp, 2 + hash(j, 4) * 4, Math.sin(a) * sp, 0.8 + hash(j, 6) * 0.4, 0.5 + hash(j, 8) * 0.4, j % 2 ? ASH : VIOLET, 1.2, 4, 2.2, 0.4);
            }
          }
        }
        const age = t - m.at;
        const endAge = m.end >= 0 ? t - m.end : -1;
        // 잿빛 강
        const open = smooth((age - OPEN_AT) / 0.8);
        const close = endAge >= 0 ? smooth(endAge / 1) : 0;
        const R = 10 + Math.min(4, m.ghosts.length * 0.3);
        if (open > 0 && close < 1) {
          rivers[m.slot].place(m.hx, m.hz, R * (0.4 + 0.6 * open), 0, 0.55 * open * (1 - close), ctx.ground, 0.16);
          waves[m.slot].place(m.hx, m.hz, R * (0.4 + 0.6 * open), age * 0.25, 0.8 * open * (1 - close), ctx.ground, 0.22);
          // 노 젓는 박자마다 물결 고리 하나가 밖으로
          const beat = Math.max(0, age - OPEN_AT);
          for (let k = 0; k < 3; k++) {
            const p = ((beat / STROKE) - k) % 3;
            const q = p / 3;
            if (beat / STROKE < k || q <= 0) continue;
            rings.add(m.hx, hg + 0.2, m.hz, R * 2 * (0.25 + 0.85 * q), ASH, 1.2 * (1 - q) * open * (1 - close), 0);
          }
          glows.add(m.hx, hg + 0.6, m.hz, R * 0.8, VIOLET, 0.35 * open * (1 - close));
        } else if (close >= 1) hideSlot(m.slot);
        let busy = endAge < 0 || endAge < 1.2;
        for (const gh of m.ghosts) {
          const u = alive.get(gh.uid);
          if (u && m.end < 0) { gh.x = u.pos.x * S; gh.z = u.pos.y * S; gh.top = ctx.topOf(u); }
          const g = ctx.ground(gh.x, gh.z);
          if (m.end < 0) {
            // 재가 모여 형체가 된다
            const a = age - 0.45 - gh.i * 0.06;
            if (a > 0 && a < 1.1) {
              const k = smooth(a / 0.9);
              const nm = ctx.heavy ? MOTES : 5;
              for (let j = 0; j < nm; j++) {
                const ang = hash(gh.uid, j) * 6.28 + k * 3.5;
                const r0 = 2.5 + hash(j, gh.uid) * 3;
                const r = r0 * (1 - k) + gh.w * 0.2;
                const y = g + 0.3 + (gh.top * (0.2 + 0.7 * hash(j, 11))) * k + (1 - k) * hash(j, 13) * 2;
                motes.add(gh.x + Math.cos(ang) * r, y, gh.z + Math.sin(ang) * r, 0.45 + 0.3 * (1 - k), j % 3 ? ASH : VIOLET, 1.5 * Math.min(1, a / 0.15) * (a > 0.9 ? (1.1 - a) / 0.2 : 1));
              }
              if (a > 0.75) {
                const f = (a - 0.75) / 0.35;
                glows.add(gh.x, g + gh.top * 0.5, gh.z, gh.w * (1.4 + 1.8 * f), ASH_HOT, 1.8 * (1 - f));
              }
            }
            // 걷는 동안: 발밑에 아주 옅은 재 고리
            if (a > 1 && u) rings.add(gh.x, g + 0.12, gh.z, gh.w * 1.3, ASH, 0.35, 0);
          } else if (endAge < 1.2) {
            // 잔향 파동: 잿빛 고리 폭발 (엔진 반경 90) + 넋 한 줄기가 카론에게
            const f = endAge / 0.7;
            if (f < 1) {
              const D = BURST_PX * S * 2;
              rings.add(gh.x, g + 0.2, gh.z, D * (0.2 + 0.8 * (1 - (1 - f) ** 3)), ASH_HOT, 1.3 * (1 - f), 0);
              if (nb < BLAST_MAX) blasts[nb++].place(gh.x, gh.z, D * 0.5 * (0.25 + 0.8 * (1 - (1 - f) ** 3)), 0, 0.75 * (1 - f), ctx.ground, 0.3);
              rings.add(gh.x, g + 0.2, gh.z, D * 0.7 * (0.2 + 0.8 * smooth(f * 1.3)), VIOLET, 1.4 * (1 - f), 0);
              glows.add(gh.x, g + gh.top * 0.5, gh.z, gh.w * 3 * (1 - f * 0.5), ASH_HOT, 2 * (1 - f) * (1 - f));
            }
            const s = (endAge - 0.25) / 0.6;
            if (s > 0 && s < 1) {
              const k = smooth(s);
              const sx = gh.x + (m.hx - gh.x) * k, sz = gh.z + (m.hz - gh.z) * k, sy = g + gh.top * 0.6 + Math.sin(k * Math.PI) * 4 + (hg - g) * k;
              const k0 = smooth(Math.max(0, s - 0.25));
              const tx = gh.x + (m.hx - gh.x) * k0, tz = gh.z + (m.hz - gh.z) * k0, ty = g + gh.top * 0.6 + Math.sin(k0 * Math.PI) * 4 + (hg - g) * k0;
              souls.add(tx, ty, tz, sx, sy, sz, 0.7, VIOLET, 1.6 * (1 - s * 0.5));
              glows.add(sx, sy, sz, 1.3, ASH_HOT, 2 * (1 - s * 0.4));
            }
            busy = true;
          }
        }
        if (!busy) { hideSlot(m.slot); marches.splice(mi, 1); }
      }
      for (let i = nb; i < BLAST_MAX; i++) blasts[i].hide();
      rings.end(); motes.end(); glows.end(); souls.end();
      ashes.tick(dt, ctx.camera);
    },
    dispose(): void {
      for (const sp of [rings, motes, glows]) sp.dispose();
      souls.dispose(); ashes.dispose();
      for (const d of [...rivers, ...waves, ...blasts]) d.dispose();
      disposeTex(riverTex, waveTex, ring, dot, band);
    },
  };
  return vfx;
}
